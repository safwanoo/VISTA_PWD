export type LivePPEItem = 'hardhat' | 'vest' | 'boots' | 'harness' | 'afs'
export type LivePPEStatus = 'worn' | 'missing' | 'unclear' | 'not_required' | 'not_assessed'

export type LivePPEObservation = {
  personId: string | null
  ppe: Partial<Record<LivePPEItem, { status: LivePPEStatus; confidence: number }>>
}

export type LiveChecklistSummary = {
  people: Array<{ personId: string; status: 'compliant' | 'noncompliant' | 'pending' }>
  observedPeople: number
  compliantPeople: number
  nonCompliantPeople: number
  pendingPeople: number
  hasUntrackedPeople: boolean
  state: 'waiting' | 'checking' | 'noncompliant' | 'complete'
}

export type TrackedPPE = Map<LivePPEItem, { status: LivePPEStatus; confidence: number }>
type JsonRecord = Record<string, unknown>

export const PPE_WORN_CONFIDENCE_THRESHOLD = 0.75

const ppeAliases: Record<string, LivePPEItem> = {
  hardhat: 'hardhat',
  hard_hat: 'hardhat',
  helmet: 'hardhat',
  vest: 'vest',
  safety_vest: 'vest',
  boots: 'boots',
  safety_boots: 'boots',
  safety_footwear: 'boots',
  harness: 'harness',
  full_body_harness: 'harness',
  fullbody_harness: 'harness',
  afs: 'afs',
  arc_flash_suit: 'afs',
}

const statusAliases: Record<string, LivePPEStatus> = {
  worn: 'worn',
  present: 'worn',
  missing: 'missing',
  not_worn: 'missing',
  absent: 'missing',
  unclear: 'unclear',
  uncertain: 'unclear',
  not_required: 'not_required',
  not_assessed: 'not_assessed',
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeKey(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function findPersonEntries(value: unknown, depth = 0): unknown[] {
  if (depth > 8) return []
  if (Array.isArray(value)) return value.flatMap((item) => findPersonEntries(item, depth + 1))
  if (!isRecord(value)) return []

  if (Array.isArray(value.person_ppe)) return value.person_ppe
  if (Array.isArray(value.person_ppe_raw)) return value.person_ppe_raw

  return ['serialized_output_data', 'predictions', 'data', 'outputs', 'results']
    .flatMap((key) => findPersonEntries(value[key], depth + 1))
}

export function readPPEConfidence(evidence: unknown): number {
  if (!Array.isArray(evidence)) return 0
  const confidences = evidence.flatMap((item) => {
    if (!isRecord(item) || typeof item.confidence !== 'number' || !Number.isFinite(item.confidence)) return []
    return [item.confidence]
  })
  return confidences.length > 0 ? Math.max(...confidences) : 0
}

export function resolvePPEStatus(status: LivePPEStatus, confidence: number): LivePPEStatus {
  return status === 'unclear' && confidence >= PPE_WORN_CONFIDENCE_THRESHOLD ? 'worn' : status
}

export function readLivePPEObservations(data: unknown): LivePPEObservation[] {
  return findPersonEntries(data).flatMap((entry) => {
    if (!isRecord(entry)) return []
    const rawId = entry.temporary_id
    const personId = typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId) : null
    const rawPPE = isRecord(entry.ppe) ? entry.ppe : {}
    const rawEvidence = isRecord(entry.evidence) ? entry.evidence : {}
    const ppe: LivePPEObservation['ppe'] = {}

    const rawNames = new Set([...Object.keys(rawPPE), ...Object.keys(rawEvidence)])
    for (const rawName of rawNames) {
      const item = ppeAliases[normalizeKey(rawName)]
      if (!item) continue
      const rawStatus = rawPPE[rawName]
      const status = typeof rawStatus === 'string'
        ? statusAliases[normalizeKey(rawStatus)] ?? 'unclear'
        : 'unclear'
      const confidence = readPPEConfidence(rawEvidence[item] ?? rawEvidence[rawName])
      ppe[item] = { status: resolvePPEStatus(status, confidence), confidence }
    }

    return [{ personId, ppe }]
  })
}

export function mergeLivePPEObservations(
  people: Map<string, TrackedPPE>,
  observations: LivePPEObservation[],
): boolean {
  let hasUntrackedPeople = false
  for (const observation of observations) {
    if (observation.personId === null) {
      hasUntrackedPeople = true
      continue
    }

    let person = people.get(observation.personId)
    if (!person) {
      person = new Map()
      people.set(observation.personId, person)
    }

    for (const [item, finding] of Object.entries(observation.ppe) as [
      LivePPEItem,
      NonNullable<LivePPEObservation['ppe'][LivePPEItem]>,
    ][]) {
      const previous = person.get(item)
      if (!previous || finding.confidence >= previous.confidence) person.set(item, finding)
    }
  }
  return hasUntrackedPeople
}

export function summarizeLiveChecklist(
  people: Map<string, TrackedPPE>,
  hasUntrackedPeople: boolean,
): LiveChecklistSummary {
  let compliantPeople = 0
  let nonCompliantPeople = 0
  let pendingPeople = 0
  const personStatuses: LiveChecklistSummary['people'] = []

  for (const [personId, ppe] of people) {
    const afsWorn = ppe.get('afs')?.status === 'worn'
    const requiredItems: LivePPEItem[] = afsWorn ? [] : ['hardhat', 'vest']
    const requiredStatuses = requiredItems.map((item) => ppe.get(item)?.status)

    if (requiredStatuses.includes('missing')) {
      nonCompliantPeople += 1
      personStatuses.push({ personId, status: 'noncompliant' })
    } else if (requiredStatuses.every((status) => status === 'worn')) {
      compliantPeople += 1
      personStatuses.push({ personId, status: 'compliant' })
    } else {
      pendingPeople += 1
      personStatuses.push({ personId, status: 'pending' })
    }
  }

  const observedPeople = people.size
  const state = observedPeople === 0
    ? hasUntrackedPeople ? 'checking' : 'waiting'
    : hasUntrackedPeople || pendingPeople > 0
      ? 'checking'
      : nonCompliantPeople > 0
        ? 'noncompliant'
        : 'complete'

  return {
    people: personStatuses,
    observedPeople,
    compliantPeople,
    nonCompliantPeople,
    pendingPeople,
    hasUntrackedPeople,
    state,
  }
}
