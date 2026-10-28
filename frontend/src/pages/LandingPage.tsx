import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import type { ApiStatus } from '../types/navigation'
import { Icon } from '../components/ui/Icon'

type LandingPageProps = {
  apiStatus: ApiStatus
  onOpenDashboard: () => void
}

const statusLabel: Record<ApiStatus, string> = {
  checking: 'Checking services',
  connected: 'API connected',
  unavailable: 'API offline',
}

const capabilities = [
  {
    number: '01',
    title: 'Capture site conditions',
    description: 'Start from a worksite photo captured on a phone or selected from the device.',
  },
  {
    number: '02',
    title: 'Identify visible hazards',
    description: 'Use the existing Roboflow object-detection model to surface relevant visual findings.',
  },
  {
    number: '03',
    title: 'Prepare HIRADC context',
    description: 'Bring detection output into the existing HIRADC RAG for a draft that a competent person can review.',
  },
]

const technology = [
  ['React + TypeScript', 'Responsive web interface'],
  ['Vite + Tailwind CSS', 'Fast frontend development'],
  ['Python + FastAPI', 'Backend service layer'],
  ['Roboflow + HIRADC RAG', 'Detection and hazard reasoning'],
]

export function LandingPage({ apiStatus, onOpenDashboard }: LandingPageProps) {
  const [showAppQr, setShowAppQr] = useState(false)
  const appUrl = `${window.location.origin}/app/`

  useEffect(() => {
    if (!showAppQr) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAppQr(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAppQr])

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="landing-header">
        <div className="site-container flex h-[68px] items-center justify-between gap-5">
          <a aria-label="VISTA home" className="flex shrink-0 items-center gap-3 no-underline" href="#home">
            <BrandMark />
            <span className="font-display text-lg font-medium tracking-[0.02em]">VISTA</span>
          </a>
          <nav aria-label="Page navigation" className="hidden items-center gap-7 md:flex">
            <a className="nav-link" href="#how-it-works">How it works</a>
            <a className="nav-link" href="#capabilities">Capabilities</a>
            <a className="nav-link" href="#technology">Technology</a>
          </nav>
          <div className="flex shrink-0 items-center gap-4">
            {/* <span aria-live="polite" className="hidden text-sm text-muted sm:inline">{statusLabel[apiStatus]}</span> */}
            <button aria-label="Show QR code to open VISTA mobile app" className="icon-button qr-trigger" onClick={() => setShowAppQr(true)} title="Try VISTA on your phone" type="button">
              <Icon className="size-[19px]" name="qr" />
            </button>
            <button className="button-primary h-10 px-4 text-sm" onClick={onOpenDashboard} type="button">
              Dashboard <Icon className="size-4" name="arrow-right" />
            </button>
          </div>
        </div>
      </header>

      <main id="home">
        <section className="hero-stage">
          <div className="site-container hero-grid">
            <div className="hero-copy">
              <h1 className="hero-title">See the worksite. Understand the risk.</h1>
              <p className="hero-lead">VISTA brings visual hazard detection and HIRADC reasoning into one field-ready workspace.</p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button className="button-primary h-12 px-5" onClick={onOpenDashboard} type="button">
                  Open dashboard <Icon className="size-4" name="arrow-right" />
                </button>
                <a className="button-secondary h-12 px-5" href="#how-it-works">See how it works</a>
              </div>
            </div>
            <figure className="hero-figure">
              <img
                alt="A construction worker uses VISTA on a phone to identify a potential worksite hazard."
                className="hero-image"
                fetchPriority="high"
                height="944"
                src="/vista-hazard-overlay.jpg"
                width="1680"
              />
              <figcaption>Visual hazard identification on a construction site</figcaption>
            </figure>
          </div>
        </section>

        <section className="section-block" id="capabilities">
          <div className="site-container">
            <SectionIntro title="From site image to safety context" description="Turn site observations into assessments people can review." />
            <div className="capability-ledger">
              {capabilities.map((capability) => (
                <article className="capability-row" key={capability.number}>
                  <span className="capability-number">{capability.number}</span>
                  <div className="min-w-0">
                    <h3>{capability.title}</h3>
                    <p>{capability.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="workflow-band" id="how-it-works">
          <div className="site-container workflow-grid">
            <SectionIntro title="A clear path from image to action" description="Keep each stage understandable, with people in control of the final assessment." />
            <ol className="workflow-list">
              {[
                { title: 'Capture', copy: 'Take or select a worksite image.' },
                { title: 'Analyze', copy: 'Review detected objects and possible hazards.' },
                { title: 'Assess', copy: 'Use HIRADC context to prepare a reviewable draft.' },
              ].map((step) => (
                <li className="workflow-step" key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </li>
              ))}
            </ol>
            <p className="review-note"><Icon className="size-[18px] shrink-0 text-accent" name="shield" />Built to support competent-person review and site-specific safety procedures.</p>
          </div>
        </section>

        <section className="section-block" id="technology">
          <div className="site-container">
            <SectionIntro title="Built around the VISTA stack" description="A progressive web app connects field users to the existing detection and hazard-reasoning services." />
            <dl className="technology-ledger">
              {technology.map(([name, detail]) => (
                <div className="technology-row" key={name}>
                  <dt>{name}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
            <p aria-live="polite" className="service-status">{statusLabel[apiStatus]}</p>
          </div>
        </section>

        <section className="closing-band">
          <div className="site-container closing-content">
            <div>
              <h2>Make your next assessment easier to review.</h2>
              <p>Open the VISTA workspace to explore the current development flow.</p>
            </div>
            <button className="button-primary h-12 shrink-0 px-5" onClick={onOpenDashboard} type="button">
              Open dashboard <Icon className="size-4" name="arrow-right" />
            </button>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-container footer-content">
          <a aria-label="VISTA home" className="flex items-center gap-3 no-underline" href="#home">
            <BrandMark />
            <span className="font-medium">VISTA PWD</span>
          </a>
          <p>Visual Intelligence for Safety, Threats &amp; Assessments</p>
          <p>For decision support. Review all findings before use.</p>
        </div>
      </footer>

      {showAppQr && (
        <div className="qr-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowAppQr(false) }}>
          <section aria-labelledby="qr-dialog-title" aria-modal="true" className="qr-dialog" role="dialog">
            <button aria-label="Close QR code" className="qr-dialog-close" onClick={() => setShowAppQr(false)} type="button">×</button>
            <span className="brand-mark qr-dialog-mark"><Icon className="size-[18px]" name="shield" /></span>
            <p className="qr-dialog-eyebrow">VISTA mobile app</p>
            <h2 id="qr-dialog-title">Try VISTA on your phone</h2>
            <p className="qr-dialog-copy">Scan this code with your phone camera to open the mobile assessment experience.</p>
            <div className="qr-code-frame"><QRCodeSVG value={appUrl} size={220} level="M" title="QR code linking to the VISTA mobile app" /></div>
            <code className="qr-dialog-url">{appUrl}</code>
            {window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? (
              <p className="qr-dialog-note">For phone testing, open this site on your computer using its network address. A phone cannot reach your computer through “localhost”.</p>
            ) : null}
          </section>
        </div>
      )}
    </div>
  )
}

function BrandMark() {
  return <span className="brand-mark"><Icon className="size-[18px]" name="shield" /></span>
}

function SectionIntro({ description, title }: { description: string; title: string }) {
  return (
    <div className="section-intro">
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}
