import type { ApiStatus } from '../../types/navigation'
import { MobilePlaceholderPage } from './MobilePlaceholderPage'

export function MobileHomePage({ apiStatus }: { apiStatus: ApiStatus }) {
  return (
    <MobilePlaceholderPage
      apiStatus={apiStatus}
      description="Review compliance requirements and site readiness."
      title="Home"
    />
  )
}