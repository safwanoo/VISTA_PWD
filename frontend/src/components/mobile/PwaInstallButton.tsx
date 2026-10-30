import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function getInstallInstructions() {
  const userAgent = navigator.userAgent
  const isAppleMobile =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  if (isAppleMobile) {
    return 'In Safari, tap Share, then choose “Add to Home Screen”.'
  }

  if (/Android/i.test(userAgent) && /Chrome/i.test(userAgent)) {
    return 'In Chrome, open the ⋮ menu and choose “Install app” or “Add to Home screen”.'
  }

  return 'Open your browser menu and choose “Install app” or “Add to Home screen”.'
}

export function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [instructionsOpen, setInstructionsOpen] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [standalone, setStandalone] = useState(false)
  const [promptError, setPromptError] = useState('')

  useEffect(() => {
    const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean }
    setStandalone(
      window.matchMedia('(display-mode: standalone)').matches ||
        navigatorWithStandalone.standalone === true,
    )

    function handleBeforeInstallPrompt(event: Event) {
      const promptEvent = event as BeforeInstallPromptEvent
      promptEvent.preventDefault()
      setInstallPrompt(promptEvent)
    }

    function handleAppInstalled() {
      setInstalled(true)
      setInstallPrompt(null)
      setInstructionsOpen(false)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  async function handleInstallClick() {
    if (!installPrompt) {
      setInstructionsOpen((open) => !open)
      return
    }

    const promptEvent = installPrompt
    setInstallPrompt(null)
    setPromptError('')

    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') {
        setInstalled(true)
      } else {
        setInstructionsOpen(true)
      }
    } catch {
      setPromptError('The install prompt could not be opened. Try the browser menu instead.')
      setInstructionsOpen(true)
    }
  }

  if (standalone) return null

  if (installed) {
    return (
      <p className="mobile-pwa-installed" role="status">
        VISTA installed
      </p>
    )
  }

  return (
    <section aria-label="Install VISTA" className="mobile-pwa-install">
      {instructionsOpen && (
        <div className="mobile-pwa-install-help" id="pwa-install-help" role="status">
          <p>{promptError || getInstallInstructions()}</p>
          <p>
            If the option is unavailable, confirm the site is served over HTTPS and check the
            manifest and service worker in Chrome DevTools.
          </p>
        </div>
      )}
      <button
        aria-controls={instructionsOpen ? 'pwa-install-help' : undefined}
        aria-expanded={instructionsOpen}
        className="button-primary mobile-pwa-install-button"
        onClick={() => void handleInstallClick()}
        type="button"
      >
        Install VISTA
      </button>
    </section>
  )
}
