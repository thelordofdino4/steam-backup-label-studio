import { useContext, useState, useSyncExternalStore } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../../app/applicationLifecycleRuntimeContext'
import { acceptTrayCopy, reviewTrayCopy } from '../../caseInsert/trayCopyChoice'
import type { BackCoverCopyAssessment } from '../../caseInsert/backCoverCopyFitReview'
import type { CaseInsertBrandingSourceCatalog } from '../../caseInsert/brandingSlotSources'
import type { ApplicationLifecycleCompositionRoot } from '../../lifecycle/applicationLifecycleCompositionRoot'

function FitEstimate({ assessment }: { assessment: BackCoverCopyAssessment }) {
  return <div className="hint">
    {assessment.status === 'estimated' && <span>{assessment.estimate.requiredLines} estimated lines / {assessment.estimate.maxLines} available</span>}
    {assessment.status === 'empty' && <span>No text in this box.</span>}
    {assessment.warnings.map(warning => <p key={warning}>{warning}</p>)}
  </div>
}

type Review = NonNullable<ReturnType<typeof reviewTrayCopy>>

function CopyChoices({ review, root }: { review: Review; root: ApplicationLifecycleCompositionRoot }) {
  const [choice, choose] = useState('')
  const [status, setStatus] = useState('')
  const option = review.choices.find(item => item.id === choice)
  return <>
    <p>{review.current.source === 'steam-selected' ? 'Current copy (selected from Steam)' : 'Current copy'}</p>
    {review.current.text && <p style={{ whiteSpace: 'pre-line' }}>{review.current.text}</p>}
    <FitEstimate assessment={review.assessment} />
    {review.advice && <p>{review.advice}</p>}
    {review.choices.length > 0 && <>
      <label>Steam copy
        <select value={choice} onChange={event => choose(event.target.value)}>
          <option value="">Choose an option...</option>
          {review.choices.map(item => <option key={item.id} value={item.id}>
            {item.label}{item.id === review.suggested ? ' (suggested fit)' : ''}
          </option>)}
        </select>
      </label>
      {option && <>
        <p style={{ whiteSpace: 'pre-line' }}>{option.text}</p>
        <FitEstimate assessment={option.assessment} />
        <button type="button" className="secondary-button" disabled={option.assessment.status !== 'estimated'}
          onClick={() => {
            const result = acceptTrayCopy(root, review, choice)
            setStatus(result === 'committed' || result === 'no-op' ? 'Selected copy applied.' : 'The document changed. Review the current copy again.')
          }}>
          {review.current.source === 'manual' && review.current.text.trim() ? 'Replace manual copy' : 'Use selected copy'}
        </button>
      </>}
    </>}
    <span role="status">{status}</span>
  </>
}

export function TrayCopyFitControls({ id, brandingSources }: { id: string; brandingSources: CaseInsertBrandingSourceCatalog }) {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  const [open, setOpen] = useState(false)
  if (!runtime) return null
  return <details data-copy-fit={id} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Review copy fit</summary>
    {open && <CurrentCopyReview id={id} brandingSources={brandingSources} root={runtime.root} />}
  </details>
}

function CurrentCopyReview({ id, brandingSources, root }: {
  id: string; brandingSources: CaseInsertBrandingSourceCatalog; root: ApplicationLifecycleCompositionRoot
}) {
  const read = () => root.getLifecycleState().activeSession
  const session = useSyncExternalStore(root.subscribe, read, read)
  const review = session?.kind === 'caseInsert' && reviewTrayCopy(session, id, brandingSources)
  return review ? <CopyChoices key={`${review.sessionId}-${review.expectedRevision}`} review={review} root={root} /> : null
}
