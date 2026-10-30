import { Icon } from '../../components/ui/Icon'
import { MobileConnectionStatus } from '../../components/mobile/MobileConnectionStatus'
import type { ApiStatus } from '../../types/navigation'

type MobilePlaceholderPageProps = {
  apiStatus: ApiStatus
  description: string
  title: string
}

export function MobilePlaceholderPage({ apiStatus, description, title }: MobilePlaceholderPageProps) {
  return (
    <div className="mobile-app-backdrop">
      <main className="mobile-app-shell">
        <header className="mobile-app-header">
          <a aria-label="VISTA home" className="mobile-app-brand" href="/">
            <span className="brand-mark"><Icon className="size-[22px]" name="shield" /><span>VISTA</span>
            </span>
          </a>
          <MobileConnectionStatus status={apiStatus} />
        </header>

        <section className="mobile-app-heading">
          <h1>{title}</h1>
          <p>{description}</p>
        </section>

        <section aria-label={`${title} view`} className="detection-results">
          <div className="detection-results-heading">
            <Icon className="size-5 text-accent" name="activity" />
            <h2>Coming soon</h2>
          </div>
          <p>This mobile view is ready for future features.</p>
        </section>
      </main>
    </div>
  )
}
