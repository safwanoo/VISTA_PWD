import { useState, type AnimationEvent } from 'react'
import type { LivePPEItem, LivePPEStatus } from '../../features/compliance/liveChecklist'

export type ComplianceReportPerson = {
  personId: string
  status: 'compliant' | 'noncompliant' | 'pending'
  ppe: Record<LivePPEItem, LivePPEStatus>
}

type MobileComplianceReportPageProps = {
  people: ComplianceReportPerson[]
  untrackedDetectedPeople: number
  onReturnToModules: () => void
  onStartNewAssessment: () => void
}

const ppeLabels: Record<LivePPEItem, string> = {
  hardhat: 'Hardhat',
  vest: 'Safety vest',
  boots: 'Safety boots',
  harness: 'Harness',
  afs: 'Arc-flash suit',
}

const statusLabels: Record<LivePPEStatus, string> = {
  worn: 'Worn',
  missing: 'Missing',
  unclear: 'Needs review',
  not_required: 'Not required',
  not_assessed: 'Not assessed',
}

function personStatusLabel(status: ComplianceReportPerson['status']) {
  if (status === 'compliant') return 'Compliant'
  if (status === 'noncompliant') return 'Not compliant'
  return 'Needs review'
}

export function MobileComplianceReportPage({
  people,
  untrackedDetectedPeople,
  onReturnToModules,
  onStartNewAssessment,
}: MobileComplianceReportPageProps) {
  const [removedPersonIds, setRemovedPersonIds] = useState<string[]>([])
  const [exitAction, setExitAction] = useState<'modules' | 'restart' | null>(null)
  const removedIds = new Set(removedPersonIds)
  const includedPeople = people.filter((person) => !removedIds.has(person.personId))
  const compliantPeople = includedPeople.filter((person) => person.status === 'compliant').length
  const nonCompliantPeople = includedPeople.filter((person) => person.status === 'noncompliant').length
  const pendingPeople = includedPeople.filter((person) => person.status === 'pending').length
  const hasPendingPeople = pendingPeople > 0
  const percentage = includedPeople.length === 0
    ? '—'
    : hasPendingPeople
      ? 'Pending review'
      : `${(compliantPeople / includedPeople.length * 100).toFixed(1)}%`

  function removePerson(personId: string) {
    setRemovedPersonIds((current) => current.includes(personId) ? current : [...current, personId])
  }

  function restorePerson(personId: string) {
    setRemovedPersonIds((current) => current.filter((id) => id !== personId))
  }

  function finishExit(event: AnimationEvent<HTMLElement>) {
    if (event.currentTarget !== event.target || !exitAction) return
    if (exitAction === 'modules') onReturnToModules()
    else onStartNewAssessment()
  }

  return (
    <section
      aria-labelledby="compliance-report-title"
      className={`mobile-compliance-report ${exitAction ? 'mobile-compliance-report--exiting' : 'mobile-compliance-report--entering'}`}
      onAnimationEnd={finishExit}
    >
      <header className="mobile-compliance-report-header">
        <div>
          <p className="mobile-compliance-report-eyebrow">Assessment review</p>
          <h1 id="compliance-report-title">PPE compliance report</h1>
        </div>
        <button className="mobile-compliance-report-link" onClick={() => setExitAction('modules')} type="button">
          Modules
        </button>
      </header>

      <p className="mobile-compliance-report-intro">
        Review the people observed in this session. Person labels are temporary and do not identify workers.
      </p>

      <section aria-label="Report summary" className="mobile-compliance-report-summary">
        <div>
          <span>Compliance</span>
          <strong>{percentage}</strong>
        </div>
        <div>
          <span>Compliant</span>
          <strong>{compliantPeople}</strong>
        </div>
        <div>
          <span>Not compliant</span>
          <strong>{nonCompliantPeople}</strong>
        </div>
        <div>
          <span>Needs review</span>
          <strong>{pendingPeople}</strong>
        </div>
      </section>

      {people.length === 0 ? (
        <p className="mobile-compliance-report-empty">
          No trackable person records were collected in this session, so there are no individual results to review.
        </p>
      ) : (
        <div aria-label="People in this assessment" className="mobile-compliance-report-people">
          {people.map((person, index) => {
            const removed = removedIds.has(person.personId)
            return (
              <article
                className={`mobile-compliance-report-person ${removed ? 'mobile-compliance-report-person--removed' : ''}`}
                key={person.personId}
              >
                <header className="mobile-compliance-report-person-header">
                  <div>
                    <h2>Person {index + 1}</h2>
                    <span className={`mobile-compliance-report-status mobile-compliance-report-status--${person.status}`}>
                      {personStatusLabel(person.status)}
                    </span>
                  </div>
                  {removed ? (
                    <button className="mobile-compliance-report-link" onClick={() => restorePerson(person.personId)} type="button">
                      Restore
                    </button>
                  ) : (
                    <button className="mobile-compliance-report-remove" onClick={() => removePerson(person.personId)} type="button">
                      Remove duplicate
                    </button>
                  )}
                </header>
                <dl className="mobile-compliance-report-ppe">
                  {(Object.keys(ppeLabels) as LivePPEItem[]).map((item) => (
                    <div className="mobile-compliance-report-ppe-row" key={item}>
                      <dt>{ppeLabels[item]}</dt>
                      <dd className={`mobile-compliance-report-ppe-status mobile-compliance-report-ppe-status--${person.ppe[item]}`}>
                        {statusLabels[person.ppe[item]]}
                      </dd>
                    </div>
                  ))}
                </dl>
                {removed && <p className="mobile-compliance-report-removed-note">Excluded from this review. Restore to include it again.</p>}
              </article>
            )
          })}
        </div>
      )}

      {untrackedDetectedPeople > 0 && (
        <p className="mobile-compliance-report-note">
          {untrackedDetectedPeople} person {untrackedDetectedPeople === 1 ? 'detection was' : 'detections were'} not matched to a tracked PPE record at the end of the session and {untrackedDetectedPeople === 1 ? 'is' : 'are'} excluded from the totals.
        </p>
      )}
      {hasPendingPeople && (
        <p className="mobile-compliance-report-note">
          The compliance percentage stays pending until every included person has a resolved PPE status.
        </p>
      )}
      <p className="mobile-compliance-report-note">
        Required PPE: hardhat, safety vest, and safety boots. A worn arc-flash suit exempts the hardhat and vest; boots remain required. Harness is recorded but does not affect compliance.
      </p>
      <p className="mobile-compliance-report-unsaved">
        This session review is not saved and will be lost when you leave this page.
      </p>

      <footer className="mobile-compliance-report-actions">
        <button className="button-primary" onClick={() => setExitAction('restart')} type="button">
          Start new assessment
        </button>
        <button className="mobile-compliance-report-link" onClick={() => setExitAction('modules')} type="button">
          Return to modules
        </button>
      </footer>
    </section>
  )
}
