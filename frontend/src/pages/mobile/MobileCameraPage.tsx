import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { MobileConnectionStatus } from '../../components/mobile/MobileConnectionStatus'
import { MobileBrand } from '../../components/mobile/MobileBrand'
import { Icon } from '../../components/ui/Icon'
import type { ApiStatus } from '../../types/navigation'
import {
  mergeLivePPEObservations,
  readLivePPEObservations,
  summarizeLiveChecklist,
  type LivePPEItem,
  type LivePPEStatus,
  type LiveChecklistSummary,
  type TrackedPPE,
} from '../../features/compliance/liveChecklist'
import {
  MobileComplianceReportPage,
  type ComplianceReportImage,
  type ComplianceReportPerson,
} from './MobileComplianceReportPage'
import {
  countDetectedPeople,
  drawDetectionAnnotations,
  drawLiveDetections,
  filterComplianceDetectionFrame,
  readLiveDetectionFrame,
  smoothLiveDetectionFrame,
  type LiveDetection,
  type LiveDetectionSmoother,
  type LiveDetectionFrame,
} from '../../features/compliance/liveDetections'
import { connectors, webrtc } from '@roboflow/inference-sdk'

const maxCapturedImages = 4
const checklistIntervalMs = 500
const stablePPEWindowMs = 1800
const minimumStablePPEObservations = 4
const maximumPPEObservationGapMs = 1500
const connector = connectors.withProxyUrl('/api/roboflow/init-webrtc')
type WebRTCConnection = Awaited<ReturnType<typeof webrtc.useStream>>

const emptyChecklist: LiveChecklistSummary = {
  people: [],
  observedPeople: 0,
  compliantPeople: 0,
  nonCompliantPeople: 0,
  pendingPeople: 0,
  hasUntrackedPeople: false,
  state: 'waiting',
}

export type MobileCameraMode = 'compliance' | 'hazard'

type MobileCameraPageProps = {
  apiStatus: ApiStatus
  autoStartCamera: boolean
  mode: MobileCameraMode
  onCameraAccessUnavailable: () => void
  onCameraPermissionGranted: () => void
  onModeChange: (mode: MobileCameraMode) => void
  onReturnToModules: () => void
}

type CameraExperience = 'live' | 'image'

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The image could not be prepared for analysis. Please try again.'))
    }, 'image/jpeg', 0.9)
  })
}

async function createAnnotatedImageUrl(imageUrl: string, frame: LiveDetectionFrame | null) {
  if (!frame) return imageUrl
  const image = new Image()
  image.src = imageUrl
  await image.decode()
  const canvas = document.createElement('canvas')
  drawDetectionAnnotations(canvas, image, frame)
  return canvas.toDataURL('image/jpeg', 0.9)
}

function isPersonDetection(detection: LiveDetection) {
  const className = detection.className.trim().toLowerCase()
  return className === 'person' || className === 'person_ppe'
}

type StablePPECandidate = { signature: string; startedAt: number; lastSeenAt: number; observations: number; ppe: TrackedPPE }

function clonePPE(ppe: TrackedPPE): TrackedPPE {
  return new Map(Array.from(ppe, ([item, value]) => [item, { ...value }]))
}

function ppeSignature(ppe: TrackedPPE) {
  return (['hardhat', 'vest', 'afs'] as const)
    .map((item) => `${item}:${ppe.get(item)?.status ?? 'unclear'}`)
    .join('|')
}

async function captureAnnotatedVideoFrame(video: HTMLVideoElement, frame: LiveDetectionFrame): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) throw new Error('The live camera frame is not ready.')
  const source = document.createElement('canvas')
  source.width = video.videoWidth
  source.height = video.videoHeight
  source.getContext('2d')?.drawImage(video, 0, 0, source.width, source.height)
  const image = new Image()
  image.src = source.toDataURL('image/jpeg', 0.9)
  await image.decode()
  const annotated = document.createElement('canvas')
  drawDetectionAnnotations(annotated, image, frame)
  return canvasToJpeg(annotated)
}

function toReportPerson(
  detection: LiveDetection,
  id: string,
  personNumber: number,
  imageNumber: number,
): ComplianceReportPerson {
  const ppe: ComplianceReportPerson['ppe'] = {
    hardhat: 'unclear',
    vest: 'unclear',
    boots: 'not_assessed',
    harness: 'not_assessed',
    afs: 'not_assessed',
  }
  const ppeItemByLabel: Record<string, keyof ComplianceReportPerson['ppe']> = {
    hardhat: 'hardhat',
    helmet: 'hardhat',
    vest: 'vest',
    shoes: 'boots',
    afs: 'afs',
    harness: 'harness',
  }
  for (const badge of detection.ppe) {
    const item = ppeItemByLabel[badge.label.toLowerCase()]
    if (item) ppe[item] = badge.status
  }

  for (const item of ['hardhat', 'vest'] as const) {
    if (ppe[item] === 'not_assessed') ppe[item] = 'unclear'
  }

  if (ppe.afs === 'worn') {
    ppe.hardhat = 'not_required'
    ppe.vest = 'not_required'
  }
  const requiredStatuses = ppe.afs === 'worn'
    ? []
    : [ppe.hardhat, ppe.vest]
  const status = requiredStatuses.includes('missing')
    ? 'noncompliant'
    : requiredStatuses.every((item) => item === 'worn')
      ? 'compliant'
      : 'pending'

  return { personId: id, personNumber, imageNumber, ppe, status }
}

export function MobileCameraPage({
  apiStatus,
  autoStartCamera,
  mode,
  onCameraAccessUnavailable,
  onCameraPermissionGranted,
  onModeChange,
  onReturnToModules,
}: MobileCameraPageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const detectionCanvasRef = useRef<HTMLCanvasElement>(null)
  const liveDetectionsRef = useRef<LiveDetectionFrame | null>(null)
  const liveDetectionSmootherRef = useRef<LiveDetectionSmoother>(new Map())
  const capturedImageUrls = useRef<string[]>([])
  const previousMode = useRef(mode)
  const modeRef = useRef(mode)
  const autoStartOnMount = useRef(autoStartCamera)
  const capturePending = useRef(false)
  const cameraRequest = useRef(0)
  const connectionRef = useRef<WebRTCConnection | null>(null)
  const cameraInputRef = useRef<MediaStream | null>(null)
  const livePeopleRef = useRef(new Map<string, TrackedPPE>())
  const stabilityCandidatesRef = useRef(new Map<string, StablePPECandidate>())
  const stablePPEByPersonRef = useRef(new Map<string, TrackedPPE>())
  const stableSignatureByPersonRef = useRef(new Map<string, string>())
  const liveSnapshotUrlsRef = useRef(new Map<string, string>())
  const reportImagesRef = useRef<ComplianceReportImage[]>([])
  const pendingSnapshotTasksRef = useRef(new Set<Promise<void>>())
  const pendingSnapshotPersonIdsRef = useRef(new Set<string>())
  const nextLiveImageNumberRef = useRef(1)
  const snapshotSessionRef = useRef(0)
  const hasUntrackedPeopleRef = useRef(false)
  const lastChecklistCheckAtRef = useRef(Number.NEGATIVE_INFINITY)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [liveChecklist, setLiveChecklist] = useState(emptyChecklist)
  const [reportPeople, setReportPeople] = useState<ComplianceReportPerson[]>([])
  const [untrackedDetectedPeople, setUntrackedDetectedPeople] = useState(0)
  const [detectedPersonCount, setDetectedPersonCount] = useState(0)
  const [showAllChecklistPeople, setShowAllChecklistPeople] = useState(false)
  const [capturedImages, setCapturedImages] = useState<string[]>([])
  const [reportImages, setReportImages] = useState<ComplianceReportImage[]>([])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [experience, setExperience] = useState<CameraExperience>('live')
  const [isStartingCamera, setIsStartingCamera] = useState(false)
  const [isSwitchingExperience, setIsSwitchingExperience] = useState(false)
  const [isVideoReady, setIsVideoReady] = useState(false)
  const [isSendingImage, setIsSendingImage] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState('')
  const [showEndAssessmentPrompt, setShowEndAssessmentPrompt] = useState(false)
  const [assessmentEnded, setAssessmentEnded] = useState(false)
  modeRef.current = mode

  useEffect(() => {
    const video = videoRef.current
    if (!video || !stream) return

    video.srcObject = stream
    setIsVideoReady(false)
    video.onloadeddata = () => setIsVideoReady(true)
    video.onplaying = () => setIsVideoReady(true)
    void video.play().catch(() => setCameraError('Allow camera access to use the live preview.'))
    return () => {
      video.onloadeddata = null
      video.onplaying = null
      if (stream !== cameraInputRef.current) {
        stream.getTracks().forEach((track) => track.stop())
      }
    }
  }, [stream])

  useEffect(() => {
    const canvas = detectionCanvasRef.current
    const video = videoRef.current
    if (!canvas || !video || experience !== 'live') return

    const redraw = () => drawLiveDetections(canvas, video, liveDetectionsRef.current)
    const observer = new ResizeObserver(redraw)
    observer.observe(canvas)
    redraw()
    let animationFrameId = 0
    let videoFrameCallbackId: number | null = null
    let stopped = false

    if (typeof video.requestVideoFrameCallback === 'function') {
      const onVideoFrame = () => {
        if (stopped) return
        redraw()
        videoFrameCallbackId = video.requestVideoFrameCallback(onVideoFrame)
      }
      videoFrameCallbackId = video.requestVideoFrameCallback(onVideoFrame)
    } else {
      const onAnimationFrame = () => {
        if (stopped) return
        redraw()
        animationFrameId = window.requestAnimationFrame(onAnimationFrame)
      }
      animationFrameId = window.requestAnimationFrame(onAnimationFrame)
    }

    return () => {
      stopped = true
      observer.disconnect()
      if (animationFrameId) window.cancelAnimationFrame(animationFrameId)
      if (videoFrameCallbackId !== null) video.cancelVideoFrameCallback(videoFrameCallbackId)
    }
  }, [stream, experience])

  useEffect(() => {
    if (!autoStartOnMount.current) return
    void startCamera()
    return () => {
      cameraRequest.current += 1
    }
  }, [])

  useEffect(() => {
    if (previousMode.current === mode) return
    previousMode.current = mode
    snapshotSessionRef.current += 1
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
    capturedImageUrls.current = []
    liveSnapshotUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    liveSnapshotUrlsRef.current.clear()
    reportImagesRef.current = []
    stabilityCandidatesRef.current.clear()
    stablePPEByPersonRef.current.clear()
    stableSignatureByPersonRef.current.clear()
    nextLiveImageNumberRef.current = 1
    setCapturedImages([])
    setPreviewIndex(null)
    setCameraError('')
    setReportImages([])
    reportImagesRef.current = []
    if (experience === 'live' && stream) {
      void (async () => {
        await stopCamera()
        await startCamera('live')
      })()
    }
  }, [mode])

  useEffect(() => () => {
    cameraRequest.current += 1
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
    liveSnapshotUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    liveSnapshotUrlsRef.current.clear()
    cameraInputRef.current?.getTracks().forEach((track) => track.stop())
    cameraInputRef.current = null
    void connectionRef.current?.cleanup()
    connectionRef.current = null
  }, [])

  async function startCamera(forExperience: CameraExperience = experience) {
    const requestId = ++cameraRequest.current
    if (forExperience === 'live') {
      snapshotSessionRef.current += 1
      livePeopleRef.current.clear()
      stabilityCandidatesRef.current.clear()
      stablePPEByPersonRef.current.clear()
      stableSignatureByPersonRef.current.clear()
      pendingSnapshotPersonIdsRef.current.clear()
      hasUntrackedPeopleRef.current = false
      lastChecklistCheckAtRef.current = Number.NEGATIVE_INFINITY
      liveDetectionsRef.current = null
      liveDetectionSmootherRef.current.clear()
      setDetectedPersonCount(0)
      setReportPeople([])
      setUntrackedDetectedPeople(0)
      setShowAllChecklistPeople(false)
      setLiveChecklist(emptyChecklist)
    }
    setCameraError('')
    setIsStartingCamera(true)
    setIsVideoReady(false)
    let nextStream = cameraInputRef.current
    if (!nextStream && !navigator.mediaDevices?.getUserMedia) {
      onCameraAccessUnavailable()
      setCameraError('Camera access is unavailable here. Check browser permissions or choose a photo.')
      setIsStartingCamera(false)
      return
    }

    if (!nextStream || !nextStream.getTracks().some((track) => track.readyState === 'live')) {
      try {
        nextStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        })
      } catch {
        if (requestId === cameraRequest.current) {
          onCameraAccessUnavailable()
          setCameraError('Camera access was denied or unavailable. Allow access in your browser settings and try again.')
          setIsStartingCamera(false)
        }
        return
      }
    }
    onCameraPermissionGranted()

    if (requestId !== cameraRequest.current) {
      if (nextStream !== cameraInputRef.current) nextStream.getTracks().forEach((track) => track.stop())
      return
    }
    cameraInputRef.current = nextStream

    if (forExperience === 'image') {
      setStream(nextStream)
      setPreviewIndex(null)
      setIsStartingCamera(false)
      return
    }

    setStream(nextStream)
    let connection: WebRTCConnection | null = null
    try {
      connection = await webrtc.useStream({
        source: nextStream,
        connector,
        wrtcParams: {
          workspaceName: 'safwan-omar',
          workflowId: 'ppe-compliance-test1',
          imageInputName: 'image',
          streamOutputNames: [],
          dataOutputNames: ['predictions'],
          extraPayload: { assessmentMode: modeRef.current },
        },
        onData: (data) => {
          if (requestId !== cameraRequest.current || forExperience !== 'live') return

          const rawDetectionFrame = readLiveDetectionFrame(data)
          const filteredDetectionFrame = rawDetectionFrame && modeRef.current === 'compliance'
            ? filterComplianceDetectionFrame(rawDetectionFrame)
            : rawDetectionFrame
          const detectionFrame = filteredDetectionFrame
            ? smoothLiveDetectionFrame(filteredDetectionFrame, liveDetectionSmootherRef.current)
            : null
          if (!rawDetectionFrame) liveDetectionSmootherRef.current.clear()
          liveDetectionsRef.current = detectionFrame
          setDetectedPersonCount(countDetectedPeople(detectionFrame))

          if (modeRef.current !== 'compliance') return
          const now = performance.now()
          const observations = readLivePPEObservations(data)
          const hasUntrackedPeople = mergeLivePPEObservations(livePeopleRef.current, observations)
          hasUntrackedPeopleRef.current = hasUntrackedPeopleRef.current || hasUntrackedPeople

          const frame = detectionFrame
          const video = videoRef.current
          for (const observation of observations) {
            const personId = observation.personId
            if (!personId) continue
            const current = new Map<LivePPEItem, { status: LivePPEStatus; confidence: number }>()
            for (const [item, value] of Object.entries(observation.ppe) as Array<[LivePPEItem, { status: LivePPEStatus; confidence: number } | undefined]>) {
              if (value) current.set(item, value)
            }
            const signature = ppeSignature(current)
            const previous = stabilityCandidatesRef.current.get(personId)
            const candidate = previous && previous.signature === signature && now - previous.lastSeenAt <= maximumPPEObservationGapMs
              ? { ...previous, lastSeenAt: now, observations: previous.observations + 1, ppe: current }
              : { signature, startedAt: now, lastSeenAt: now, observations: 1, ppe: current }
            stabilityCandidatesRef.current.set(personId, candidate)
            const personDetection = frame?.detections.find((detection) => isPersonDetection(detection) && detection.temporaryId === personId)
            const alreadyCaptured = stableSignatureByPersonRef.current.get(personId) === signature
            if (
              !video || !frame || !personDetection || alreadyCaptured
              || pendingSnapshotPersonIdsRef.current.has(personId)
              || candidate.observations < minimumStablePPEObservations
              || now - candidate.startedAt < stablePPEWindowMs
            ) continue

            pendingSnapshotPersonIdsRef.current.add(personId)
            const snapshotSession = snapshotSessionRef.current
            const task = (async () => {
              try {
                const blob = await captureAnnotatedVideoFrame(video, frame)
                if (snapshotSessionRef.current !== snapshotSession || stabilityCandidatesRef.current.get(personId)?.signature !== signature) return
                const oldUrl = liveSnapshotUrlsRef.current.get(personId)
                if (oldUrl) URL.revokeObjectURL(oldUrl)
                const url = URL.createObjectURL(blob)
                liveSnapshotUrlsRef.current.set(personId, url)
                stableSignatureByPersonRef.current.set(personId, signature)
                stablePPEByPersonRef.current.set(personId, clonePPE(candidate.ppe))
                const previousImage = reportImagesRef.current.find((image) => image.personId === personId)
                const imageNumber = previousImage?.imageNumber ?? nextLiveImageNumberRef.current++
                const snapshot: ComplianceReportImage = {
                  imageNumber,
                  personId,
                  annotatedImageUrl: url,
                  detections: frame.detections,
                }
                reportImagesRef.current = previousImage
                  ? reportImagesRef.current.map((image) => image.personId === personId ? snapshot : image)
                  : [...reportImagesRef.current, snapshot]
                setReportImages(reportImagesRef.current)
              } catch {
                // Keep the assessment running; a later stable observation can retry.
              } finally {
                pendingSnapshotPersonIdsRef.current.delete(personId)
              }
            })()
            pendingSnapshotTasksRef.current.add(task)
            void task.finally(() => pendingSnapshotTasksRef.current.delete(task))
          }

          if (now - lastChecklistCheckAtRef.current < checklistIntervalMs) return
          lastChecklistCheckAtRef.current = now
          const summary = summarizeLiveChecklist(livePeopleRef.current, hasUntrackedPeopleRef.current)
          setLiveChecklist((previous) => (
            previous.people.length === summary.people.length
            && previous.people.every((person, index) => (
              person.personId === summary.people[index].personId
              && person.status === summary.people[index].status
            ))
            &&
            previous.observedPeople === summary.observedPeople
            && previous.compliantPeople === summary.compliantPeople
            && previous.nonCompliantPeople === summary.nonCompliantPeople
            && previous.pendingPeople === summary.pendingPeople
            && previous.hasUntrackedPeople === summary.hasUntrackedPeople
            && previous.state === summary.state
              ? previous
              : summary
          ))
        },
      })
      if (requestId !== cameraRequest.current) {
        await connection.cleanup()
        if (nextStream !== cameraInputRef.current) nextStream.getTracks().forEach((track) => track.stop())
        return
      }
      connectionRef.current = connection
      setPreviewIndex(null)
    } catch (error) {
      if (connection) {
        void connection.cleanup()
        if (connectionRef.current === connection) connectionRef.current = null
      }
      if (requestId === cameraRequest.current) {
        setCameraError(
          error instanceof Error
            ? `Could not start Roboflow inference: ${error.message}`
            : 'Could not start Roboflow inference. Check the backend configuration and try again.',
        )
      }
    } finally {
      if (requestId === cameraRequest.current) setIsStartingCamera(false)
    }
  }

  async function changeExperience(next: CameraExperience) {
    if (next === experience || isSwitchingExperience) return
    setIsSwitchingExperience(true)
    setIsStartingCamera(false)
    setAssessmentEnded(false)
    setExperience(next)
    snapshotSessionRef.current += 1
    setCameraError('')
    setReportImages([])
    reportImagesRef.current = []
    setPreviewIndex(null)
    setIsVideoReady(false)
    try {
      await stopCamera(true)
      await startCamera(next)
    } finally {
      setIsSwitchingExperience(false)
    }
  }

  async function analyzeImages() {
    if (capturedImages.length === 0 || isSendingImage) return
    setIsSendingImage(true)
    setCameraError('')
    setAnalysisProgress('')
    try {
      const images: ComplianceReportImage[] = []
      const people: ComplianceReportPerson[] = []
      let personNumber = 0
      for (const [index, imageUrl] of capturedImages.entries()) {
        setAnalysisProgress(`Analyzing image ${index + 1} of ${capturedImages.length}…`)
        const imageBlob = await fetch(imageUrl).then((response) => response.blob())
        const form = new FormData()
        form.append('image', imageBlob, `vista-capture-${index + 1}.jpg`)
        form.append('mode', mode)
        const response = await fetch('/api/roboflow/infer-image', { method: 'POST', body: form })
        const body: unknown = await response.json()
        if (!response.ok) {
          const detail = typeof body === 'object' && body !== null && 'detail' in body
            && typeof body.detail === 'string'
            ? body.detail
            : 'Image inference failed. Please try again.'
          throw new Error(`Image ${index + 1}: ${detail}`)
        }

        const frame = readLiveDetectionFrame(body)
        const reportFrame = frame && mode === 'compliance'
          ? filterComplianceDetectionFrame(frame)
          : frame
        const personDetections = reportFrame?.detections.filter(isPersonDetection) ?? []
        const personNumberOffset = personNumber
        if (mode === 'compliance') personNumber += personDetections.length
        images.push({
          imageNumber: index + 1,
          annotatedImageUrl: await createAnnotatedImageUrl(imageUrl, reportFrame),
          detections: reportFrame?.detections ?? [],
        })
        if (mode === 'compliance') {
          personDetections.forEach((detection, detectionIndex) => {
            people.push(toReportPerson(
              detection,
              `image-${index + 1}-${detection.detectionId ?? detectionIndex + 1}`,
              personNumberOffset + detectionIndex + 1,
              index + 1,
            ))
          })
        }
      }

      reportImagesRef.current = images
      setReportImages(images)
      setReportPeople(people)
      setUntrackedDetectedPeople(0)
      await stopCamera()
      setAssessmentEnded(true)
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : 'Could not send this image for analysis.')
    } finally {
      setIsSendingImage(false)
      setAnalysisProgress('')
    }
  }

  async function endAssessment() {
    setShowEndAssessmentPrompt(false)
    await stopCamera()
    if (modeRef.current === 'compliance') {
      await Promise.allSettled(Array.from(pendingSnapshotTasksRef.current))
      const summary = summarizeLiveChecklist(livePeopleRef.current, hasUntrackedPeopleRef.current)
      const statuses = new Map(summary.people.map((person) => [person.personId, person.status]))
      const report = Array.from(livePeopleRef.current, ([personId, ppe], index) => {
        const finalPPE = stablePPEByPersonRef.current.get(personId) ?? ppe
        const afsWorn = finalPPE.get('afs')?.status === 'worn'
        const ppeStatus = (item: LivePPEItem, fallback: LivePPEStatus): LivePPEStatus => finalPPE.get(item)?.status ?? fallback
        const image = reportImagesRef.current.find((entry) => entry.personId === personId)
        return {
          personId,
          personNumber: index + 1,
          imageNumber: image?.imageNumber ?? null,
          status: statuses.get(personId) ?? 'pending',
          ppe: {
            hardhat: afsWorn ? 'not_required' : ppeStatus('hardhat', 'unclear'),
            vest: afsWorn ? 'not_required' : ppeStatus('vest', 'unclear'),
            boots: 'not_assessed',
            harness: ppeStatus('harness', 'not_assessed'),
            afs: ppeStatus('afs', 'not_assessed'),
          },
        } satisfies ComplianceReportPerson
      })
      setReportPeople(report)
      setUntrackedDetectedPeople(Math.max(0, detectedPersonCount - livePeopleRef.current.size))
    }
    setAssessmentEnded(true)
  }

  function startNewAssessment() {
    snapshotSessionRef.current += 1
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
    capturedImageUrls.current = []
    setCapturedImages([])
    setPreviewIndex(null)
    liveSnapshotUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    liveSnapshotUrlsRef.current.clear()
    reportImagesRef.current = []
    setReportImages([])
    setReportPeople([])
    setAssessmentEnded(false)
    setExperience('live')
    nextLiveImageNumberRef.current = 1
    void startCamera('live')
  }

  async function stopCamera(keepCameraInput = false) {
    cameraRequest.current += 1
    const connection = connectionRef.current
    connectionRef.current = null
    const cameraInput = cameraInputRef.current
    if (!keepCameraInput) {
      cameraInputRef.current = null
      cameraInput?.getTracks().forEach((track) => track.stop())
    }

    const activeStream = stream
    if (activeStream && activeStream !== cameraInput) {
      activeStream.getTracks().forEach((track) => track.stop())
    }
    setStream(null)
    if (connection) {
      try {
        await connection.cleanup()
      } catch (error) {
        console.warn('Could not close the Roboflow connection cleanly:', error)
      }
    }
  }

  function addCapturedImage(blob: Blob) {
    if (capturedImageUrls.current.length >= maxCapturedImages) {
      setCameraError(`You can capture up to ${maxCapturedImages} images in this session.`)
      return false
    }

    const url = URL.createObjectURL(blob)
    capturedImageUrls.current = [...capturedImageUrls.current, url]
    setCapturedImages(capturedImageUrls.current)
    setPreviewIndex(capturedImageUrls.current.length - 1)
    setReportImages([])
    setCameraError('')
    if (capturedImageUrls.current.length === maxCapturedImages) void stopCamera()
    return true
  }

  function removeCapturedImage(index: number) {
    const imageUrl = capturedImageUrls.current[index]
    if (!imageUrl) return
    URL.revokeObjectURL(imageUrl)
    const nextImages = capturedImageUrls.current.filter((_, imageIndex) => imageIndex !== index)
    capturedImageUrls.current = nextImages
    setCapturedImages(nextImages)
    setPreviewIndex((current) => {
      if (current === null) return null
      if (current === index) return nextImages.length > 0 ? Math.min(index, nextImages.length - 1) : null
      return current > index ? current - 1 : current
    })
    setReportImages([])
    setCameraError('')
  }

  function capturePhoto() {
    if (capturePending.current || capturedImageUrls.current.length >= maxCapturedImages) return

    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('The camera is still starting. Please try capturing again.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('The photo could not be captured. Please try again.')
      return
    }

    capturePending.current = true
    setIsCapturing(true)
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    void canvasToJpeg(canvas).then((blob) => {
      capturePending.current = false
      setIsCapturing(false)
      addCapturedImage(blob)
    }).catch((error: unknown) => {
      capturePending.current = false
      setIsCapturing(false)
      setCameraError(error instanceof Error ? error.message : 'The photo could not be captured. Please try again.')
    })
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (files.length === 0) return
    const remainingSlots = maxCapturedImages - capturedImageUrls.current.length
    if (remainingSlots <= 0) {
      setCameraError(`You can capture up to ${maxCapturedImages} images in this session.`)
      return
    }

    let errorMessage = files.length > remainingSlots
      ? `Only ${remainingSlots} more image${remainingSlots === 1 ? '' : 's'} can be added.`
      : ''
    const previousImageCount = capturedImageUrls.current.length
    for (const file of files.slice(0, remainingSlots)) {
      try {
        addCapturedImage(file)
      } catch (error) {
        errorMessage = error instanceof Error
          ? `${file.name}: ${error.message}`
          : `Could not prepare ${file.name} for analysis.`
      }
    }
    if (
      capturedImageUrls.current.length > previousImageCount
      && capturedImageUrls.current.length < maxCapturedImages
    ) {
      void stopCamera()
    }
    if (errorMessage) setCameraError(errorMessage)
  }

  const modeTitle = mode === 'compliance' ? 'PPE Compliance' : 'Hazard Detection'
  const previewImageUrl = previewIndex === null ? null : capturedImages[previewIndex]
  const showCameraLoader = isSwitchingExperience || isStartingCamera || (!!stream && !isVideoReady)
  const detectedPeopleWithoutPPEStatus = Math.max(0, detectedPersonCount - liveChecklist.observedPeople)
  const checklistPeople = [
    ...liveChecklist.people,
    ...Array.from({ length: detectedPeopleWithoutPPEStatus }, (_, index) => ({
      personId: `detected-person-${index}`,
      status: 'noncompliant' as const,
    })),
  ]
  const checklistState = detectedPeopleWithoutPPEStatus > 0 ? 'noncompliant' : liveChecklist.state

  return (
    <main aria-label="Camera" className="mobile-camera-fullscreen">
      {stream && (
        <video autoPlay className="mobile-camera-media" muted playsInline ref={videoRef} />
      )}
      {stream && experience === 'live' && (
        <canvas aria-hidden="true" className="mobile-camera-detections" ref={detectionCanvasRef} />
      )}
      {!stream && !previewImageUrl && <div aria-hidden="true" className="mobile-camera-unavailable" />}
      {previewImageUrl && (
        <img
          alt={`Preview of ${modeTitle} image ${previewIndex !== null ? previewIndex + 1 : ''}`}
          className="mobile-camera-media mobile-camera-image-preview"
          src={previewImageUrl}
        />
      )}
      <header className="mobile-camera-overlay-header">
        <MobileBrand cameraOverlay />
        <div className="mobile-camera-header-actions flex-direction-column gap-3">
           <button
            aria-label={`Switch to ${experience === 'live' ? 'send image' : 'live'} mode`}
            className="mobile-camera-experience-toggle"
            disabled={isSwitchingExperience || isSendingImage}
            onClick={() => void changeExperience(experience === 'live' ? 'image' : 'live')}
            type="button"
          >
            <Icon className="size-4" name={experience === 'live' ? 'camera' : 'activity'} />
            <span>{experience === 'live' ? 'Send image' : 'Live'}</span>
        </button>
          <MobileConnectionStatus cameraOverlay status={apiStatus} />
        </div>
      </header>
      
      {showCameraLoader && (
        <div className="mobile-camera-loader" role="status" aria-live="polite">
          <span className="mobile-camera-spinner" aria-hidden="true" />
          <span>{isSwitchingExperience ? 'Switching camera mode…' : isStartingCamera ? 'Starting camera…' : experience === 'live' ? 'Connecting to live detection…' : 'Preparing camera preview…'}</span>
        </div>
      )}

      {mode === 'compliance' && experience === 'live' && stream && !assessmentEnded && (
        <aside
          aria-label="Live PPE checklist status"
          aria-live="polite"
          className={`mobile-live-checklist mobile-live-checklist--${checklistState}`}
        >
          <div className="mobile-live-checklist-heading">
            {checklistPeople.length === 0 && (
              <span className="mobile-live-checklist-label">
                {liveChecklist.hasUntrackedPeople ? 'Tracking people…' : 'Waiting for people'}
              </span>
            )}
            {checklistPeople.length > 0 && (
              <span className="mobile-live-checklist-count">
                {liveChecklist.compliantPeople}/{checklistPeople.length} compliant
              </span>
            )}
          </div>
          <div
            aria-label="Observed people PPE status"
            className={`mobile-live-checklist-dots ${showAllChecklistPeople ? 'mobile-live-checklist-dots--expanded' : ''}`}
            role="list"
          >
            {(showAllChecklistPeople ? checklistPeople : checklistPeople.slice(0, 10)).map((person, index) => (
              <span
                aria-label={`Person ${index + 1}: ${person.status === 'compliant' ? 'compliant' : person.status === 'noncompliant' ? 'not compliant' : 'needs review'}`}
                className={`mobile-live-checklist-dot mobile-live-checklist-dot--${person.status}`}
                key={person.personId}
                role="listitem"
                title={`Person ${index + 1}: ${person.status === 'compliant' ? 'compliant' : person.status === 'noncompliant' ? 'not compliant' : 'needs review'}`}
              />
            ))}
          </div>
          {checklistPeople.length > 10 && (
            <button
              aria-expanded={showAllChecklistPeople}
              className="mobile-live-checklist-toggle"
              onClick={() => setShowAllChecklistPeople((shown) => !shown)}
              type="button"
            >
              {showAllChecklistPeople ? 'Show fewer' : `Show ${checklistPeople.length - 10} more`}
            </button>
          )}
          {liveChecklist.hasUntrackedPeople && (
            <span className="mobile-live-checklist-note">Some detections are not tracked</span>
          )}
        </aside>
      )}

      {assessmentEnded ? (
        mode === 'compliance' || reportImages.length > 0 ? (
          <MobileComplianceReportPage
            mode={mode}
            people={reportPeople}
            images={reportImages}
            untrackedDetectedPeople={untrackedDetectedPeople}
            onReturnToModules={onReturnToModules}
            onStartNewAssessment={startNewAssessment}
          />
        ) : (
          <section aria-labelledby="assessment-ended-title" className="mobile-camera-ended-panel">
            <span className="mobile-camera-prompt-icon"><Icon className="size-7" name="check" /></span>
            <h1 id="assessment-ended-title">Assessment ended</h1>
            <p>Live detection has stopped. Choose what you’d like to do next.</p>
            <button className="button-primary" onClick={onReturnToModules} type="button">Return to modules</button>
            <button className="mobile-camera-ended-restart" onClick={() => { setAssessmentEnded(false); void startCamera('live') }} type="button">Start a new live assessment</button>
          </section>
        )
      ) : null}

      {!assessmentEnded && !stream && !previewImageUrl && !isStartingCamera && !isSwitchingExperience && (
        <section aria-label="Enable camera" className="mobile-camera-center-prompt">
          <span className="mobile-camera-prompt-icon"><Icon className="size-7" name="camera" /></span>
          <h1>Camera access needed</h1>
          <p>Allow camera access to see a live preview and capture an image.</p>
          <button className="button-primary mobile-camera-enable" onClick={() => void startCamera()} type="button">
            Enable camera
          </button>
          {cameraError && <p className="camera-message" role="alert">{cameraError}</p>}
        </section>
      )}

      {cameraError && (stream || previewImageUrl) && (
        <p className="camera-message mobile-camera-error" role="alert">{cameraError}</p>
      )}

      {showEndAssessmentPrompt && (
        <div className="mobile-camera-dialog-backdrop">
          <section aria-labelledby="end-assessment-title" aria-modal="true" className="mobile-camera-end-dialog" role="dialog">
            <span className="mobile-camera-prompt-icon"><Icon className="size-7" name="activity" /></span>
            <h2 id="end-assessment-title">End live assessment?</h2>
            <p>Live detection will stop. You can then choose the next step for this assessment.</p>
            <div className="mobile-camera-end-dialog-actions">
              <button className="button-secondary" onClick={() => setShowEndAssessmentPrompt(false)} type="button">Keep assessing</button>
              <button className="button-primary" onClick={() => void endAssessment()} type="button">End assessment</button>
            </div>
          </section>
        </div>
      )}

      <section aria-label="Camera controls" className="mobile-camera-bottom-controls" hidden={assessmentEnded}>
        {experience === 'live' && mode === 'compliance' && reportImages.length > 0 && (
          <div aria-label="Stable person snapshots" className="mobile-live-snapshot-strip" aria-live="polite">
            {reportImages.map((image) => (
              <figure className="mobile-live-snapshot-tile" key={image.personId ?? image.imageNumber}>
                <img alt={`Stable PPE snapshot for Roboflow ID ${image.personId}`} src={image.annotatedImageUrl} />
                <figcaption>Person {image.imageNumber} · {image.personId}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {experience === 'image' && <div
          aria-label={`${capturedImages.length} of ${maxCapturedImages} images captured`}
          aria-live="polite"
          className="mobile-camera-image-counter"
          role="status"
        >
          <Icon className="size-4" name="camera" />
          <span>{capturedImages.length}/{maxCapturedImages}</span>
        </div>}

        {experience === 'image' && capturedImages.length > 0 && (
          <div aria-label="Captured image previews" className="mobile-camera-thumbnail-list">
            {capturedImages.map((imageUrl, index) => (
              <div className="mobile-camera-thumbnail-item" key={imageUrl}>
                <button
                  aria-label={`Preview captured image ${index + 1}`}
                  aria-pressed={previewIndex === index}
                  className={`mobile-camera-thumbnail ${previewIndex === index ? 'mobile-camera-thumbnail-active' : ''}`}
                  disabled={isSendingImage}
                  onClick={() => setPreviewIndex(index)}
                  type="button"
                >
                  <img alt="" src={imageUrl} />
                  <span>{index + 1}</span>
                </button>
                <button
                  aria-label={`Remove image ${index + 1}`}
                  className="mobile-camera-thumbnail-remove"
                  disabled={isSendingImage}
                  onClick={() => removeCapturedImage(index)}
                  type="button"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div aria-label="Assessment mode" className="mobile-camera-mode-switch" role="group">
          <button
            aria-pressed={mode === 'compliance'}
            className={`mobile-camera-mode ${mode === 'compliance' ? 'mobile-camera-mode-active' : ''}`}
            disabled={isSendingImage}
            onClick={() => onModeChange('compliance')}
            type="button"
          >
            <Icon className="size-5" name="shield" />
            <span>PPE Compliance</span>
          </button>
          <button
            aria-pressed={mode === 'hazard'}
            className={`mobile-camera-mode ${mode === 'hazard' ? 'mobile-camera-mode-active' : ''}`}
            disabled={isSendingImage}
            onClick={() => onModeChange('hazard')}
            type="button"
          >
            <Icon className="size-5" name="activity" />
            <span>Hazard Detection</span>
          </button>
        </div>

        <div className="mobile-camera-capture-controls">
          {experience === 'live' && stream ? (
            <button className="button-primary mobile-camera-end-button" onClick={() => setShowEndAssessmentPrompt(true)} type="button">
              <Icon className="size-4" name="check" /> End assessment
            </button>
          ) : experience === 'live' && !stream && assessmentEnded ? null : experience === 'live' ? (
            <span className="mobile-camera-control-hint">Start live detection to begin assessment</span>
          ) : stream && previewIndex === null ? (
            <button
              aria-label={`Capture ${modeTitle} image`}
              className="mobile-camera-capture"
              disabled={isCapturing || isSendingImage || capturedImages.length >= maxCapturedImages}
              onClick={capturePhoto}
              type="button"
            >
              <Icon className="size-6" name="camera" />
            </button>
          ) : stream ? (
            <button className="button-primary mobile-camera-restart" onClick={() => setPreviewIndex(null)} type="button">
              <Icon className="size-4" name="camera" /> Back to live camera
            </button>
          ) : previewImageUrl ? (
            <button className="button-primary mobile-camera-restart" onClick={() => void startCamera()} type="button">
              <Icon className="size-4" name="camera" /> Open camera again
            </button>
          ) : (
            <span className="mobile-camera-control-hint">Enable camera to capture</span>
          )}
          {experience === 'image' && capturedImages.length < maxCapturedImages && !isSendingImage && (
            <label className="button-secondary mobile-camera-upload">
              <Icon className="size-4" name="file" />
              <span>Choose photos</span>
              <input accept="image/*" disabled={isSendingImage} multiple onChange={handleFileChange} type="file" />
            </label>
          )}
        </div>
        {experience === 'image' && capturedImages.length > 0 && (
          <button className="button-primary mobile-camera-verify" disabled={isSendingImage} onClick={() => void analyzeImages()} type="button">
            <Icon className="size-4" name="sparkles" />
            {isSendingImage ? analysisProgress || 'Analyzing images…' : `Analyze ${capturedImages.length} image${capturedImages.length === 1 ? '' : 's'}`}
          </button>
        )}
      </section>
    </main>
  )
}
