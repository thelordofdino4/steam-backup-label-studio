import { useEffect, useState } from 'react'
import { SaveLayoutPresetButton } from '../editor/SaveLayoutPresetButton'
import {
  DISC_ROLE_PRESETS,
  getDiscRolePreset,
} from '../../layout/discRolePresets'
import { EditorPanel } from '../editor/EditorPanel'
import {
  useRegisteredWorkflowNavigationControl,
} from '../editor/applicationWorkflowNavigation'

import { listNamedDiscPresets, saveNamedDiscPreset, type NamedDiscPreset } from '../../presets/discUserPresetLibrary'
import type { DiscUserPresetLayout } from '../../presets/discUserPresetLayout'

export type DiscLayoutPresetsPanelProps = {
  onApplyPreset: (presetId: string, named?: NamedDiscPreset) => boolean
  captureCurrentLayout: () => DiscUserPresetLayout
  historyDirection?: 'undo' | 'redo'
  onStepHistory?: () => void
}

export function DiscLayoutPresetsPanel({
  onApplyPreset,
  captureCurrentLayout,
  historyDirection,
  onStepHistory,
}: DiscLayoutPresetsPanelProps) {
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const { detailsRef, controlRef: registerPresetSelect } =
    useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
      workflowId: 'workflow.disc-layout-presets',
      ownerId: 'owner.disc-layout-presets',
      controlId: 'control.disc-layout-presets.selector',
    })
  const [namedPresets, setNamedPresets] = useState<NamedDiscPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [libraryStatus, setLibraryStatus] = useState('')
  useEffect(() => {
    let active = true
    listNamedDiscPresets().then(items => {
      if (active) setNamedPresets(current => [...new Map([...items, ...current].map(p => [p.id, p])).values()])
    }).catch(() => { if (active) setLibraryStatus('Saved layouts could not be loaded on this device.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const named = namedPresets.find(item => item.id === selectedPresetId)
  const selectedPreset = named ?? getDiscRolePreset(selectedPresetId)

  async function saveCurrentLayout(name: string) {
    const preset = await saveNamedDiscPreset(name, captureCurrentLayout())
    setNamedPresets(current => [...current, preset].sort((a, b) => a.name.localeCompare(b.name)))
    setSelectedPresetId(preset.id)
    setLibraryStatus('Saved ' + preset.name + ' on this device.')
  }

  function handleApplyPreset() {
    if (!selectedPreset || !onApplyPreset(selectedPreset.id, named)) {
      return
    }

    setSelectedPresetId('')
  }

  return (
    <EditorPanel detailsRef={detailsRef} title="Layout Presets">
      <label className="field-label" htmlFor="disc-layout-preset">
        Preset
      </label>
      <select
        ref={registerPresetSelect}
        id="disc-layout-preset"
        data-smoke-id="disc-layout-preset-select"
        value={selectedPresetId}
        onChange={(event) => setSelectedPresetId(event.target.value)}
      >
        <option value="">Choose a preset</option>
        {DISC_ROLE_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.label}
          </option>
        ))}
        {namedPresets.length > 0 && (
          <optgroup label="Your layouts">
            {namedPresets.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </optgroup>
        )}
      </select>
      <p className="hint">
        Presets are editable starting points. Applying one changes layout and
        visibility without replacing your artwork or text.
      </p>
      <button
        className="secondary-button"
        data-smoke-id="disc-layout-preset-apply"
        type="button"
        disabled={!selectedPreset}
        onClick={handleApplyPreset}
      >
        Apply preset
      </button>
      {historyDirection && (
        <button className="secondary-button" type="button" onClick={onStepHistory}>
          {historyDirection === 'undo' ? 'Undo preset' : 'Redo preset'}
        </button>
      )}
      <SaveLayoutPresetButton editor="disc" presets={namedPresets} disabled={loading} onSave={saveCurrentLayout} />
      <p className="hint">Saved layouts use included items and whole-role styles. The destination keeps its artwork, words, word-level formatting and visibility.</p>
      <div role="status">{libraryStatus}</div>
    </EditorPanel>
  )
}
