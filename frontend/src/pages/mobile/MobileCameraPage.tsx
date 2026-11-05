import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { MobileConnectionStatus } from '../../components/mobile/MobileConnectionStatus'
import { MobileBrand } from '../../components/mobile/MobileBrand'
import { Icon } from '../../components/ui/Icon'
import type { ApiStatus } from '../../types/navigation'
import { connectors, webrtc } from '@roboflow/inference-sdk'

const maxCapturedImages = 4
const connector = connectors.withProxyUrl('/api/roboflow/init-webrtc')
type WebRTCConnection = Awaited<ReturnType<typeof webrtc.useStream>>

export type MobileCameraMode = 'compliance' | 'hazard'

type MobileCameraPageProps = {
  apiStatus: ApiStatus
  mode: MobileCameraMode
  onModeChange: (mode: MobileCameraMode) => void
  onReturnToModules: () => void
}

type CameraExperience = 'live' | 'image'

export function MobileCameraPage({ apiStatus, mode, onModeChange, onReturnToModules }: MobileCameraPageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const capturedImageUrls = useRef<string[]>([])
  const previousMode = useRef(mode)
  const capturePending = useRef(false)
  const cameraRequest = useRef(0)
  const connectionRef = useRef<WebRTCConnection | null>(null)
  const cameraInputRef = useRef<MediaStream | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [capturedImages, setCapturedImages] = useState<string[]>([])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [experience, setExperience] = useState<CameraExperience>('live')
  const [isStartingCamera, setIsStartingCamera] = useState(false)
  const [isSwitchingExperience, setIsSwitchingExperience] = useState(false)
  const [isVideoReady, setIsVideoReady] = useState(false)
  const [isSendingImage, setIsSendingImage] = useState(false)
  const [imageResult, setImageResult] = useState<unknown>(null)
  const [showEndAssessmentPrompt, setShowEndAssessmentPrompt] = useState(false)
  const [assessmentEnded, setAssessmentEnded] = useState(false)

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
    if (previousMode.current === mode) return
    previousMode.current = mode
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
    capturedImageUrls.current = []
    setCapturedImages([])
    setPreviewIndex(null)
    setCameraError('')
    setVerificationMessage('')
    setImageResult(null)
  }, [mode])

  useEffect(() => () => {
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
    cameraInputRef.current?.getTracks().forEach((track) => track.stop())
    cameraInputRef.current = null
    void connectionRef.current?.cleanup()
    connectionRef.current = null
  }, [])

  async function startCamera(forExperience: CameraExperience = experience) {
    const requestId = ++cameraRequest.current
    setCameraError('')
    setIsStartingCamera(true)
    setIsVideoReady(false)
    let nextStream = cameraInputRef.current
    if (!nextStream && !navigator.mediaDevices?.getUserMedia) {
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
          setCameraError('Camera access was denied or unavailable. Allow access in your browser settings and try again.')
          setIsStartingCamera(false)
        }
        return
      }
    }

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

    let connection: WebRTCConnection | null = null
    try {
      connection = await webrtc.useStream({
        source: nextStream,
        connector,
        wrtcParams: {
          workspaceName: 'safwan-omar',
          workflowId: 'ppe-compliance-test1',
          imageInputName: 'image',
          streamOutputNames: ['output_image'],
          dataOutputNames: ['predictions'],
        },
        onData: (data) => {
          if (requestId === cameraRequest.current && forExperience === 'live') {
            console.log('Inference results:', data)
          }
        },
      })
      if (requestId !== cameraRequest.current) {
        await connection.cleanup()
        if (nextStream !== cameraInputRef.current) nextStream.getTracks().forEach((track) => track.stop())
        return
      }
      connectionRef.current = connection
      const processedStream = await connection.remoteStream()
      if (requestId !== cameraRequest.current) {
        await connection.cleanup()
        connectionRef.current = null
        if (nextStream !== cameraInputRef.current) nextStream.getTracks().forEach((track) => track.stop())
        return
      }
      setStream(processedStream)
      setPreviewIndex(null)
    } catch (error) {
      if (connection) {
        void connection.cleanup()
        if (connectionRef.current === connection) connectionRef.current = null
      } else {
        nextStream.getTracks().forEach((track) => track.stop())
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
    setCameraError('')
    setImageResult(null)
    setVerificationMessage('')
    setPreviewIndex(null)
    setIsVideoReady(false)
    try {
      await stopCamera(true)
      await startCamera(next)
    } finally {
      setIsSwitchingExperience(false)
    }
  }

  async function sendImageForInference() {
    if (previewIndex === null || isSendingImage) return
    setIsSendingImage(true)
    setCameraError('')
    setImageResult(null)
    try {
      const imageBlob = await fetch(capturedImages[previewIndex]).then((response) => response.blob())
      const form = new FormData()
      form.append('image', imageBlob, `vista-capture-${previewIndex + 1}.jpg`)
      const response = await fetch('/api/roboflow/infer-image', { method: 'POST', body: form })
      const body = await response.json()
      if (!response.ok) throw new Error(body.detail || 'Image inference failed. Please try again.')
      setImageResult(body)
      setVerificationMessage('Image analyzed. Results are shown below.')
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : 'Could not send this image for analysis.')
    } finally {
      setIsSendingImage(false)
    }
  }

  async function endAssessment() {
    setShowEndAssessmentPrompt(false)
    await stopCamera()
    setAssessmentEnded(true)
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
    setCameraError('')
    if (capturedImageUrls.current.length === maxCapturedImages) void stopCamera()
    return true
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
    canvas.toBlob((blob) => {
      capturePending.current = false
      setIsCapturing(false)
      if (!blob) {
        setCameraError('The photo could not be captured. Please try again.')
        return
      }

      addCapturedImage(blob)
    }, 'image/jpeg', 0.9)
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    if (!addCapturedImage(file)) {
      event.currentTarget.value = ''
      return
    }
    void stopCamera()
    event.currentTarget.value = ''
  }

  const modeTitle = mode === 'compliance' ? 'PPE Compliance' : 'Hazard Detection'
  const previewImageUrl = previewIndex === null ? null : capturedImages[previewIndex]
  const showCameraLoader = isSwitchingExperience || isStartingCamera || (!!stream && !isVideoReady)

  return (
    <main aria-label="Camera" className="mobile-camera-fullscreen">
      {stream && (
        <video autoPlay className="mobile-camera-media" muted playsInline ref={videoRef} />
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
            disabled={isSwitchingExperience}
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

      {assessmentEnded ? (
        <section aria-labelledby="assessment-ended-title" className="mobile-camera-ended-panel">
          <span className="mobile-camera-prompt-icon"><Icon className="size-7" name="check" /></span>
          <h1 id="assessment-ended-title">Assessment ended</h1>
          <p>Live detection has stopped. Choose what you’d like to do next.</p>
          <button className="button-primary" onClick={onReturnToModules} type="button">Return to modules</button>
          <button className="mobile-camera-ended-restart" onClick={() => { setAssessmentEnded(false); void startCamera('live') }} type="button">Start a new live assessment</button>
        </section>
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

      {stream && cameraError && <p className="camera-message mobile-camera-error" role="alert">{cameraError}</p>}
      {verificationMessage && (
        <p className="mobile-camera-verification-message" role="status">{verificationMessage}</p>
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
              <button
                aria-label={`Preview captured image ${index + 1}`}
                aria-pressed={previewIndex === index}
                className={`mobile-camera-thumbnail ${previewIndex === index ? 'mobile-camera-thumbnail-active' : ''}`}
                key={imageUrl}
                onClick={() => setPreviewIndex(index)}
                type="button"
              >
                <img alt="" src={imageUrl} />
                <span>{index + 1}</span>
              </button>
            ))}
          </div>
        )}

        <div aria-label="Assessment mode" className="mobile-camera-mode-switch" role="group">
          <button
            aria-pressed={mode === 'compliance'}
            className={`mobile-camera-mode ${mode === 'compliance' ? 'mobile-camera-mode-active' : ''}`}
            onClick={() => onModeChange('compliance')}
            type="button"
          >
            <Icon className="size-5" name="shield" />
            <span>PPE Compliance</span>
          </button>
          <button
            aria-pressed={mode === 'hazard'}
            className={`mobile-camera-mode ${mode === 'hazard' ? 'mobile-camera-mode-active' : ''}`}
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
          ) : capturedImages.length >= maxCapturedImages ? (
            <button
              className="button-primary mobile-camera-verify"
              onClick={() => setVerificationMessage('Verification is not connected yet. Your images have not been uploaded.')}
              type="button"
            >
              <Icon className="size-4" name="sparkles" />
              Start {mode === 'compliance' ? 'PPE' : 'hazard'} verification
            </button>
          ) : stream && previewIndex === null ? (
            <button
              aria-label={`Capture ${modeTitle} image`}
              className="mobile-camera-capture"
              disabled={isCapturing || capturedImages.length >= maxCapturedImages}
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
          {experience === 'image' && capturedImages.length < maxCapturedImages && (
            <label className="button-secondary mobile-camera-upload">
              <Icon className="size-4" name="file" />
              <span>Choose photo</span>
              <input accept="image/*" capture="environment" onChange={handleFileChange} type="file" />
            </label>
          )}
        </div>
        {experience === 'image' && previewImageUrl && (
          <button className="button-primary mobile-camera-verify" disabled={isSendingImage} onClick={() => void sendImageForInference()} type="button">
            <Icon className="size-4" name="sparkles" />
            {isSendingImage ? 'Analyzing image…' : 'Analyze image'}
          </button>
        )}
        {experience === 'image' && imageResult !== null && <pre className="mobile-camera-result" aria-label="Image inference results">{JSON.stringify(imageResult, null, 2)}</pre>}
      </section>
    </main>
  )
}
