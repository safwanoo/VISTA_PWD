import type { ReactNode } from 'react'
import type { ApiStatus, WorkspaceViewKey } from '../../types/navigation'
import { Icon, type IconName } from '../ui/Icon'
import { PwaInstallButton } from '../mobile/PwaInstallButton'


type AppShellProps = {
  activeView: WorkspaceViewKey
  apiStatus: ApiStatus
  children: ReactNode
  onNavigate: (view: WorkspaceViewKey) => void
}

const navigation: { key: WorkspaceViewKey; label: string; icon: IconName }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { key: 'assessments', label: 'Assessments', icon: 'clipboard' },
  { key: 'reports', label: 'Reports', icon: 'file' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
]

const statusText: Record<ApiStatus, string> = {
  checking: 'Checking API',
  connected: 'API connected',
  unavailable: 'API unavailable',
}

export function AppShell({ activeView, apiStatus, children, onNavigate }: AppShellProps) {
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Brand />
        <nav aria-label="Main navigation" className="sidebar-navigation">
          <p className="sidebar-heading">Workspace</p>
          <div className="grid gap-1">
            {navigation.map((item) => (
              <NavButton
                active={activeView === item.key}
                icon={item.icon}
                key={item.key}
                label={item.label}
                onClick={() => onNavigate(item.key)}
              />
            ))}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <div aria-live="polite" className="connection-state">
            <span className={`connection-indicator connection-indicator-${apiStatus}`} />
            <span>{statusText[apiStatus]}</span>
          </div>
          <PwaInstallButton />
          <p className="sidebar-footnote">VISTA PWD, development</p>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="mobile-brand"><Brand compact /></div>
            <p className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><span className="capitalize text-ink">{activeView}</span></p>
            <div className="topbar-actions">
              <div aria-live="polite" className="connection-state topbar-connection">
                <span className={`connection-indicator connection-indicator-${apiStatus}`} />
                <span>{statusText[apiStatus]}</span>
              </div>
              <button aria-label="Notifications" className="icon-button" type="button">
                <Icon className="size-[18px]" name="bell" />
              </button>
              <div aria-label="VISTA workspace" className="user-mark">V</div>
            </div>
          </div>
          <nav aria-label="Main navigation" className="mobile-navigation">
            {navigation.map((item) => (
              <NavButton
                active={activeView === item.key}
                compact
                icon={item.icon}
                key={item.key}
                label={item.label}
                onClick={() => onNavigate(item.key)}
              />
            ))}
          </nav>
        </header>
        <main className="workspace-main">{children}</main>
      </div>
    </div>
  )
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand-lockup ${compact ? 'brand-lockup-compact' : ''}`}>
      <span className="brand-mark"><Icon className="size-[18px]" name="shield" /></span>
      <span className="brand-text">
        <span>VISTA</span>
        {!compact && <span className="brand-subtitle">Safety workspace</span>}
      </span>
    </div>
  )
}

function NavButton({
  active,
  compact = false,
  icon,
  label,
  onClick,
}: {
  active: boolean
  compact?: boolean
  icon: IconName
  label: string
  onClick: () => void
}) {
  return (
    <button
      aria-current={active ? 'page' : undefined}
      className={`nav-button ${active ? 'nav-button-active' : ''} ${compact ? 'nav-button-compact' : ''}`}
      onClick={onClick}
      type="button"
    >
      <Icon className="size-[18px] shrink-0" name={icon} />
      <span>{label}</span>
    </button>
  )
}
