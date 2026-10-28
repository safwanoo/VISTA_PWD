import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Icon } from '../components/ui/Icon'
import type { ApiStatus } from '../types/navigation'
import type { mobileNavigationItem } from '../types/navigation'

const connectionLabel: Record<ApiStatus, string> = {
  checking: 'Checking connection',
  connected: 'API connected',
  unavailable: 'API offline',
}

export function MobileAssessmentPage({ apiStatus }: { apiStatus: ApiStatus }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState('')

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
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  async function startCamera() {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera access is unavailable here. Choose a photo instead.')
      return
    }

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      setStream(nextStream)
      setImageUrl(null)
    } catch {
      setCameraError('Camera access was not available. Allow permission or choose a photo.')
    }
  }

  function stopCamera() {
    setStream((activeStream) => {
      activeStream?.getTracks().forEach((track) => track.stop())
      return null
    })
  }

  function saveImage(nextUrl: string) {
    setImageUrl((previousUrl) => {
      if (previousUrl) URL.revokeObjectURL(previousUrl)
      return nextUrl
    })
  }

  function capturePhoto() {
    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('The photo could not be captured. Please try again.')
        return
      }
      saveImage(URL.createObjectURL(blob))
      stopCamera()
      setCameraError('')
    }, 'image/jpeg', 0.9)
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    stopCamera()
    saveImage(URL.createObjectURL(file))
    setCameraError('')
    event.currentTarget.value = ''
  }

  return (
    <div className="mobile-app-backdrop">
      <main className="mobile-app-shell">
        <header className="mobile-app-header">
          <a aria-label="VISTA home" className="mobile-app-brand" href="/">
            <span className="brand-mark"><Icon className="size-[18px]" name="shield" /></span>
            <span>VISTA</span>
          </a>
          <span aria-live="polite" className="mobile-app-connection">{connectionLabel[apiStatus]}</span>
        </header>

        <section className="mobile-app-heading">
          <h1>Site assessment</h1>
          <p>Capture a worksite image to prepare it for hazard review.</p>
        </section>

        <section aria-label="Worksite camera" className="mobile-camera-stage">
          {imageUrl ? (
            <img alt="Captured worksite for hazard review" className="mobile-camera-media" src={imageUrl} />
          ) : (
            <video autoPlay className="mobile-camera-media" muted playsInline ref={videoRef} />
          )}
          {!stream && !imageUrl && (
            <div className="mobile-camera-prompt">
              <Icon className="size-8 text-accent" name="camera" />
              <p>Camera preview</p>
              <span>Start the rear camera or choose a worksite photo.</span>
            </div>
          )}
          {imageUrl && <span className="capture-state">Image captured</span>}
        </section>

        <div className="mobile-camera-actions">
          {stream ? (
            <button className="button-primary h-12 w-full" onClick={capturePhoto} type="button">
              <Icon className="size-4" name="camera" /> Capture image
            </button>
          ) : (
            <button className="button-primary h-12 w-full" onClick={() => void startCamera()} type="button">
              <Icon className="size-4" name="camera" /> Open camera
            </button>
          )}
          <label className="button-secondary photo-picker">
            Choose a photo
            <input accept="image/*" capture="environment" onChange={handleFileChange} type="file" />
          </label>
          {imageUrl && (
            <button className="retake-button" onClick={() => { saveImage(''); setImageUrl(null); void startCamera() }} type="button">
              Retake image
            </button>
          )}
        </div>

        {cameraError && <p className="camera-message" role="alert">{cameraError}</p>}

        <section aria-labelledby="detection-results-title" className="detection-results">
          <div className="detection-results-heading">
            <Icon className="size-5 text-accent" name="activity" />
            <h2 id="detection-results-title">Detection results</h2>
          </div>
          <p>{imageUrl ? 'This image is ready for analysis. The detection endpoint is not connected yet.' : 'Capture or choose a photo. Detection findings will appear here once the service is connected.'}</p>
        </section>

        <p className="mobile-app-note">Review all findings with a competent person before use.</p>
      </main>
    </div>
  )
}
