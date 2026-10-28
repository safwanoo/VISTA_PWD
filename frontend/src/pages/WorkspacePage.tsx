import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import type { WorkspaceViewKey } from '../types/navigation'

const pageDetails: Record<WorkspaceViewKey, { title: string; description: string; icon: 'clipboard' | 'file' | 'grid' | 'settings'; message: string }> = {
  dashboard: {
    title: 'Dashboard',
    description: 'Review assessment activity and open reports from the desktop workspace.',
    icon: 'grid',
    message: 'Assessments started in the VISTA mobile app will appear here.',
  },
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

export function WorkspacePage({ view }: { view: WorkspaceViewKey }) {
  const page = pageDetails[view]

  return (
    <div className="workspace-page">
      <PageHeader
        action={view === 'dashboard' ? <a className="button-primary h-11 px-4" href="/app/">Open mobile app</a> : undefined}
        description={page.description}
        title={page.title}
      />
      {view === 'dashboard' ? (
        <section aria-labelledby="empty-state-title" className="empty-state-panel">
          <div className="empty-state-content">
            <span className="empty-state-mark"><Icon className="size-6" name={page.icon} /></span>
            <h2 id="empty-state-title">No assessments yet</h2>
            <p>{page.message}</p>
            <a className="button-secondary mt-6 h-11 px-4" href="/app/">Start a mobile assessment</a>
          </div>
        </section>
      ) : (
        <section aria-labelledby="empty-state-title" className="empty-state-panel">
          <div className="empty-state-content">
            <span className="empty-state-mark"><Icon className="size-6" name={page.icon} /></span>
            <h2 id="empty-state-title">{page.title} workspace</h2>
            <p>{page.message}</p>
            <p className="empty-state-note"><Icon className="size-3.5 text-accent" name="sparkles" />Development view, ready to build.</p>
          </div>
        </section>
      )}
    </div>
  )
}
