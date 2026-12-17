import { useLayoutEffect, useRef, useState } from 'react'
import type { DiscProfileActions } from '../../app/appDiscStyleProfile'
import type { NamedDiscProfile } from '../../presets/discUserPresetLibrary'
import { profileTemplate } from '../../presets/discStyleProfile'

export function DiscProfileApply({ entry, actions, dismiss }: {
  entry: NamedDiscProfile
  actions: DiscProfileActions
  dismiss(): void
}) {
  const [review, setReview] = useState<ReturnType<DiscProfileActions['prepare']> | null>(null)
  const [error, setError] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (review) summary.current?.focus()
    else if (error) button.current?.focus()
  }, [review, error])
  const stock = profileTemplate(entry.profile)?.selectedDiscTemplate
  function apply() {
    setError('')
    try {
      const plan = review ?? actions.prepare(entry)
      if (!review && plan.needsReview) {
        setReview(plan)
        return
      }
      plan.confirm()
      dismiss()
      document.getElementById('disc-layout-preset')?.focus()
    } catch (cause) {
      setReview(null)
      setError(cause instanceof Error ? cause.message : 'Check the Disc settings and try again.')
    }
  }

  return <>
    <div className="hint" id="disc-profile-summary" role="status" ref={summary} tabIndex={-1}>
      {review ? <>
        <strong>Review changes to this Disc</strong>
        <ul>{review.changes.map(change => <li key={change}>{change}</li>)}</ul>
        {review.moved.length > 0 && <p>Positions will move for {review.moved.join(', ')}.</p>}
        {review.notice}
      </> : <p>{stock?.name} ({stock?.outerDiameterMm} mm, {stock?.innerHoleDiameterMm} mm inner). {entry.profile.text.length} text styles. Uses this project’s images, words and mark selections.</p>}
    </div>
    {error && <p role="alert">{error}</p>}
    <button type="button" className="secondary-button" ref={button} aria-describedby="disc-profile-summary"
      onClick={apply}>{review ? 'Confirm changes' : 'Apply profile'}</button>
    {review && <button type="button" className="secondary-button" onClick={() => {
      setReview(null)
      button.current?.focus()
    }}>Cancel</button>}
  </>
}
