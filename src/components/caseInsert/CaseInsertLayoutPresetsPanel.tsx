import { useLayoutEffect, useRef, useState } from 'react'
import type { CasePresetControls } from '../../app/appCaseInsertPresetWorkflow.ts'
import { EditorPanel } from '../editor/EditorPanel.tsx'
import { useRegisteredWorkflowNavigationControl } from '../editor/applicationWorkflowNavigation.ts'

export function CaseInsertLayoutPresetsPanel({ controller }: Readonly<{ controller: CasePresetControls }>) {
  const { detailsRef, controlRef } = useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
    workflowId: 'workflow.case-layout-presets', ownerId: 'owner.case-layout-presets', controlId: 'control.case-layout-presets.selector',
  })
  const [selection, setSelection] = useState('')
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null)
  const [pending, setPending] = useState(false)
  const selector = useRef<HTMLSelectElement>(null)
  const error = useRef<HTMLParagraphElement>(null)
  const restoreFocus = useRef(false)
  const inFlight = useRef(false)
  useLayoutEffect(() => {
    if (pending || !restoreFocus.current) return
    restoreFocus.current = false
    const target = notice?.error ? error.current : selector.current
    target?.focus()
  }, [pending, notice])
  const selected = controller.options.find(option => JSON.stringify([option.id, option.revision]) === selection)
  async function apply() {
    if (!selected || inFlight.current) return
    inFlight.current = true
    setPending(true)
    setNotice(null)
    try {
      const result = await controller.apply({ id: selected.id, revision: selected.revision })
      if (result.status === 'blocked') setNotice({ error: true, text: result.message })
      else if (result.status === 'no-op') setNotice({ error: false, text: 'The layout already matches this preset.' })
    } finally {
      restoreFocus.current = true
      inFlight.current = false
      setPending(false)
    }
  }
  return (
    <EditorPanel detailsRef={detailsRef} title="Case Layout Presets">
      {controller.savedPreset && (
        <p className="hint">
          Saved preset record: {controller.options.find(option => option.id === controller.savedPreset?.id)?.name ?? controller.savedPreset.id}
          {' '}(revision {controller.savedPreset.revision}).
          {(controller.recovery === 'unavailable' || controller.recovery === 'incompatible') &&
            ` This revision is ${controller.recovery}. You can continue editing the saved layout.`}
        </p>
      )}
      <label className="field-label" htmlFor="case-layout-preset-selector">Preset</label>
      <select id="case-layout-preset-selector" ref={node => { selector.current = node; controlRef(node) }} value={selection} disabled={pending}
        onChange={event => { setSelection(event.target.value); setNotice(null) }}>
        <option value="">Choose a preset</option>
        {controller.options.map(option => {
          const value = JSON.stringify([option.id, option.revision])
          return <option key={value} value={value}>{option.name} (revision {option.revision})</option>
        })}
      </select>
      <button className="secondary-button" type="button" disabled={!selected || !controller.available || pending}
        onClick={() => { void apply() }}>Apply</button>
      {notice && <p className={notice.error ? 'case-layout-preset-error' : 'case-layout-preset-result'}
        ref={error} tabIndex={-1} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {!pending && !controller.available && controller.reason && <p role="status">{controller.reason}</p>}
    </EditorPanel>
  )
}
