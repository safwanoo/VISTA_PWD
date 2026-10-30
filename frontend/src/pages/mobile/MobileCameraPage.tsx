import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { MobileConnectionStatus } from '../../components/mobile/MobileConnectionStatus'
import { Icon } from '../../components/ui/Icon'
import type { ApiStatus } from '../../types/navigation'

const maxCapturedImages = 4

export type MobileCameraMode = 'compliance' | 'hazard'

type MobileCameraPageProps = {
  apiStatus: ApiStatus
  mode: MobileCameraMode
  onModeChange: (mode: MobileCameraMode) => void
}

export function MobileCameraPage({ apiStatus, mode, onModeChange }: MobileCameraPageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const capturedImageUrls = useRef<string[]>([])
  const previousMode = useRef(mode)
  const capturePending = useRef(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [capturedImages, setCapturedImages] = useState<string[]>([])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !stream) return

    video.srcObject = stream
    void video.play().catch(() => setCameraError('Allow camera access to use the live preview.'))
    return () => {
      stream.getTracks().forEach((track) => track.stop())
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
  }, [mode])

  useEffect(() => () => {
    capturedImageUrls.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  async function startCamera() {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable here. Check browser permissions or choose a photo.')
      return
    }

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      setStream(nextStream)
      setPreviewIndex(null)
    } catch {
      setCameraError('Camera access was denied or unavailable. Allow access in your browser settings and try again.')
    }
  }

  function stopCamera() {
    setStream((activeStream) => {
      activeStream?.getTracks().forEach((track) => track.stop())
      return null
    })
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
    if (capturedImageUrls.current.length === maxCapturedImages) stopCamera()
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
    stopCamera()
    event.currentTarget.value = ''
  }

  const modeTitle = mode === 'compliance' ? 'PPE Compliance' : 'Hazard Detection'
  const previewImageUrl = previewIndex === null ? null : capturedImages[previewIndex]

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
        <a aria-label="VISTA home" className="mobile-camera-brand" href="/">
          <span className="brand-mark"><Icon className="size-[22px]" name="shield" /> <span>VISTA</span>
          </span>
        </a>
        <MobileConnectionStatus cameraOverlay status={apiStatus} />
      </header>

      {!stream && !previewImageUrl && (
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

      <section aria-label="Camera controls" className="mobile-camera-bottom-controls">
        <div
          aria-label={`${capturedImages.length} of ${maxCapturedImages} images captured`}
          aria-live="polite"
          className="mobile-camera-image-counter"
          role="status"
        >
          <Icon className="size-4" name="camera" />
          <span>{capturedImages.length}/{maxCapturedImages}</span>
        </div>

        {capturedImages.length > 0 && (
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
          {capturedImages.length >= maxCapturedImages ? (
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
          {capturedImages.length < maxCapturedImages && (
            <label className="button-secondary mobile-camera-upload">
              <Icon className="size-4" name="file" />
              <span>Choose photo</span>
              <input accept="image/*" capture="environment" onChange={handleFileChange} type="file" />
            </label>
          )}
        </div>
      </section>
    </main>
  )
}
