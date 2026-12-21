import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { GuidedFlow } from './useGuidedSteps'
export type { GuidedFlow } from './useGuidedSteps'
import { hasApplicationModal } from '../../editor/applicationModalState'
import { GuidedPanelContext, GuidedReviewTarget } from './guidedPresentation'

export function GuidedBoard({ flow, children, className, smokeId }: {
  flow: GuidedFlow
  children: [ReactNode, ReactNode]
  className: string
  smokeId?: string
}) {
  const [review, setReview] = useState<HTMLDivElement | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const finish = useRef<HTMLButtonElement>(null)
  const index = flow?.index
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
    heading.current?.focus({ preventScroll: true })
  }, [index])
  useLayoutEffect(() => {
    if (flow?.message && !flow.pending) finish.current?.focus()
  }, [flow?.message, flow?.pending])

  if (!flow) return <main className={className} data-smoke-id={smokeId}>{children}</main>
  const { step, steps, pending, busy, kind, go } = flow
  const last = steps.length - 1
  const isCase = kind === 'caseInsert'
  return (
    <main className="guided-board" aria-labelledby="guided-heading" inert={pending}
      onKeyDown={event => {
        if (event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing &&
          !pending && !hasApplicationModal() &&
          !(event.target instanceof Element && event.target.closest('.guided-proof'))) {
          event.preventDefault()
          flow.cancel()
        }
      }}>
      <header className="guided-header">
        <div>
          <p className="home-kicker">Guided Start · {isCase ? 'Jewel case' : 'Disc'} · {flow.index + 1} of {steps.length}</p>
          <h1 id="guided-heading" ref={heading} tabIndex={-1}>{step.title}</h1>
        </div>
        <select aria-label="Jump to step" value={flow.index} disabled={busy}
          onChange={event => go(Number(event.target.value))}>
          {steps.map((item, i) => <option key={item.title} value={i}>{i + 1}. {item.title}</option>)}
        </select>
      </header>
      <GuidedReviewTarget.Provider value={step.review ? review : null}>
        <div className="guided-body">
          <div className="guided-fields" ref={scroll} key={index}>
            <p className="guided-hint">{step.hint}</p>
            {step.review && <>
              <h2>{flow.game}</h2>
              {isCase && <div className="guided-sheets" role="group" aria-label="Review sheet">
                <button className="secondary-button" onClick={() => flow.changeSurface('front')}>Front</button>
                <button className="secondary-button" onClick={() => flow.changeSurface('back')}>Back &amp; spines</button>
              </div>}
              <p className="hint">{isCase && 'This saves the sheet shown above. Switch sheets to save the other PNG. '}
                To keep an editable copy, choose Open editor, then Project File → Save Project.</p>
              <div ref={setReview} />
            </>}
            <GuidedPanelContext.Provider value>{children[0]}</GuidedPanelContext.Provider>
          </div>
          <div className="guided-proof" inert={busy}>{children[1]}</div>
        </div>
      </GuidedReviewTarget.Provider>
      <footer className="guided-footer">
        <button className="secondary-button" onClick={flow.cancel}>Cancel</button>
        <span role="status">{busy ? 'Finish the current action to continue.' : (step.review && flow.message) || flow.feedback}</span>
        {flow.index > 0 && <button className="secondary-button" disabled={busy} onClick={() => go(flow.index - 1)}>Back</button>}
        {!step.review && flow.index < last - 1 &&
          <button className="secondary-button" disabled={busy} onClick={() => go(last)}>Review</button>}
        {step.review
          ? <div className="guided-review-actions">
              <button type="button" className="secondary-button" disabled={busy || flow.exportDisabled}
                onClick={() => void flow.exportPng()}>Save as PNG</button>
              <button className="secondary-button guided-next" ref={finish} disabled={busy} onClick={flow.submit}>Open editor</button>
            </div>
          : <button className="secondary-button guided-next" disabled={busy} onClick={() => go(flow.index + 1)}>{flow.index === last - 1 ? 'Review' : 'Next'}</button>}
      </footer>
    </main>
  )
}
