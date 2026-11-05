import type { ApiStatus } from '../../types/navigation'
import { Icon } from '../ui/Icon'

type MobileConnectionStatusProps = {
  status: ApiStatus
  cameraOverlay?: boolean
}

const statusLabel: Record<ApiStatus, string> = {
  checking: 'Checking',
  connected: 'Online',
  unavailable: 'Offline',
}

export function MobileConnectionStatus({ status, cameraOverlay = false }: MobileConnectionStatusProps) {
  return (
    <span
      aria-live="polite"
      className={`mobile-connection-status ${cameraOverlay ? 'mobile-connection-status--camera' : ''}`}
      data-status={status}
    >
      <Icon
        className="mobile-connection-status-icon"
        name={status === 'connected' ? 'plug-connected' : 'cloud-offline'}
      />
      {statusLabel[status]}
    </span>
  )
}
