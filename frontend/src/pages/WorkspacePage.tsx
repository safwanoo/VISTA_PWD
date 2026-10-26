import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import type { ViewKey } from '../types/navigation'

const pageDetails: Record<Exclude<ViewKey, 'landing'>, { title: string; description: string; icon: 'clipboard' | 'file' | 'settings'; message: string }> = {
  assessments: {
    title: 'Assessments',
    description: 'Capture site conditions, review detected hazards, and prepare a HIRADC draft.',
    icon: 'clipboard',
    message: 'Your assessment workspace is ready for its first workflow.',
  },
  reports: {
    title: 'Reports',
    description: 'Review completed assessments and their approved safety outputs.',
    icon: 'file',
    message: 'Reports will appear here once assessments are completed.',
  },
  settings: {
    title: 'Settings',
    description: 'Workspace preferences and service connection details.',
    icon: 'settings',
    message: 'Workspace settings will be added as the app develops.',
  },
}

export function WorkspacePage({ view }: { view: Exclude<ViewKey, 'landing'> }) {
  const page = pageDetails[view]

  return (
    <div className="space-y-8">
      <PageHeader description={page.description} title={page.title} />
      <section className="grid min-h-[360px] place-items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <div className="max-w-md">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-sky-700"><Icon className="size-6" name={page.icon} /></span>
          <h2 className="mt-5 text-lg font-semibold text-slate-900">{page.title} workspace</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{page.message}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500"><Icon className="size-3.5" name="sparkles" /> Boilerplate view · ready to build</p>
        </div>
      </section>
    </div>
  )
}
