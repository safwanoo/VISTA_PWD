import type { ApiStatus } from '../types/navigation'
import { Icon } from '../components/ui/Icon'

type LandingPageProps = {
  apiStatus: ApiStatus
  onOpenWorkspace: () => void
}

const statusLabel: Record<ApiStatus, string> = {
  checking: 'Checking services',
  connected: 'API connected',
  unavailable: 'API offline',
}

export function LandingPage({ apiStatus, onOpenWorkspace }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <a aria-label="VISTA home" className="flex items-center gap-3" href="#home">
            <BrandMark />
            <span className="text-lg font-bold tracking-[0.1em] text-slate-900">VISTA</span>
          </a>
          <nav aria-label="Page navigation" className="hidden items-center gap-8 md:flex">
            <a className="text-sm font-medium text-slate-600 transition hover:text-sky-800" href="#how-it-works">How it works</a>
            <a className="text-sm font-medium text-slate-600 transition hover:text-sky-800" href="#capabilities">Capabilities</a>
            <a className="text-sm font-medium text-slate-600 transition hover:text-sky-800" href="#technology">Technology</a>
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-2 sm:flex">
              <span className={`size-1.5 rounded-full ${apiStatus === 'connected' ? 'bg-emerald-500' : apiStatus === 'checking' ? 'animate-pulse bg-amber-400' : 'bg-slate-400'}`} />
              <span className="text-xs font-medium text-slate-600">{statusLabel[apiStatus]}</span>
            </div>
            <button className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky-800 px-4 text-sm font-semibold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800" onClick={onOpenWorkspace} type="button">
              Open workspace <Icon className="size-4" name="arrow-right" />
            </button>
          </div>
        </div>
      </header>

      <main id="home">
        <section className="overflow-hidden bg-[#f6f9fc]">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-28">
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800 shadow-sm">
                <Icon className="size-3.5" name="sparkles" /> Visual safety assessment
              </div>
              <h1 className="mt-6 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-[60px]">
                See the worksite.<br />
                <span className="text-sky-800">Understand the risk.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                VISTA brings visual hazard detection and HIRADC reasoning into one field-ready workspace, helping teams turn site observations into assessments people can review.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-sky-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800" onClick={onOpenWorkspace} type="button">
                  Explore the workspace <Icon className="size-4" name="arrow-right" />
                </button>
                <a className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50" href="#how-it-works">
                  See how it works
                </a>
              </div>
              <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500">
                <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" name="shield" />
                Built to support competent-person review and site-specific safety procedures.
              </p>
            </div>

            <HeroIllustration />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20" id="capabilities">
          <SectionIntro eyebrow="One connected workflow" title="From visual evidence to a reviewable assessment" description="VISTA is designed to connect what teams see on site with the hazard context they need to assess." />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <CapabilityCard icon="camera" number="01" title="Capture site conditions" description="Start from a worksite photo captured on a phone or selected from the device." />
            <CapabilityCard icon="activity" number="02" title="Identify visible hazards" description="Use the existing Roboflow object-detection model to surface relevant visual findings." />
            <CapabilityCard icon="clipboard" number="03" title="Prepare HIRADC context" description="Bring detection output into the existing HIRADC RAG for a draft that a competent person can review." />
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-50" id="how-it-works">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <SectionIntro eyebrow="How it works" title="A clear path from image to action" description="Keep the workflow understandable at every stage, with people in control of the final assessment." />
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                { n: '01', title: 'Capture', copy: 'Take or select a worksite image.' },
                { n: '02', title: 'Analyze', copy: 'Review detected objects and possible hazards.' },
                { n: '03', title: 'Assess', copy: 'Use HIRADC context to prepare a reviewable draft.' },
              ].map((step) => (
                <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.02]" key={step.n}>
                  <span className="text-xs font-bold tracking-wide text-sky-700">STEP {step.n}</span>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{step.copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20" id="technology">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionIntro eyebrow="Technology" title="Built around the VISTA stack" description="A progressive web app connects field users to the existing detection and hazard-reasoning services." />
            <div className="mb-1 inline-flex items-center gap-2 self-start rounded-full border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 md:self-auto">
              <span className="size-2 rounded-full bg-emerald-500" /> {statusLabel[apiStatus]}
            </div>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['React + TypeScript', 'Responsive web interface'],
              ['Vite + Tailwind CSS', 'Fast frontend development'],
              ['Python + FastAPI', 'Backend service layer'],
              ['Roboflow + HIRADC RAG', 'Detection and hazard reasoning'],
            ].map(([name, detail]) => (
              <div className="rounded-xl border border-slate-200 bg-white p-4" key={name}>
                <p className="text-sm font-semibold text-slate-800">{name}</p>
                <p className="mt-1 text-xs text-slate-500">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 pb-16 sm:px-8 sm:pb-20">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-3xl bg-slate-950 px-6 py-9 text-white sm:px-10 sm:py-11 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-300">Start with the site</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Make your next assessment easier to review.</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Open the VISTA workspace to explore the current development flow.</p>
            </div>
            <button className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 transition hover:bg-sky-50" onClick={onOpenWorkspace} type="button">Open workspace <Icon className="size-4" name="arrow-right" /></button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2"><BrandMark /><span className="font-semibold tracking-wider text-slate-700">VISTA PWD</span></div>
          <p>Visual Intelligence for Safety, Threats &amp; Assessments</p>
          <p>For decision support. Review all findings before use.</p>
        </div>
      </footer>
    </div>
  )
}

function BrandMark() {
  return <span className="grid size-9 place-items-center rounded-xl bg-sky-800 text-white"><Icon className="size-[18px]" name="shield" /></span>
}

function SectionIntro({ description, eyebrow, title }: { description: string; eyebrow: string; title: string }) {
  return (
    <div className="max-w-xl">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">{description}</p>
    </div>
  )
}

function CapabilityCard({ description, icon, number, title }: { description: string; icon: 'activity' | 'camera' | 'clipboard'; number: string; title: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/[0.02] transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="grid size-11 place-items-center rounded-xl bg-sky-50 text-sky-800"><Icon className="size-5" name={icon} /></span>
        <span className="text-xs font-bold text-slate-300">{number}</span>
      </div>
      <h3 className="mt-6 text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </article>
  )
}

function HeroIllustration() {
  return (
    <div aria-label="Illustration of the VISTA assessment workflow" className="relative mx-auto w-full max-w-[560px]" role="img">
      <div className="absolute -inset-5 rounded-[36px] bg-gradient-to-br from-sky-200/70 via-blue-100/40 to-emerald-100/80 blur-2xl" />
      <div className="relative rounded-[28px] border border-white/80 bg-white p-4 shadow-2xl shadow-sky-950/10 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">VISTA WORKFLOW</p><p className="mt-1 text-sm font-semibold text-slate-800">Site image to safety context</p></div>
          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-800">CONCEPT</span>
        </div>
        <div className="mt-5 grid grid-cols-[1.05fr_0.95fr] gap-3">
          <div className="relative flex min-h-48 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-slate-700 via-slate-600 to-slate-800 p-4 sm:min-h-56">
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(135deg, transparent 48%, rgba(255,255,255,.35) 49%, transparent 50%), linear-gradient(45deg, transparent 48%, rgba(255,255,255,.22) 49%, transparent 50%)', backgroundSize: '52px 52px' }} />
            <div className="relative flex items-center justify-between"><span className="rounded-lg bg-black/20 px-2 py-1 text-[10px] font-medium text-white">IMAGE INPUT</span><Icon className="size-4 text-white/80" name="camera" /></div>
            <div className="relative mx-auto flex size-20 items-center justify-center rounded-[28px] border border-white/30 bg-white/10 sm:size-24">
              <Icon className="size-10 text-white/90 sm:size-12" name="shield" />
              <span className="absolute -right-3 top-1 size-5 rounded-md border-2 border-sky-300 bg-sky-300/20" />
              <span className="absolute -bottom-2 -left-3 size-6 rounded-md border-2 border-amber-300 bg-amber-300/20" />
            </div>
            <p className="relative text-xs font-medium text-white/80">Worksite photo</p>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-sky-100 text-sky-800"><Icon className="size-4" name="activity" /></span><p className="text-xs font-semibold text-slate-800">Object detection</p></div>
              <div className="mt-4 space-y-2"><div className="h-2 w-full rounded-full bg-slate-200"><div className="h-2 w-3/4 rounded-full bg-sky-600" /></div><div className="h-2 w-4/5 rounded-full bg-slate-200"><div className="h-2 w-1/2 rounded-full bg-sky-400" /></div><p className="pt-1 text-[10px] text-slate-500">Roboflow model</p></div>
            </div>
            <div className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-violet-100 text-violet-800"><Icon className="size-4" name="sparkles" /></span><p className="text-xs font-semibold text-slate-800">Hazard reasoning</p></div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5"><div className="h-1.5 w-4/5 rounded-full bg-slate-200" /><div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100" /><p className="mt-2 text-[10px] text-slate-500">Existing HIRADC RAG</p></div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900"><Icon className="size-4 shrink-0" name="check" /><span>Human review remains part of the workflow</span></div>
      </div>
      <div className="absolute -right-3 -top-4 hidden items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-lg sm:flex"><span className="size-2 rounded-full bg-sky-500" /><span className="text-xs font-semibold text-slate-700">Field-ready PWA</span></div>
    </div>
  )
}
