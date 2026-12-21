import { useLayoutPreview } from '../editor/useLayoutPreview'
import { useContext } from 'react'
import { GuidedPanelContext } from '../home/guidedPresentation.ts'
import { SaveLayoutPresetButton } from '../editor/SaveLayoutPresetButton.tsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CasePresetControls } from '../../app/appCaseInsertPresetWorkflow.ts'
import { EditorPanel } from '../editor/EditorPanel.tsx'
import { useRegisteredWorkflowNavigationControl } from '../editor/applicationWorkflowNavigation.ts'

import { listNamedCaseLayouts, saveCaseLayout } from '../../presets/caseUserPresetLibrary.ts'
import type { NamedCaseLayout } from '../../presets/caseUserLayout.ts'
import type { usePresetHistory } from '../../hooks/usePresetHistory.ts'

export function CaseInsertLayoutPresetsPanel({ controller, history, onPreview }: Readonly<{
  history: ReturnType<typeof usePresetHistory>
  controller: CasePresetControls
  onPreview?: (value: ReturnType<CasePresetControls['preview']>) => void
}>) {
  const { detailsRef, controlRef } = useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
    workflowId: 'workflow.case-layout-presets', ownerId: 'owner.case-layout-presets', controlId: 'control.case-layout-presets.selector',
  })
  const guided = useContext(GuidedPanelContext)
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
  const [library, setLibrary] = useState<NamedCaseLayout[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    listNamedCaseLayouts().then(items => {
      if (active) setLibrary(current => [...new Map([...items, ...current].map(p => [p.id, p])).values()])
    }).catch(() => { if (active) setNotice({ error: true, text: 'Saved layouts could not be loaded on this device.' }) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  async function saveLayout(name: string) {
    const preset = await saveCaseLayout(name, controller.capture())
    setLibrary(current => [...current, preset].sort((a, b) => a.name.localeCompare(b.name)))
    setSelection(preset.id)
    setNotice({ error: false, text: 'Saved ' + preset.name + ' on this device.' })
  }
  const named = library.find(item => item.id === selection)
  const selected = named ? { id: named.id, revision: named.version } : controller.options.find(option => JSON.stringify([option.id, option.revision]) === selection)
  const peek = useLayoutPreview(id => {
    const user = library.find(item => item.id === id)
    const entry = user ? { id, revision: user.version } : controller.options.find(row => JSON.stringify([row.id, row.revision]) === id)
    onPreview?.(entry && controller.preview(entry, user))
  }, controller.head?.id + ':' + controller.head?.revision)
  async function apply() {
    peek.clear()
    if (!selected || inFlight.current) return
    inFlight.current = true
    setPending(true)
    setNotice(null)
    try {
      const result = await controller.apply({ id: selected.id, revision: selected.revision }, named)
      const after = controller.readHead()
      if (result.status === 'applied' && after && controller.head &&
          after.id === controller.head.id && after.revision === controller.head.revision + 1) {
        history.remember(after)
      }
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
      <select {...peek.list} id="case-layout-preset-selector" ref={node => { selector.current = node; controlRef(node) }} value={selection} disabled={pending}
        onChange={event => {
          setSelection(event.target.value)
          setNotice(null)
          peek.preview(event.target.value)
        }}>
        <option value="">Choose a preset</option>
        {controller.options.map(option => {
          const value = JSON.stringify([option.id, option.revision])
          return <option key={value} value={value}>{option.name} (revision {option.revision})</option>
        })}
        {!!library.length && <optgroup label="Your layouts">{library.map(item =>
          <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
      </select>
      <p className="hint">Hover or use the arrow keys to preview a layout on this sheet. Choose Apply to keep it.</p>
      <button className="secondary-button" type="button" disabled={!selected || !controller.available || pending}
        onClick={() => { void apply() }}>Apply</button>
      {history.direction && controller.stepHistory && <button className="secondary-button" type="button"
        onClick={() => {
          if (controller.stepHistory && history.step(controller.readHead, controller.stepHistory))
            setNotice({ error: false, text: history.direction === 'undo' ? 'Previous layout restored.' : 'Preset redone.' })
        }}>{history.direction === 'undo' ? 'Restore previous layout' : 'Redo preset'}</button>}
      {!guided && <>
      <SaveLayoutPresetButton editor="case" presets={library}
        disabled={loading || pending || !controller.available} onSave={saveLayout} />
      <p className="hint">Save included Front, Back and Spine items. The destination keeps its artwork, text, word-level formatting and visibility.</p>
      </>}
      {notice && <p className={notice.error ? 'case-layout-preset-error' : 'case-layout-preset-result'}
        ref={error} tabIndex={-1} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {!pending && !controller.available && controller.reason && <p role="status">{controller.reason}</p>}
    </EditorPanel>
  )
}
