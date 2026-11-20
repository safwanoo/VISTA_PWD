import { useState, type AnimationEvent } from 'react'
import type { LivePPEItem, LivePPEStatus } from '../../features/compliance/liveChecklist'
import type { LiveDetection } from '../../features/compliance/liveDetections'

export type ComplianceReportPerson = {
  personId: string
  personNumber: number
  imageNumber: number | null
  additionalImageNumbers?: number[]
  status: 'compliant' | 'noncompliant' | 'pending'
  ppe: Record<LivePPEItem, LivePPEStatus>
}

export type ComplianceReportImage = {
  imageNumber: number
  personId?: string
  annotatedImageUrl: string
  detections: LiveDetection[]
}

type MobileComplianceReportPageProps = {
  mode: 'compliance' | 'hazard'
  people: ComplianceReportPerson[]
  images: ComplianceReportImage[]
  untrackedDetectedPeople: number
  onReturnToModules: () => void
  onStartNewAssessment: () => void
}

const ppeLabels: Record<LivePPEItem, string> = {
  hardhat: 'Helmet',
  vest: 'Vest',
  boots: 'Shoes',
  harness: 'Harness',
  afs: 'AFS',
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

function getPersonPPEStatus(ppe: ComplianceReportPerson['ppe']): ComplianceReportPerson['status'] {
  const requiredItems: LivePPEItem[] = ppe.afs === 'worn'
    ? []
    : ['hardhat', 'vest']
  const statuses = requiredItems.map((item) => ppe[item])
  if (statuses.includes('missing')) return 'noncompliant'
  if (statuses.every((status) => status === 'worn')) return 'compliant'
  return 'pending'
}

function getDisplayedPPE(person: ComplianceReportPerson): ComplianceReportPerson['ppe'] {
  const displayedPPE = { ...person.ppe, boots: 'not_assessed' as const }
  if (person.ppe.afs !== 'worn') return displayedPPE
  return { ...displayedPPE, hardhat: 'not_required', vest: 'not_required' }
}

function getPersonImageNumbers(person: ComplianceReportPerson) {
  return [...new Set([
    ...(person.imageNumber === null ? [] : [person.imageNumber]),
    ...(person.additionalImageNumbers ?? []),
  ])]
}

async function imageUrlToDataUrl(imageUrl: string) {
  if (imageUrl.startsWith('data:')) return imageUrl
  const blob = await fetch(imageUrl).then((response) => response.blob())
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read a report snapshot.'))
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Could not prepare a report snapshot.'))
    reader.readAsDataURL(blob)
  })
}

function isLivePPEStatus(value: string): value is LivePPEStatus {
  return value === 'worn'
    || value === 'missing'
    || value === 'unclear'
    || value === 'not_required'
    || value === 'not_assessed'
}

async function createReportPdf(
  mode: 'compliance' | 'hazard',
  images: ComplianceReportImage[],
  people: ComplianceReportPerson[],
  summary: { compliant: number; nonCompliant: number; pending: number; percentage: string },
) {
  const { jsPDF } = await import('jspdf')
  const document = new jsPDF({ format: 'a4', unit: 'mm' })
  const pageWidth = document.internal.pageSize.getWidth()
  const pageHeight = document.internal.pageSize.getHeight()
  const margin = 15
  const contentWidth = pageWidth - margin * 2
  let y = 20

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - margin) {
      document.addPage()
      y = margin
    }
  }
  const addLine = (text: string, options: { bold?: boolean; size?: number; color?: [number, number, number] } = {}) => {
    const size = options.size ?? 10
    document.setFont('helvetica', options.bold ? 'bold' : 'normal')
    document.setFontSize(size)
    if (options.color) document.setTextColor(...options.color)
    else document.setTextColor(35, 44, 52)
    const lines = document.splitTextToSize(text, contentWidth)
    ensureSpace(lines.length * size * 0.45 + 2)
    document.text(lines, margin, y)
    y += lines.length * size * 0.45 + 2
  }
  const personStatus = (person: ComplianceReportPerson) => personStatusLabel(getPersonPPEStatus(person.ppe))
  const ppeStatus = (status: LivePPEStatus) => statusLabels[status]

  addLine(mode === 'compliance' ? 'PPE Compliance Report' : 'Hazard Detection Report', { bold: true, size: 20 })
  addLine(`Generated ${new Date().toLocaleString()}`, { size: 9, color: [90, 100, 110] })
  y += 3

  if (mode === 'compliance') {
    addLine('Assessment summary', { bold: true, size: 13 })
    addLine(`Images analyzed: ${images.length}`)
    addLine('Safety shoes are not assessed until a shoe detector is available.')
    addLine(`People included: ${people.length}`)
    addLine(`Compliance: ${summary.percentage}`)
    addLine(`Compliant: ${summary.compliant}   Not compliant: ${summary.nonCompliant}   Needs review: ${summary.pending}`)
    y += 3

    addLine('People and PPE findings', { bold: true, size: 13 })
    for (const person of people) {
      const displayedPPE = getDisplayedPPE(person)
      const items: LivePPEItem[] = ['hardhat', 'vest', 'boots', 'afs', 'harness']
      const visibleItems = items.filter((item) => (
        (item !== 'afs' && item !== 'harness')
        || (displayedPPE[item] !== 'not_assessed' && displayedPPE[item] !== 'not_required')
      ))
      ensureSpace(18 + visibleItems.length * 6)
      addLine(
        `Person ${person.personNumber}${getPersonImageNumbers(person).length === 0 ? '' : ` — Image${getPersonImageNumbers(person).length === 1 ? '' : 's'} ${getPersonImageNumbers(person).join(', ')}`} — ${personStatus(person)}`,
        { bold: true, size: 11 },
      )
      for (const item of visibleItems) {
        addLine(`${ppeLabels[item]}: ${ppeStatus(displayedPPE[item])}`)
      }
      y += 2
    }
  } else {
    addLine(`Images analyzed: ${images.length}`)
    addLine(`Detections: ${images.reduce((count, image) => count + image.detections.length, 0)}`)
  }

  for (const image of images) {
    document.addPage()
    y = margin
    addLine(`Image ${image.imageNumber}`, { bold: true, size: 14 })
    try {
      const imageDataUrl = await imageUrlToDataUrl(image.annotatedImageUrl)
      const properties = document.getImageProperties(imageDataUrl)
      const scale = Math.min(contentWidth / properties.width, 145 / properties.height)
      const width = properties.width * scale
      const height = properties.height * scale
      ensureSpace(height + 8)
      document.addImage(imageDataUrl, properties.fileType, margin, y, width, height)
      y += height + 8
    } catch (error) {
      console.error(`Could not add image ${image.imageNumber} to the report PDF:`, error)
      addLine('Image evidence could not be embedded in the PDF.', { color: [150, 40, 35] })
    }

    if (mode === 'hazard') {
      for (const [index, detection] of image.detections.entries()) {
        addLine(`${detection.className} ${index + 1}${detection.confidence === null ? '' : ` — ${Math.round(detection.confidence * 100)}% confidence`}`)
      }
    } else {
      for (const person of people.filter((entry) => getPersonImageNumbers(entry).includes(image.imageNumber))) {
        const displayedPPE = getDisplayedPPE(person)
        const items: LivePPEItem[] = ['hardhat', 'vest', 'boots', 'afs', 'harness']
        const visibleItems = items.filter((item) => (
          (item !== 'afs' && item !== 'harness')
          || (displayedPPE[item] !== 'not_assessed' && displayedPPE[item] !== 'not_required')
        ))
        ensureSpace(16 + visibleItems.length * 5)
        addLine(`Person ${person.personNumber} — ${personStatus(person)}`, { bold: true, size: 11 })
        for (const item of visibleItems) addLine(`${ppeLabels[item]}: ${ppeStatus(displayedPPE[item])}`)
        y += 2
      }
    }
  }

  return document
}

export function MobileComplianceReportPage({
  mode,
  people,
  images,
  untrackedDetectedPeople,
  onReturnToModules,
  onStartNewAssessment,
}: MobileComplianceReportPageProps) {
  const [removedPersonIds, setRemovedPersonIds] = useState<string[]>([])
  const [reviewedPeople, setReviewedPeople] = useState(people)
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null)
  const [exitAction, setExitAction] = useState<'modules' | 'restart' | null>(null)
  const [reportActionMessage, setReportActionMessage] = useState('')
  const [reportActionError, setReportActionError] = useState('')
  const [isPreparingReport, setIsPreparingReport] = useState(false)
  const removedIds = new Set(removedPersonIds)
  const includedPeople = reviewedPeople.filter((person) => !removedIds.has(person.personId))
  const compliantPeople = includedPeople.filter((person) => getPersonPPEStatus(person.ppe) === 'compliant').length
  const nonCompliantPeople = includedPeople.filter((person) => getPersonPPEStatus(person.ppe) === 'noncompliant').length
  const pendingPeople = includedPeople.filter((person) => getPersonPPEStatus(person.ppe) === 'pending').length
  const hasPendingPeople = pendingPeople > 0
  const isHazardReport = mode === 'hazard'
  const isImageReport = images.length > 0
  const detectionCount = images.reduce((total, image) => total + image.detections.length, 0)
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

  function updatePPE(personId: string, item: LivePPEItem, status: LivePPEStatus) {
    setReviewedPeople((current) => current.map((person) => (
      person.personId === personId
        ? { ...person, ppe: { ...person.ppe, [item]: status } }
        : person
    )))
  }

  function mergePersonRecords(sourceId: string, targetId: string) {
    const source = reviewedPeople.find((person) => person.personId === sourceId)
    const target = reviewedPeople.find((person) => person.personId === targetId)
    if (!source || !target || sourceId === targetId) return

    const mergedPPE = {} as ComplianceReportPerson['ppe']
    for (const item of Object.keys(ppeLabels) as LivePPEItem[]) {
      const sourceStatus = source.ppe[item]
      const targetStatus = target.ppe[item]
      if (sourceStatus === targetStatus) mergedPPE[item] = sourceStatus
      else if (sourceStatus === 'not_assessed' || sourceStatus === 'unclear') mergedPPE[item] = targetStatus
      else if (targetStatus === 'not_assessed' || targetStatus === 'unclear') mergedPPE[item] = sourceStatus
      else mergedPPE[item] = 'unclear'
    }

    const imageNumbers = [...new Set([
      ...getPersonImageNumbers(target),
      ...getPersonImageNumbers(source),
    ])]
    const [imageNumber = null, ...additionalImageNumbers] = imageNumbers
    const mergedTarget: ComplianceReportPerson = {
      ...target,
      imageNumber,
      additionalImageNumbers,
      ppe: mergedPPE,
      status: getPersonPPEStatus(mergedPPE),
    }
    setReviewedPeople((current) => current
      .filter((person) => person.personId !== sourceId)
      .map((person) => person.personId === targetId ? mergedTarget : person))
    setRemovedPersonIds((current) => current.filter((id) => id !== sourceId && id !== targetId))
    setMergeSourceId(null)
  }

  function renderMergeAction(person: ComplianceReportPerson, removed: boolean) {
    if (removed) return null
    if (mergeSourceId === person.personId) {
      return <button className="mobile-compliance-report-link" onClick={() => setMergeSourceId(null)} type="button">Cancel duplicate selection</button>
    }
    if (mergeSourceId) {
      const source = reviewedPeople.find((entry) => entry.personId === mergeSourceId)
      return (
        <button className="mobile-compliance-report-merge" onClick={() => mergePersonRecords(mergeSourceId, person.personId)} type="button">
          Keep Person {person.personNumber}; merge Person {source?.personNumber ?? '?'} here
        </button>
      )
    }
    return <button className="mobile-compliance-report-link" onClick={() => setMergeSourceId(person.personId)} type="button">Mark as possible duplicate</button>
  }

  function addOptionalPPE(personId: string, item: 'afs' | 'harness') {
    updatePPE(personId, item, 'unclear')
  }

  function removeOptionalPPE(personId: string, item: 'afs' | 'harness') {
    updatePPE(personId, item, 'not_assessed')
  }

  function getPdfFilename() {
    const date = new Date().toISOString().slice(0, 10)
    return `vista-${mode === 'compliance' ? 'ppe' : 'hazard'}-report-${date}.pdf`
  }

  async function buildPdf() {
    return createReportPdf(mode, images, includedPeople, {
      compliant: compliantPeople,
      nonCompliant: nonCompliantPeople,
      pending: pendingPeople,
      percentage,
    })
  }

  async function saveReport() {
    setIsPreparingReport(true)
    setReportActionError('')
    setReportActionMessage('')
    try {
      const pdf = await buildPdf()
      pdf.save(getPdfFilename())
      setReportActionMessage('Report PDF saved.')
    } catch (error) {
      console.error('Could not save the assessment report:', error)
      setReportActionError('Could not save the report. Please try again.')
    } finally {
      setIsPreparingReport(false)
    }
  }

  async function shareReport() {
    setIsPreparingReport(true)
    setReportActionError('')
    setReportActionMessage('')
    try {
      const file = new File([(await buildPdf()).output('blob')], getPdfFilename(), { type: 'application/pdf' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: mode === 'compliance' ? 'PPE Compliance Report' : 'Hazard Detection Report',
          text: 'Reviewed assessment report from VISTA.',
        })
        setReportActionMessage('Report shared.')
      } else {
        const url = URL.createObjectURL(file)
        const download = document.createElement('a')
        download.href = url
        download.download = file.name
        download.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        setReportActionMessage('Sharing is unavailable here. The PDF was downloaded instead.')
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setReportActionMessage('Sharing cancelled.')
      } else {
        console.error('Could not share the assessment report:', error)
        setReportActionError('Could not share the report. Use Save PDF to download it instead.')
      }
    } finally {
      setIsPreparingReport(false)
    }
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
          <h1 id="compliance-report-title">{isHazardReport ? 'Hazard detection report' : 'PPE compliance report'}</h1>
        </div>
        <button className="mobile-compliance-report-link" onClick={() => setExitAction('modules')} type="button">
          Modules
        </button>
      </header>

      <p className="mobile-compliance-report-intro">
        {images.length > 0
          ? 'Review each person’s PPE results, merge duplicate IDs, and correct uncertain findings.'
          : 'Review the people observed in this session. Person labels are temporary and do not identify workers.'}
        {!isHazardReport && ' Safety shoes remain not assessed until a detector is trained.'}
      </p>

      <section aria-label="Report summary" className="mobile-compliance-report-summary">
        {isHazardReport ? (
          <>
            <div><span>Images analyzed</span><strong>{images.length}</strong></div>
            <div><span>Detections</span><strong>{detectionCount}</strong></div>
          </>
        ) : isImageReport ? (
          <>
            <div><span>Images analyzed</span><strong>{images.length}</strong></div>
            <div><span>People included</span><strong>{includedPeople.length}</strong></div>
            <div><span>Compliance</span><strong>{percentage}</strong></div>
            <div><span>Compliant</span><strong>{compliantPeople}</strong></div>
            <div><span>Not compliant</span><strong>{nonCompliantPeople}</strong></div>
            <div><span>Needs review</span><strong>{pendingPeople}</strong></div>
          </>
        ) : (
          <>
            <div><span>Compliance</span><strong>{percentage}</strong></div>
            <div><span>Compliant</span><strong>{compliantPeople}</strong></div>
            <div><span>Not compliant</span><strong>{nonCompliantPeople}</strong></div>
            <div><span>Needs review</span><strong>{pendingPeople}</strong></div>
          </>
        )}
      </section>

      {mergeSourceId && (
        <p className="mobile-compliance-report-merge-prompt" role="status">
          Person {reviewedPeople.find((person) => person.personId === mergeSourceId)?.personNumber} is selected as a duplicate. Choose the person record to keep.
        </p>
      )}

      {images.length > 0 ? (
        <section aria-label="Analyzed image evidence" className="mobile-compliance-report-images">
          {images.map((image) => (
            <article className="mobile-compliance-report-image" key={image.imageNumber}>
              <h2>Image {image.imageNumber}</h2>
              <img
                alt={`Image ${image.imageNumber} with person detection boxes`}
                src={image.annotatedImageUrl}
              />
              {image.detections.length === 0 ? (
                <p className="mobile-compliance-report-empty">No detections were returned for this image.</p>
              ) : mode === 'compliance' ? (
                <>
                  <h3 className="mobile-compliance-report-image-people-heading">People detected</h3>
                  <p className="mobile-compliance-report-review-hint">
                    Confirm or correct each PPE status. Changes update the summary above.
                  </p>
                  <div className="mobile-compliance-report-people">
                    {reviewedPeople.filter((person) => getPersonImageNumbers(person).includes(image.imageNumber)).map((person) => {
                    const removed = removedIds.has(person.personId)
                    const status = getPersonPPEStatus(person.ppe)
                    const displayedPPE = getDisplayedPPE(person)
                    const requiredItems: LivePPEItem[] = ['hardhat', 'vest', 'boots']
                    const optionalItems: Array<'afs' | 'harness'> = ['afs', 'harness']
                    const visibleItems = [
                      ...requiredItems,
                      ...optionalItems.filter((item) => (
                        displayedPPE[item] !== 'not_assessed'
                        && displayedPPE[item] !== 'not_required'
                      )),
                    ]
                    return (
                      <article
                        className={`mobile-compliance-report-person ${removed ? 'mobile-compliance-report-person--removed' : ''}`}
                        key={person.personId}
                      >
                        <header className="mobile-compliance-report-person-header">
                          <div>
                            <h2>Person {person.personNumber}</h2>
                            <span className={`mobile-compliance-report-status mobile-compliance-report-status--${status}`}>
                              {personStatusLabel(status)}
                            </span>
                          </div>
                          {removed ? (
                            <button className="mobile-compliance-report-link" onClick={() => restorePerson(person.personId)} type="button">
                              Restore
                            </button>
                          ) : (
                            <button className="mobile-compliance-report-remove" onClick={() => removePerson(person.personId)} type="button">
                              Remove detection
                            </button>
                          )}
                        </header>
                        {renderMergeAction(person, removed)}
                        {!removed && (
                          <>
                            <dl className="mobile-compliance-report-ppe">
                              {visibleItems.map((item) => (
                                <div className="mobile-compliance-report-ppe-row" key={item}>
                                  <dt>{ppeLabels[item]}</dt>
                                  <dd>
                                    <select
                                      aria-label={`Person ${person.personNumber} ${ppeLabels[item]} status`}
                                      className={`mobile-compliance-report-ppe-select mobile-compliance-report-ppe-status--${displayedPPE[item]}`}
                                      disabled={item === 'boots'}
                                      onChange={(event) => {
                                        const status = event.currentTarget.value
                                        if (isLivePPEStatus(status)) updatePPE(person.personId, item, status)
                                      }}
                                      value={displayedPPE[item]}
                                    >
                                      <option value="worn">Worn</option>
                                      <option value="missing">Missing</option>
                                      <option value="unclear">Needs review</option>
                                      <option value="not_required">Not required</option>
                                      <option value="not_assessed">Not assessed</option>
                                    </select>
                                    {(item === 'afs' || item === 'harness') && (
                                      <button
                                        aria-label={`Remove ${ppeLabels[item]} from Person ${person.personNumber}`}
                                        className="mobile-compliance-report-optional-remove"
                                        onClick={() => removeOptionalPPE(person.personId, item)}
                                        type="button"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                            <div className="mobile-compliance-report-optional-actions">
                              {optionalItems.filter((item) => !visibleItems.includes(item)).map((item) => (
                                <button
                                  className="mobile-compliance-report-link"
                                  key={item}
                                  onClick={() => addOptionalPPE(person.personId, item)}
                                  type="button"
                                >
                                  + Add {ppeLabels[item]}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                        {removed && <p className="mobile-compliance-report-removed-note">Excluded from this report.</p>}
                      </article>
                    )
                    })}
                  </div>
                </>
              ) : (
                <ul className="mobile-compliance-report-detections">
                  {image.detections.map((detection, index) => {
                    const isPerson = detection.className.trim().toLowerCase() === 'person'
                      || detection.className.trim().toLowerCase() === 'person_ppe'
                    const label = `${detection.className} ${index + 1}`
                    return (
                      <li key={`${image.imageNumber}-${detection.detectionId ?? index}`}>
                        <strong>{label}</strong>
                        {!isPerson && detection.confidence !== null ? (
                          <span>{Math.round(detection.confidence * 100)}% confidence</span>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}
            </article>
          ))}
        </section>
      ) : people.length === 0 ? (
        <p className="mobile-compliance-report-empty">
          No trackable person records were collected in this session, so there are no individual results to review.
        </p>
      ) : null}

      {images.length > 0 && reviewedPeople.some((person) => getPersonImageNumbers(person).length === 0) && (
        <section aria-label="People awaiting stable snapshot" className="mobile-compliance-report-people">
          <h2>Pending snapshot</h2>
          <p className="mobile-compliance-report-review-hint">These Roboflow IDs did not have a stable PPE state long enough for automatic capture. Review their current checklist manually.</p>
          {reviewedPeople.filter((person) => getPersonImageNumbers(person).length === 0).map((person) => {
            const removed = removedIds.has(person.personId)
            return (
              <article className={`mobile-compliance-report-person ${removed ? 'mobile-compliance-report-person--removed' : ''}`} key={person.personId}>
                <header className="mobile-compliance-report-person-header">
                  <div>
                    <h2>Person {person.personNumber} · {person.personId}</h2>
                    <span className={`mobile-compliance-report-status mobile-compliance-report-status--${person.status}`}>{personStatusLabel(person.status)}</span>
                  </div>
                  {removed ? (
                    <button className="mobile-compliance-report-link" onClick={() => restorePerson(person.personId)} type="button">Restore</button>
                  ) : (
                    <button className="mobile-compliance-report-remove" onClick={() => removePerson(person.personId)} type="button">Remove duplicate</button>
                  )}
                </header>
                {renderMergeAction(person, removed)}
                <p className="mobile-compliance-report-review-hint">No stable image was captured for this ID.</p>
              </article>
            )
          })}
        </section>
      )}

      {images.length === 0 && people.length > 0 && (
        <div aria-label="People in this assessment" className="mobile-compliance-report-people">
          {reviewedPeople.map((person, index) => {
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
                {renderMergeAction(person, removed)}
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
      {hasPendingPeople && !isImageReport && (
        <p className="mobile-compliance-report-note">
          The compliance percentage stays pending until every included person has a resolved PPE status.
        </p>
      )}
      {!isHazardReport && (
        <p className="mobile-compliance-report-note">
          Helmet and vest are assessed. Safety shoes are not assessed until a shoe detector is available. A worn arc-flash suit exempts the helmet and vest; harness is recorded but does not affect compliance.
        </p>
      )}
      <p className="mobile-compliance-report-unsaved">
        This review is only kept for this session. Save or share the PDF before leaving to keep a copy.
      </p>

      <footer className="mobile-compliance-report-actions">
        <div className="mobile-compliance-report-export-actions">
          <button className="button-primary" disabled={isPreparingReport} onClick={() => void saveReport()} type="button">
            Save PDF
          </button>
          <button className="button-secondary" disabled={isPreparingReport} onClick={() => void shareReport()} type="button">
            {isPreparingReport ? 'Preparing report…' : 'Share report'}
          </button>
        </div>
        {reportActionMessage && <p className="mobile-compliance-report-action-message" role="status">{reportActionMessage}</p>}
        {reportActionError && <p className="mobile-compliance-report-action-error" role="alert">{reportActionError}</p>}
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
