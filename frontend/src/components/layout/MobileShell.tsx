import type { ReactNode } from 'react'
import type { MobileNavigationItem } from '../../types/navigation'
import { Icon, type IconName } from '../ui/Icon'

type MobileShellProps = {
  activeView: MobileNavigationItem
  children: ReactNode
  onNavigate: (view: MobileNavigationItem) => void
}

export function MobileShell({ activeView, children, onNavigate }: MobileShellProps) {
  const isCameraView = activeView === 'camera' || activeView === 'compliance' || activeView === 'hazard'
  const primaryNavigation = activeView === 'home'
    ? { key: 'camera' as const, label: 'Camera', icon: 'camera' as const }
    : { key: 'home' as const, label: 'Home', icon: 'home' as const }
  const navigation: { key: MobileNavigationItem; label: string; icon: IconName }[] = [
    primaryNavigation,
    { key: 'history', label: 'History', icon: 'file' },
    { key: 'profile', label: 'Profile', icon: 'user' },
  ]

  return (
    <div className="mobile-shell">

      <div className="mobile-main">{children}</div>
      <nav aria-label="Main navigation" className="mobile-bottom-navigation">
        {navigation.map((item) => {
          const isActive = item.key === 'home'
            ? activeView === 'home'
            : item.key === 'camera'
              ? activeView === 'camera'
              : activeView === item.key
          const isCameraHomeTab = item.key === 'camera' || item.key === 'home'

          return (
            <button
              aria-current={item.key === 'home' && isCameraView ? undefined : isActive ? 'page' : undefined}
              className={`mobile-tab ${isCameraHomeTab ? 'mobile-tab-primary' : ''} ${isActive ? 'mobile-tab-active' : ''}`}
              key={item.key}
              onClick={() => onNavigate(item.key)}
              type="button"
            >
              <Icon
                className="size-[20px]"
                name={item.icon}
                variant={isActive && (item.key === 'history' || item.key === 'profile') ? 'solid' : 'outline'}
              />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
