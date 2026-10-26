import type { ReactNode } from 'react'
import type { ApiStatus, ViewKey } from '../../types/navigation'
import { Icon, type IconName } from '../ui/Icon'

type AppShellProps = {
  activeView: ViewKey
  apiStatus: ApiStatus
  children: ReactNode
  onNavigate: (view: ViewKey) => void
}

const navigation: { key: ViewKey; label: string; icon: IconName }[] = [
  { key: 'landing', label: 'Home', icon: 'grid' },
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
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900 lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <Brand />
        <div className="px-4 pt-8">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>
          <nav aria-label="Main navigation" className="mt-3 space-y-1">
            {navigation.map((item) => (
              <NavButton
                active={activeView === item.key}
                icon={item.icon}
                key={item.key}
                label={item.label}
                onClick={() => onNavigate(item.key)}
              />
            ))}
          </nav>
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-800">Development status</p>
            <div className="mt-3 flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${apiStatus === 'connected' ? 'bg-emerald-500' : apiStatus === 'checking' ? 'animate-pulse bg-amber-400' : 'bg-slate-300'}`}
              />
              <span className="text-xs text-slate-500">{statusText[apiStatus]}</span>
            </div>
          </div>
          <p className="mt-4 px-1 text-[11px] text-slate-400">VISTA PWD · Development</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-9">
            <div className="lg:hidden"><Brand compact /></div>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              <span>Workspace</span><span className="text-slate-300">/</span>
              <span className="font-medium capitalize text-slate-800">{activeView}</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 sm:flex">
                <span className={`size-1.5 rounded-full ${apiStatus === 'connected' ? 'bg-emerald-500' : apiStatus === 'checking' ? 'bg-amber-400' : 'bg-slate-400'}`} />
                <span className="text-xs font-medium text-slate-600">{statusText[apiStatus]}</span>
              </div>
              <button aria-label="Notifications" className="grid size-9 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800" type="button">
                <Icon className="size-[18px]" name="bell" />
              </button>
              <div aria-label="VISTA workspace" className="grid size-9 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">V</div>
            </div>
          </div>
          <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2 lg:hidden">
            {navigation.map((item) => (
              <NavButton
                active={activeView === item.key}
                icon={item.icon}
                key={item.key}
                label={item.label}
                onClick={() => onNavigate(item.key)}
                compact
              />
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-7 pb-12 sm:px-6 sm:py-9 lg:px-9">
          {children}
        </main>
      </div>
    </div>
  )
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${compact ? '' : 'h-16 border-b border-slate-100 px-6'}`}>
      <div className="grid size-9 place-items-center rounded-xl bg-sky-700 text-white shadow-sm shadow-sky-900/15">
        <Icon className="size-5" name="shield" />
      </div>
      <div>
        <p className="text-sm font-bold tracking-wide text-slate-900">VISTA</p>
        {!compact && <p className="text-[10px] font-medium tracking-wide text-slate-400">SAFETY WORKSPACE</p>}
      </div>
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
      className={`flex shrink-0 items-center gap-3 rounded-xl text-sm font-medium transition ${compact ? 'px-3 py-2' : 'w-full px-3 py-2.5'} ${active ? 'bg-sky-50 text-sky-800' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
      onClick={onClick}
      type="button"
    >
      <Icon className="size-[18px]" name={icon} />
      {label}
    </button>
  )
}
