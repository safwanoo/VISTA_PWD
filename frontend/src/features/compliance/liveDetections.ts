import {
  PPE_WORN_CONFIDENCE_THRESHOLD,
  readPPEConfidence,
  resolvePPEStatus,
  type LivePPEItem,
  type LivePPEStatus,
} from './liveChecklist'

export type LivePPEBadge = {
  label: string
  status: LivePPEStatus
}

export type LiveDetection = {
  className: string
  confidence: number | null
  x: number
  y: number
  width: number
  height: number
  detectionId: string | null
  temporaryId: string | null
  ppe: LivePPEBadge[]
}

export type LiveDetectionFrame = {
  width: number
  height: number
  detections: LiveDetection[]
}

export type LiveDetectionSmoother = Map<string, Pick<LiveDetection, 'x' | 'y' | 'width' | 'height'>>

type JsonRecord = Record<string, unknown>

const ppeItems: Record<string, LivePPEItem> = {
  hardhat: 'hardhat',
  hard_hat: 'hardhat',
  helmet: 'hardhat',
  vest: 'vest',
  safety_vest: 'vest',
  shoe: 'boots',
  shoes: 'boots',
  boots: 'boots',
  safety_boots: 'boots',
  safety_footwear: 'boots',
  afs: 'afs',
  arc_flash_suit: 'afs',
  harness: 'harness',
  fullbody_harness: 'harness',
  full_body_harness: 'harness',
}

const ppeBadgeLabels: Record<LivePPEItem, string> = {
  hardhat: 'Helmet',
  vest: 'Vest',
  boots: 'Shoes',
  harness: 'Harness',
  afs: 'AFS',
}

const ppeStatuses: Record<string, LivePPEStatus> = {
  worn: 'worn',
  present: 'worn',
  missing: 'missing',
  not_worn: 'missing',
  absent: 'missing',
  unclear: 'unclear',
  unknown: 'unclear',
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

function readPPEBadges(value: unknown, evidence: unknown): LivePPEBadge[] {
  const rawPPE = isRecord(value) ? value : {}
  const rawEvidence = isRecord(evidence) ? evidence : {}
  const statuses = new Map<LivePPEItem, LivePPEStatus>()
  for (const [rawName, rawStatus] of Object.entries(rawPPE)) {
    const key = normalizeKey(rawName)
    const item = ppeItems[key]
    if (!item || typeof rawStatus !== 'string') continue
    const status = ppeStatuses[normalizeKey(rawStatus)] ?? 'unclear'
    const evidenceConfidence = Object.entries(rawEvidence)
      .find(([name]) => ppeItems[normalizeKey(name)] === item)?.[1]
    statuses.set(item, resolvePPEStatus(status, readPPEConfidence(evidenceConfidence)))
  }

  const confidenceFor = (item: LivePPEItem) => Object.entries(rawEvidence)
    .find(([name]) => ppeItems[normalizeKey(name)] === item)?.[1]
  const statusFor = (item: LivePPEItem) => resolvePPEStatus(
    statuses.get(item) ?? 'unclear',
    readPPEConfidence(confidenceFor(item)),
  )
  const requiredBadges: LivePPEBadge[] = [
    { label: 'Helmet', status: statusFor('hardhat') },
    { label: 'Vest', status: statusFor('vest') },
    { label: 'Shoes', status: 'not_assessed' },
  ]
  const afsEvidence = confidenceFor('afs')
  const afsStatus = statuses.has('afs') || afsEvidence !== undefined
    ? statusFor('afs')
    : undefined
  if (afsStatus && afsStatus !== 'not_assessed' && afsStatus !== 'not_required') {
    requiredBadges.push({ label: 'AFS', status: afsStatus })
  }
  const harnessStatus = statusFor('harness')
  if (harnessStatus === 'worn') requiredBadges.push({ label: 'Harness', status: 'worn' })
  return requiredBadges
}

export function filterComplianceDetectionFrame(frame: LiveDetectionFrame): LiveDetectionFrame {
  return {
    ...frame,
    detections: frame.detections.filter((detection) => {
      const classTokens = normalizeKey(detection.className).split('_')
      return !classTokens.includes('cone') && !classTokens.includes('machinery')
    }),
  }
}

function applyHighConfidencePPEDetections(frame: LiveDetectionFrame) {
  const people = frame.detections.filter(isPersonDetection)
  for (const detection of frame.detections) {
    const item = ppeItems[normalizeKey(detection.className)]
    if (
      !item
      || item === 'boots'
      || detection.confidence === null
      || detection.confidence < PPE_WORN_CONFIDENCE_THRESHOLD
    ) {
      continue
    }

    const matchingPerson = people
      .filter((person) => (
        detection.x >= person.x - person.width / 2
        && detection.x <= person.x + person.width / 2
        && detection.y >= person.y - person.height / 2
        && detection.y <= person.y + person.height / 2
      ))
      .sort((left, right) => left.width * left.height - right.width * right.height)[0]
    if (!matchingPerson) continue

    const label = ppeBadgeLabels[item]
    matchingPerson.ppe = [
      ...matchingPerson.ppe.filter((badge) => badge.label !== label),
      { label, status: 'worn' },
    ]
  }
}

function readTemporaryId(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null
}

function findPersonPPEEntries(value: unknown, depth = 0): unknown[] {
  if (depth > 10) return []
  if (Array.isArray(value)) return value.flatMap((item) => findPersonPPEEntries(item, depth + 1))
  if (!isRecord(value)) return []

  if (Array.isArray(value.person_ppe)) return value.person_ppe
  if (Array.isArray(value.person_ppe_raw)) return value.person_ppe_raw
  return Object.values(value).flatMap((child) => findPersonPPEEntries(child, depth + 1))
}

function findDetectionFrames(value: unknown, depth = 0): LiveDetectionFrame[] {
  if (depth > 10) return []
  if (Array.isArray(value)) return value.flatMap((item) => findDetectionFrames(item, depth + 1))
  if (!isRecord(value)) return []

  const image = value.image
  const rawDetections = value.predictions
  if (
    isRecord(image)
    && typeof image.width === 'number'
    && typeof image.height === 'number'
    && Array.isArray(rawDetections)
  ) {
    const detections = rawDetections.flatMap((item): LiveDetection[] => {
      if (
        !isRecord(item)
        || typeof item.class !== 'string'
        || typeof item.x !== 'number'
        || typeof item.y !== 'number'
        || typeof item.width !== 'number'
        || typeof item.height !== 'number'
      ) {
        return []
      }

      return [{
        className: item.class,
        confidence: typeof item.confidence === 'number' && Number.isFinite(item.confidence)
          ? item.confidence
          : null,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        detectionId: readTemporaryId(item.detection_id),
        temporaryId: null,
        ppe: [],
      }]
    })
    return [{ width: image.width, height: image.height, detections }]
  }

  return Object.values(value).flatMap((child) => findDetectionFrames(child, depth + 1))
}

export function readLiveDetectionFrame(data: unknown): LiveDetectionFrame | null {
  const frame = findDetectionFrames(data)[0]
  if (!frame) return null

  const annotations = new Map<string, { temporaryId: string; ppe: LivePPEBadge[] }>()
  for (const entry of findPersonPPEEntries(data)) {
    if (!isRecord(entry)) continue
    const detectionId = readTemporaryId(entry.person_detection_id)
    const temporaryId = readTemporaryId(entry.temporary_id)
    if (!detectionId || !temporaryId) continue
    annotations.set(detectionId, {
      temporaryId,
      ppe: readPPEBadges(entry.ppe, entry.evidence),
    })
  }

  for (const detection of frame.detections) {
    if (!isPersonDetection(detection) || !detection.detectionId) continue
    const annotation = annotations.get(detection.detectionId)
    if (!annotation) continue
    detection.temporaryId = annotation.temporaryId
    detection.ppe = annotation.ppe
  }
  applyHighConfidencePPEDetections(frame)
  return frame
}

export function countDetectedPeople(frame: LiveDetectionFrame | null): number {
  return frame?.detections.filter(isPersonDetection).length ?? 0
}

export function smoothLiveDetectionFrame(
  frame: LiveDetectionFrame,
  previousBoxes: LiveDetectionSmoother,
  newFrameWeight = 0.85,
): LiveDetectionFrame {
  const nextBoxes: LiveDetectionSmoother = new Map()
  const detections = frame.detections.map((detection) => {
    if (!isPersonDetection(detection) || detection.temporaryId === null) return detection

    const previous = previousBoxes.get(detection.temporaryId)
    const smoothed = previous
      ? {
          x: previous.x + (detection.x - previous.x) * newFrameWeight,
          y: previous.y + (detection.y - previous.y) * newFrameWeight,
          width: previous.width + (detection.width - previous.width) * newFrameWeight,
          height: previous.height + (detection.height - previous.height) * newFrameWeight,
        }
      : {
          x: detection.x,
          y: detection.y,
          width: detection.width,
          height: detection.height,
        }

    nextBoxes.set(detection.temporaryId, smoothed)
    return { ...detection, ...smoothed }
  })

  previousBoxes.clear()
  for (const [personId, box] of nextBoxes) previousBoxes.set(personId, box)
  return { ...frame, detections }
}

function isPersonDetection(detection: LiveDetection) {
  return detection.className.trim().toLowerCase() === 'person'
    || detection.className.trim().toLowerCase() === 'person_ppe'
}

export function drawLiveDetections(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  frame: LiveDetectionFrame | null,
) {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (!width || !height) return

  const pixelRatio = window.devicePixelRatio || 1
  const pixelWidth = Math.round(width * pixelRatio)
  const pixelHeight = Math.round(height * pixelRatio)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }

  const context = canvas.getContext('2d')
  if (!context) return
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.clearRect(0, 0, width, height)

  if (!frame || !frame.width || !frame.height) return

  const videoWidth = video.videoWidth
  const videoHeight = video.videoHeight
  if (!videoWidth || !videoHeight) return

  const scale = Math.max(width / videoWidth, height / videoHeight)
  const offsetX = (width - videoWidth * scale) / 2
  const offsetY = (height - videoHeight * scale) / 2
  const videoScaleX = videoWidth / frame.width
  const videoScaleY = videoHeight / frame.height
  const lineWidth = Math.max(1, Math.min(1.75, width / 240))
  const fontSize = Math.max(10, Math.min(13, width / 34))
  context.lineWidth = lineWidth

  for (const detection of frame.detections.filter(isPersonDetection)) {
    const left = offsetX + (detection.x - detection.width / 2) * videoScaleX * scale
    const top = offsetY + (detection.y - detection.height / 2) * videoScaleY * scale
    const boxWidth = detection.width * videoScaleX * scale
    const boxHeight = detection.height * videoScaleY * scale
    const color = '#c2f970'
    context.strokeStyle = color
    const cornerRadius = Math.min(8, boxWidth / 2, boxHeight / 2)
    context.beginPath()
    context.roundRect(left, top, boxWidth, boxHeight, cornerRadius)
    context.stroke()

    context.save()
    context.beginPath()
    context.rect(left, top, boxWidth, boxHeight)
    context.clip()
    context.font = `600 ${fontSize}px system-ui, sans-serif`
    context.textBaseline = 'middle'

    const idLabel = detection.temporaryId === null ? 'Person' : `ID ${detection.temporaryId}`
    const labelFontSize = Math.max(8, Math.min(fontSize, boxWidth / 7))
    context.font = `600 ${labelFontSize}px system-ui, sans-serif`
    const rowHeight = labelFontSize + 4
    const inset = Math.min(10, boxWidth / 4, boxHeight / 4)
    const padding = 6
    const maxPanelWidth = Math.max(0, boxWidth - inset * 2)
    const panelWidth = Math.min(
      maxPanelWidth,
      Math.max(
        context.measureText(idLabel).width,
        ...detection.ppe.map((badge) => context.measureText(`${badge.label} ${getPPEStatusMarker(badge.status)}`).width),
      ) + padding * 2,
    )
    const panelHeight = Math.min(
      Math.max(0, boxHeight - inset * 2),
      (detection.ppe.length + 1) * rowHeight + padding * 2,
    )
    const panelLeft = left + inset
    const panelTop = top + inset
    const panelRadius = Math.min(8, panelWidth / 2, panelHeight / 2)
    context.fillStyle = 'rgb(0 0 0 / 78%)'
    context.beginPath()
    context.roundRect(panelLeft, panelTop, panelWidth, panelHeight, panelRadius)
    context.fill()

    const textMaxWidth = Math.max(0, panelWidth - padding * 2)
    context.fillStyle = '#c2f970'
    context.fillText(idLabel, panelLeft + padding, panelTop + padding + rowHeight / 2, textMaxWidth)
    detection.ppe.forEach((badge, index) => {
      const marker = getPPEStatusMarker(badge.status)
      context.fillStyle = getPPEStatusColor(badge.status)
      context.fillText(
        `${badge.label} ${marker}`,
        panelLeft + padding,
        panelTop + padding + (index + 1) * rowHeight + rowHeight / 2,
        textMaxWidth,
      )
    })
    context.restore()
  }
}

export function drawDetectionAnnotations(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  frame: LiveDetectionFrame,
) {
  canvas.width = frame.width
  canvas.height = frame.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not prepare the annotated report image.')

  context.drawImage(image, 0, 0, frame.width, frame.height)
  const lineWidth = Math.max(2, Math.min(5, frame.width / 300))

  frame.detections.forEach((detection) => {
    const left = detection.x - detection.width / 2
    const top = detection.y - detection.height / 2
    const radius = Math.min(12, detection.width / 2, detection.height / 2)
    const isPerson = isPersonDetection(detection)
    const color = isPerson ? '#c2f970' : '#58d6ff'
    context.lineWidth = lineWidth
    context.strokeStyle = color
    context.beginPath()
    context.roundRect(left, top, detection.width, detection.height, radius)
    context.stroke()

    const label = `${detection.className}${detection.confidence === null ? '' : ` ${Math.round(detection.confidence * 100)}%`}`
    const fontSize = Math.max(11, Math.min(18, frame.width / 70))
    context.font = `600 ${fontSize}px system-ui, sans-serif`
    context.textBaseline = 'middle'
    const labelWidth = Math.max(
      0,
      Math.min(frame.width - Math.max(0, left), context.measureText(label).width + 8),
    )
    const labelHeight = fontSize + 6
    const labelLeft = Math.max(0, Math.min(left, frame.width - labelWidth))
    const labelTop = Math.max(0, top - labelHeight)
    context.fillStyle = 'rgb(0 0 0 / 78%)'
    context.fillRect(labelLeft, labelTop, labelWidth, labelHeight)
    context.fillStyle = color
    context.fillText(label, labelLeft + 4, labelTop + labelHeight / 2, Math.max(0, labelWidth - 8))
  })
}

function getPPEStatusMarker(status: LivePPEStatus) {
  if (status === 'worn') return '✓'
  if (status === 'missing') return '×'
  if (status === 'unclear') return '?'
  return '—'
}

function getPPEStatusColor(status: LivePPEStatus) {
  if (status === 'worn') return '#9de967'
  if (status === 'missing') return '#ff7373'
  if (status === 'unclear') return '#ffc766'
  return '#c6cbd0'
}
