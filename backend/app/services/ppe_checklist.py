from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from enum import Enum
from typing import Any


class ItemStatus(str, Enum):
    WORN = "worn"
    MISSING = "missing"
    UNCLEAR = "unclear"
    NOT_REQUIRED = "not_required"
    NOT_ASSESSED = "not_assessed"


class PersonStatus(str, Enum):
    COMPLIANT = "compliant"
    NON_COMPLIANT = "non_compliant"
    PENDING = "pending"


@dataclass(frozen=True)
class PPECheck:
    status: ItemStatus
    required: bool


@dataclass(frozen=True)
class PersonChecklist:
    person_id: str | None
    ppe: dict[str, PPECheck]
    status: PersonStatus


@dataclass(frozen=True)
class ChecklistSummary:
    people: tuple[PersonChecklist, ...]
    observed_people: int
    compliant_people: int
    non_compliant_people: int
    pending_people: int
    compliance_percentage: float | None


_PPE_ALIASES = {
    "hardhat": "hardhat",
    "hard_hat": "hardhat",
    "helmet": "hardhat",
    "safety_vest": "vest",
    "vest": "vest",
    "boots": "boots",
    "safety_boots": "boots",
    "safety_footwear": "boots",
    "harness": "harness",
    "full_body_harness": "harness",
    "afs": "afs",
    "arc_flash_suit": "afs",
}

_STATE_ALIASES = {
    "worn": ItemStatus.WORN,
    "present": ItemStatus.WORN,
    "missing": ItemStatus.MISSING,
    "not_worn": ItemStatus.MISSING,
    "absent": ItemStatus.MISSING,
    "unclear": ItemStatus.UNCLEAR,
    "uncertain": ItemStatus.UNCLEAR,
    "not_required": ItemStatus.NOT_REQUIRED,
    "not_assessed": ItemStatus.NOT_ASSESSED,
}


def _normalize_ppe_states(person: Mapping[str, Any]) -> dict[str, ItemStatus]:
    raw_ppe = person.get("ppe", {})
    if not isinstance(raw_ppe, Mapping):
        raise ValueError("Each person_ppe entry must contain a PPE state mapping.")

    states: dict[str, ItemStatus] = {}
    for raw_name, raw_state in raw_ppe.items():
        name = _PPE_ALIASES.get(str(raw_name).strip().lower().replace("-", "_").replace(" ", "_"))
        if name is None:
            continue
        if not isinstance(raw_state, str):
            raise ValueError(f"PPE state for {raw_name!r} must be a string.")
        state = _STATE_ALIASES.get(raw_state.strip().lower().replace("-", "_").replace(" ", "_"))
        if state is None:
            raise ValueError(f"Unknown PPE state {raw_state!r} for {raw_name!r}.")
        states[name] = state
    return states


def evaluate_person(person: Mapping[str, Any]) -> PersonChecklist:
    """Evaluate one Roboflow person_ppe entry using the current default PPE rules."""
    if not isinstance(person, Mapping):
        raise ValueError("Each person_ppe entry must be an object.")

    states = _normalize_ppe_states(person)
    afs_detected = states.get("afs") is ItemStatus.WORN

    ppe = {
        "hardhat": PPECheck(
            ItemStatus.NOT_REQUIRED if afs_detected else states.get("hardhat", ItemStatus.UNCLEAR),
            required=not afs_detected,
        ),
        "vest": PPECheck(
            ItemStatus.NOT_REQUIRED if afs_detected else states.get("vest", ItemStatus.UNCLEAR),
            required=not afs_detected,
        ),
        "boots": PPECheck(states.get("boots", ItemStatus.UNCLEAR), required=True),
        "harness": PPECheck(states.get("harness", ItemStatus.NOT_ASSESSED), required=False),
        "afs": PPECheck(states.get("afs", ItemStatus.NOT_ASSESSED), required=False),
    }

    required_statuses = (check.status for check in ppe.values() if check.required)
    statuses = tuple(required_statuses)
    if ItemStatus.UNCLEAR in statuses or ItemStatus.NOT_ASSESSED in statuses:
        person_status = PersonStatus.PENDING
    elif ItemStatus.MISSING in statuses:
        person_status = PersonStatus.NON_COMPLIANT
    else:
        person_status = PersonStatus.COMPLIANT

    person_id = person.get("temporary_id")
    if person_id is not None and not isinstance(person_id, str):
        raise ValueError("temporary_id must be a string or null.")

    return PersonChecklist(person_id=person_id, ppe=ppe, status=person_status)


def evaluate_people(people: Sequence[Mapping[str, Any]]) -> ChecklistSummary:
    """Summarize one set of person observations; this does not merge live frames."""
    if isinstance(people, (str, bytes)) or not isinstance(people, Sequence):
        raise ValueError("person_ppe must be a list of person objects.")

    checklists = tuple(evaluate_person(person) for person in people)
    compliant = sum(person.status is PersonStatus.COMPLIANT for person in checklists)
    non_compliant = sum(person.status is PersonStatus.NON_COMPLIANT for person in checklists)
    pending = sum(person.status is PersonStatus.PENDING for person in checklists)
    percentage = (
        round(compliant / len(checklists) * 100, 1)
        if checklists and pending == 0
        else None
    )
    return ChecklistSummary(
        people=checklists,
        observed_people=len(checklists),
        compliant_people=compliant,
        non_compliant_people=non_compliant,
        pending_people=pending,
        compliance_percentage=percentage,
    )
