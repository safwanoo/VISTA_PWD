import unittest

from app.services.ppe_checklist import (
    ItemStatus,
    PersonStatus,
    evaluate_people,
    evaluate_person,
)


class EvaluatePersonTests(unittest.TestCase):
    def test_all_required_ppe_worn_is_compliant(self) -> None:
        result = evaluate_person({
            "temporary_id": "track-1",
            "ppe": {"hardhat": "worn", "vest": "worn", "boots": "worn"},
        })

        self.assertEqual(result.status, PersonStatus.COMPLIANT)
        self.assertEqual(result.person_id, "track-1")

    def test_missing_required_ppe_is_non_compliant(self) -> None:
        result = evaluate_person({
            "ppe": {"hardhat": "worn", "vest": "missing", "boots": "worn"},
        })

        self.assertEqual(result.status, PersonStatus.NON_COMPLIANT)
        self.assertEqual(result.ppe["vest"].status, ItemStatus.MISSING)

    def test_unobserved_required_ppe_is_pending_not_assumed_missing(self) -> None:
        result = evaluate_person({"ppe": {"hardhat": "worn"}})

        self.assertEqual(result.status, PersonStatus.PENDING)
        self.assertEqual(result.ppe["vest"].status, ItemStatus.UNCLEAR)
        self.assertEqual(result.ppe["boots"].status, ItemStatus.WORN)

    def test_afs_exempts_helmet_and_vest_but_not_boots(self) -> None:
        result = evaluate_person({
            "ppe": {"afs": "worn", "hardhat": "missing", "vest": "missing", "boots": "worn"},
        })

        self.assertEqual(result.status, PersonStatus.COMPLIANT)
        self.assertEqual(result.ppe["hardhat"].status, ItemStatus.NOT_REQUIRED)
        self.assertEqual(result.ppe["vest"].status, ItemStatus.NOT_REQUIRED)
        self.assertTrue(result.ppe["boots"].required)

    def test_boots_are_temporarily_assumed_worn_even_when_reported_missing(self) -> None:
        result = evaluate_person({
            "ppe": {"afs": "worn", "boots": "missing"},
        })

        self.assertEqual(result.status, PersonStatus.COMPLIANT)
        self.assertEqual(result.ppe["boots"].status, ItemStatus.WORN)

    def test_harness_is_recorded_but_does_not_change_compliance(self) -> None:
        result = evaluate_person({
            "ppe": {
                "hardhat": "worn",
                "vest": "worn",
                "boots": "worn",
                "full-body harness": "worn",
            },
        })

        self.assertEqual(result.status, PersonStatus.COMPLIANT)
        self.assertEqual(result.ppe["harness"].status, ItemStatus.WORN)
        self.assertFalse(result.ppe["harness"].required)

    def test_unknown_ppe_state_is_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "Unknown PPE state"):
            evaluate_person({"ppe": {"boots": "probably"}})


class EvaluatePeopleTests(unittest.TestCase):
    def test_percentage_counts_compliant_people_not_ppe_items(self) -> None:
        result = evaluate_people([
            {"ppe": {"hardhat": "worn", "vest": "worn", "boots": "worn"}},
            {"ppe": {"hardhat": "missing", "vest": "worn", "boots": "worn"}},
        ])

        self.assertEqual(result.observed_people, 2)
        self.assertEqual(result.compliant_people, 1)
        self.assertEqual(result.non_compliant_people, 1)
        self.assertEqual(result.compliance_percentage, 50.0)

    def test_pending_person_keeps_percentage_unfinalized(self) -> None:
        result = evaluate_people([
            {"ppe": {"hardhat": "worn", "vest": "worn", "boots": "worn"}},
            {"ppe": {"hardhat": "worn", "vest": "unclear", "boots": "worn"}},
        ])

        self.assertEqual(result.pending_people, 1)
        self.assertIsNone(result.compliance_percentage)

    def test_empty_assessment_has_no_percentage(self) -> None:
        result = evaluate_people([])

        self.assertEqual(result.observed_people, 0)
        self.assertIsNone(result.compliance_percentage)


if __name__ == "__main__":
    unittest.main()
