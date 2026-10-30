import type { ApiStatus } from '../../types/navigation'
import { MobileConnectionStatus } from '../../components/mobile/MobileConnectionStatus'
import { Icon } from '../../components/ui/Icon'
import type { MobileCameraMode } from './MobileCameraPage'

type MobileHomePageProps = {
  apiStatus: ApiStatus
  onSelectMode: (mode: MobileCameraMode) => void
}

export function MobileHomePage({ apiStatus, onSelectMode }: MobileHomePageProps) {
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
          <h1>Home</h1>
          <p>Select one of the modules below to get started.</p>
        </section>

        <section aria-label="home modules" className="home-module-grid">
          <button
            className="home-module-card home-module-card--selectable"
            onClick={() => onSelectMode('compliance')}
            type="button"
          >
            <div className="home-module-card-top">
              <span className="home-module-icon-badge">
                <Icon className="size-5" name="shield" />
              </span>
              <span className="home-module-category">Compliance</span>
            </div>
            <div className="home-module-content">
              <h2>PPE compliance</h2>
              <p>Check safety gear against work requirements.</p>
            </div>
          </button>

          <div className="home-module-stack">
            <button
              className="home-module-card home-module-card--selectable"
              onClick={() => onSelectMode('hazard')}
              type="button"
            >
              <div className="home-module-card-top">
                <span className="home-module-icon-badge">
                  <Icon className="size-5" name="activity" />
                </span>
                <span className="home-module-category">Hazard</span>
              </div>
              <div className="home-module-content">
                <h2>Hazard Detection</h2>
                <p>Identify site hazards and recommended controls.</p>
              </div>
            </button>

            <article
              aria-disabled="true"
              className="home-module-card home-module-card--disabled"
            >
              <div className="home-module-card-top">
                <span className="home-module-icon-badge">
                  <Icon className="size-5" name="user" />
                </span>
                <span className="home-module-category">coming soon</span>
              </div>
              <div className="home-module-content">
                <h2>Tool Inspection</h2>
                <p>Scan tools to check for missing parts or damage.</p>
              </div>
            </article>
          </div>
        </section>
      </main>
    </div>
  )
}