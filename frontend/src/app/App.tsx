import { useCallback, useEffect, useState } from 'react'
import { AppShell } from '../components/layout/AppShell'
import { LandingPage } from '../pages/LandingPage'
import { WorkspacePage } from '../pages/WorkspacePage'
import type { ApiStatus, ViewKey } from '../types/navigation'

export default function App() {
  const [activeView, setActiveView] = useState<ViewKey>('landing')
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking')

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

  if (activeView === 'landing') {
    return <LandingPage apiStatus={apiStatus} onOpenWorkspace={() => setActiveView('assessments')} />
  }

  return (
    <AppShell activeView={activeView} apiStatus={apiStatus} onNavigate={setActiveView}>
      <WorkspacePage view={activeView} />
    </AppShell>
  )
}
