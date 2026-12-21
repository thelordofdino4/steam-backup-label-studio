import { useLayoutPreview } from '../editor/useLayoutPreview'
import { useContext } from 'react'
import { GuidedPanelContext } from '../home/guidedPresentation.ts'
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

import type { DiscProfileActions } from '../../app/appDiscStyleProfile'
import { DiscProfileApply } from './DiscProfileApply'
import { listNamedDiscPresets, saveNamedDiscPreset, saveNamedDiscProfile, type DiscLibraryEntry, type NamedDiscPreset } from '../../presets/discUserPresetLibrary'
import type { DiscUserPresetLayout } from '../../presets/discUserPresetLayout'

export type DiscLayoutPresetsPanelProps = {
  revision?: string
  onPreviewPreset?: (presetId: string, named?: NamedDiscPreset) => void
  onApplyPreset: (presetId: string, named?: NamedDiscPreset) => boolean
  captureCurrentLayout: () => DiscUserPresetLayout
  profiles?: DiscProfileActions
  historyDirection?: 'undo' | 'redo'
  onStepHistory?: () => void
}

export function DiscLayoutPresetsPanel({
  onApplyPreset, revision, onPreviewPreset,
  captureCurrentLayout,
  profiles,
  historyDirection,
  onStepHistory,
}: DiscLayoutPresetsPanelProps) {
  const guided = useContext(GuidedPanelContext)
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const { detailsRef, controlRef: registerPresetSelect } =
    useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
      workflowId: 'workflow.disc-layout-presets',
      ownerId: 'owner.disc-layout-presets',
      controlId: 'control.disc-layout-presets.selector',
    })
  const [namedPresets, setNamedPresets] = useState<DiscLibraryEntry[]>([])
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
  const layouts = namedPresets.filter(entry => 'layout' in entry)
  const personal = namedPresets.filter(entry => 'profile' in entry)
  const profile = personal.find(entry => entry.id === selectedPresetId)
  const named = layouts.find(item => item.id === selectedPresetId)
  const selectedPreset = named ?? getDiscRolePreset(selectedPresetId)

  const peek = useLayoutPreview(id => {
    const user = layouts.find(item => item.id === id)
    onPreviewPreset?.(user || getDiscRolePreset(id) ? id : '', user)
  }, revision)

  function remember(preset: DiscLibraryEntry) {
    setNamedPresets(current => [...current, preset].sort((a, b) => a.name.localeCompare(b.name)))
    setSelectedPresetId(preset.id)
    setLibraryStatus('Saved ' + preset.name + ' on this device.')
  }

  async function saveCurrentLayout(name: string) {
    remember(await saveNamedDiscPreset(name, captureCurrentLayout()))
  }

  function handleApplyPreset() {
    peek.clear()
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
        {...peek.list}
        ref={registerPresetSelect}
        id="disc-layout-preset"
        data-smoke-id="disc-layout-preset-select"
        value={selectedPresetId}
        onChange={event => {
          setSelectedPresetId(event.target.value)
          peek.preview(event.target.value)
        }}
      >
        <option value="">Choose a preset</option>
        {DISC_ROLE_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.label}
          </option>
        ))}
        {layouts.length > 0 && (
          <optgroup label="Your layouts">
            {layouts.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </optgroup>
        )}
        {profiles && personal.length > 0 && (
          <optgroup label="Your Disc style profiles">
            {personal.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </optgroup>
        )}
      </select>
      {profile && profiles ? (
        <DiscProfileApply key={profile.id + profiles.revisionKey} entry={profile}
          actions={profiles} dismiss={() => setSelectedPresetId('')} />
      ) : <>
        <p className="hint">
          Hover or use the arrow keys to preview a layout. Choose Apply preset to keep it. Your artwork and text stay yours.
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
      </>}
      {historyDirection && (
        <button className="secondary-button" type="button" onClick={onStepHistory}>
          {historyDirection === 'undo' ? 'Restore previous layout' : 'Redo preset'}
        </button>
      )}
      {!guided && <>
      <SaveLayoutPresetButton editor="disc" presets={namedPresets} disabled={loading} onSave={saveCurrentLayout}
        onSaveProfile={profiles && (async name => remember(await saveNamedDiscProfile(name, profiles.capture())))} />
      <p className="hint">Layouts keep destination content, word formatting and visibility. Choose a style profile in the Save dialog to reuse Disc settings instead.</p>
      </>}
      <div role="status">{libraryStatus}</div>
    </EditorPanel>
  )
}
