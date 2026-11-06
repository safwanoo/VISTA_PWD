import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../components/layout/AppShell'
import { LandingPage } from '../pages/LandingPage'
import { MobileShell } from '../components/layout/MobileShell'
import { MobileCameraPage, type MobileCameraMode } from '../pages/mobile/MobileCameraPage'
import { MobileHomePage } from '../pages/mobile/MobileHomePage'
import { MobilePlaceholderPage } from '../pages/mobile/MobilePlaceholderPage'
import { MobileProfilePage } from '../pages/mobile/MobileProfilePage'
import { WorkspacePage } from '../pages/WorkspacePage'
import type { ApiStatus, MobileNavigationItem, WorkspaceViewKey } from '../types/navigation'

const workspaceRoutes: Record<string, WorkspaceViewKey> = {
  '/dashboard': 'dashboard',
  '/dashboard/assessments': 'assessments',
  '/dashboard/reports': 'reports',
  '/dashboard/settings': 'settings',
}

function normalizePath(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

export default function App() {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname))
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking')
  const [mobileView, setMobileView] = useState<MobileNavigationItem>('home')
  const [cameraMode, setCameraMode] = useState<MobileCameraMode>('compliance')
  const [cameraPermissionGranted, setCameraPermissionGranted] = useState(false)

  const checkApi = useCallback(async () => {
    setApiStatus('checking')
    try {
      const response = await fetch('/api/health')
      setApiStatus(response.ok ? 'connected' : 'unavailable')
    } catch {
      setApiStatus('unavailable')
    }
  }, [])

  useEffect(() => {
    void checkApi()
  }, [checkApi])

  const navigate = useCallback((path: string, replace = false) => {
    const nextPath = normalizePath(path)
    if (normalizePath(window.location.pathname) !== nextPath) {
      if (replace) window.history.replaceState(null, '', nextPath)
      else window.history.pushState(null, '', nextPath)
    }
    setPathname(nextPath)
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const handlePopState = () => setPathname(normalizePath(window.location.pathname))
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  if (pathname === '/') {
    return <LandingPage apiStatus={apiStatus} onOpenDashboard={() => navigate('/dashboard')} />
  }

  if (pathname === '/app') {
    const renderCamera = (mode: MobileCameraMode) => (
      <MobileCameraPage
        apiStatus={apiStatus}
        autoStartCamera={cameraPermissionGranted}
        mode={mode}
        onCameraPermissionGranted={() => setCameraPermissionGranted(true)}
        onCameraAccessUnavailable={() => setCameraPermissionGranted(false)}
        onReturnToModules={() => setMobileView('home')}
        onModeChange={(nextMode) => {
          setCameraMode(nextMode)
          setMobileView(nextMode)
        }}
      />
    )

    const mobilePages: Record<MobileNavigationItem, React.ReactNode> = {
      home: (
        <MobileHomePage
          apiStatus={apiStatus}
          onSelectMode={(mode) => {
            setCameraMode(mode)
            setMobileView(mode)
          }}
        />
      ),
      camera: renderCamera(cameraMode),
      compliance: renderCamera('compliance'),
      hazard: renderCamera('hazard'),
      history: (
        <MobilePlaceholderPage
          apiStatus={apiStatus}
          description="Review your previous safety checks and assessment activity."
          title="History"
        />
      ),
      profile: <MobileProfilePage apiStatus={apiStatus} />,
    }

    return (
      <MobileShell activeView={mobileView} onNavigate={setMobileView}>
        {mobilePages[mobileView]}
      </MobileShell>
    )
  }

  const activeView = workspaceRoutes[pathname] ?? null
  if (!activeView) {
    return (
      <main className="workspace-main">
        <section className="empty-state-panel">
          <div className="empty-state-content">
            <h1>Page not found</h1>
            <p>This VISTA address does not match a page.</p>
            <button className="button-primary mt-6 h-11 px-5" onClick={() => navigate('/')} type="button">
              Return to VISTA home
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <AppShell activeView={activeView} apiStatus={apiStatus} onNavigate={(view) => navigate(view === 'dashboard' ? '/dashboard' : `/dashboard/${view}`)}>
      <WorkspacePage view={activeView} />
    </AppShell>
  )
}
