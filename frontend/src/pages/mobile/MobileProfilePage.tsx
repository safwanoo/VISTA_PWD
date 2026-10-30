import type { ApiStatus } from '../../types/navigation'
import { MobilePlaceholderPage } from './MobilePlaceholderPage'

export function MobileProfilePage({ apiStatus }: { apiStatus: ApiStatus }) {
  return (
    <MobilePlaceholderPage
      apiStatus={apiStatus}
      description="View and manage your profile and account preferences."
      title="Profile"
    />
  )
}
