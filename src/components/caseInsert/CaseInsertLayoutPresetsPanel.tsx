import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CasePresetControls } from '../../app/appCaseInsertPresetWorkflow.ts'
import { EditorPanel } from '../editor/EditorPanel.tsx'
import { useRegisteredWorkflowNavigationControl } from '../editor/applicationWorkflowNavigation.ts'

import { listNamedCaseLayouts, saveCaseLayout } from '../../presets/caseUserPresetLibrary.ts'
import type { NamedCaseLayout } from '../../presets/caseUserLayout.ts'
import { usePresetHistory } from '../../hooks/usePresetHistory.ts'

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
  const [library, setLibrary] = useState<NamedCaseLayout[]>([])
  const [name, setName] = useState('')
  const history = usePresetHistory(controller.head)
  useEffect(() => {
    let active = true
    listNamedCaseLayouts().then(items => {
      if (active) setLibrary(current => [...new Map([...items, ...current].map(p => [p.id, p])).values()])
    }).catch(() => { if (active) setNotice({ error: true, text: 'Saved layouts could not be loaded on this device.' }) })
    return () => { active = false }
  }, [])
  async function saveLayout() {
    if (inFlight.current || !name.trim()) return
    inFlight.current = true
    setPending(true)
    try {
      const preset = await saveCaseLayout(name, controller.capture())
      setLibrary(current => [...current, preset].sort((a,b) => a.name.localeCompare(b.name)))
      setSelection(preset.id)
      setName('')
      setNotice({ error: false, text: 'Saved ' + preset.name + ' on this device.' })
    } catch (e) {
      setNotice({ error: true, text: e instanceof Error ? e.message : 'The Case layout could not be saved.' })
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }
  const named = library.find(item => item.id === selection)
  const selected = named ? { id: named.id, revision: named.version } : controller.options.find(option => JSON.stringify([option.id, option.revision]) === selection)
  async function apply() {
    if (!selected || inFlight.current) return
    inFlight.current = true
    setPending(true)
    setNotice(null)
    try {
      const result = await controller.apply({ id: selected.id, revision: selected.revision }, named)
      const after = controller.readHead()
      if (named && result.status === 'applied' && after?.id === controller.head?.id && after && controller.head && after.revision === controller.head.revision + 1) history.remember(after)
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
        {!!library.length && <optgroup label="Your layouts">{library.map(item =>
          <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
      </select>
      <button className="secondary-button" type="button" disabled={!selected || !controller.available || pending}
        onClick={() => { void apply() }}>Apply</button>
      {history.direction && controller.stepHistory && <button className="secondary-button" type="button"
        onClick={() => {
          if (controller.stepHistory && history.step(controller.readHead, controller.stepHistory))
            setNotice({ error: false, text: history.direction === 'undo' ? 'Preset undone.' : 'Preset redone.' })
        }}>{history.direction === 'undo' ? 'Undo preset' : 'Redo preset'}</button>}
      <label className="field-label" htmlFor="case-preset-name">Preset name</label>
      <input id="case-preset-name" maxLength={100} value={name} onChange={event => setName(event.target.value)} />
      <button type="button" className="secondary-button" disabled={pending || !controller.available || !name.trim()}
        onClick={() => { void saveLayout() }}>Save current layout as preset</button>
      <p className="hint">Save included Front, Back and Spine items. The destination keeps its artwork, text, word-level formatting and visibility.</p>
      {notice && <p className={notice.error ? 'case-layout-preset-error' : 'case-layout-preset-result'}
        ref={error} tabIndex={-1} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {!pending && !controller.available && controller.reason && <p role="status">{controller.reason}</p>}
    </EditorPanel>
  )
}
