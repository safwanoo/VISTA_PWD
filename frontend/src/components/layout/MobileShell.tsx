import type { ReactNode } from 'react'
import type { MobileNavigationItem } from '../../types/navigation'
import { PwaInstallButton } from '../mobile/PwaInstallButton'
import { Icon, type IconName } from '../ui/Icon'

type MobileShellProps = {
  activeView: MobileNavigationItem
  children: ReactNode
  onNavigate: (view: MobileNavigationItem) => void
}

const navigation: { key: MobileNavigationItem; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Home', icon: 'clipboard' },
  { key: 'compliance', label: 'Compliance', icon: 'shield' },
  { key: 'hazard', label: 'Hazard', icon: 'activity' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]

export function MobileShell({ activeView, children, onNavigate }: MobileShellProps) {
  return (
    <div className="mobile-shell">
      <PwaInstallButton />
      <div className="mobile-main">{children}</div>
      <nav aria-label="Main navigation" className="mobile-bottom-navigation">
        {navigation.map((item) => (
          <button
            aria-current={activeView === item.key ? 'page' : undefined}
            className={`mobile-tab ${activeView === item.key ? 'mobile-tab-active' : ''}`}
            key={item.key}
            onClick={() => onNavigate(item.key)}
            type="button"
          >
            <Icon className="size-[19px]" name={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
