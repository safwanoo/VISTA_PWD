export type LiveDetection = {
  className: string
  confidence: number | null
  x: number
  y: number
  width: number
  height: number
}

export type LiveDetectionFrame = {
  width: number
  height: number
  detections: LiveDetection[]
}

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
    const detections = rawDetections.flatMap((item) => {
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
      }]
    })
    return [{ width: image.width, height: image.height, detections }]
  }

  return Object.values(value).flatMap((child) => findDetectionFrames(child, depth + 1))
}

export function readLiveDetectionFrame(data: unknown): LiveDetectionFrame | null {
  return findDetectionFrames(data)[0] ?? null
}

export function countDetectedPeople(frame: LiveDetectionFrame | null): number {
  return frame?.detections.filter((detection) => detection.className.trim().toLowerCase() === 'person').length ?? 0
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
  const lineWidth = Math.max(2, Math.min(4, width / 100))
  const fontSize = Math.max(13, Math.min(18, width / 24))
  context.lineWidth = lineWidth
  context.font = `600 ${fontSize}px system-ui, sans-serif`
  context.textBaseline = 'top'

  for (const detection of frame.detections) {
    const left = offsetX + (detection.x - detection.width / 2) * videoScaleX * scale
    const top = offsetY + (detection.y - detection.height / 2) * videoScaleY * scale
    const boxWidth = detection.width * videoScaleX * scale
    const boxHeight = detection.height * videoScaleY * scale
    const color = /^no[-\s]/i.test(detection.className) ? '#ff7373' : '#c2f970'
    const label = detection.confidence === null
      ? detection.className
      : `${detection.className} ${Math.round(detection.confidence * 100)}%`
    const labelWidth = context.measureText(label).width + 12
    const labelHeight = fontSize + 8
    const labelTop = Math.max(0, top - labelHeight)

    context.strokeStyle = color
    context.strokeRect(left, top, boxWidth, boxHeight)
    context.fillStyle = color
    context.fillRect(left, labelTop, labelWidth, labelHeight)
    context.fillStyle = '#0d151a'
    context.fillText(label, left + 6, labelTop + 4)
  }
}
