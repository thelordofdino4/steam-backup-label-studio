import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  DiscGuidedProgressItem,
  DiscGuidedProgressItems,
} from '../../guidedPresets/discGuidedRestoreItems'
import type { DiscGuidedSlotId } from '../../guidedPresets/discGuidedSlots'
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
  guidedProgress: DiscGuidedProgressItems
  onApplyPreset: (presetId: string, named?: NamedDiscPreset) => boolean
  captureCurrentLayout: () => DiscUserPresetLayout
  historyDirection?: 'undo' | 'redo'
  onStepHistory?: () => void
  onIncludeGuidedSlot: (slotId: DiscGuidedSlotId) => void
  onResetGuidedProgress: () => void
  onShowGuidedSlotAgain: (slotId: DiscGuidedSlotId) => void
}

type GuidedProgressActionKind = 'removed' | 'completed'

type GuidedProgressAction = Readonly<{
  key: string
  kind: GuidedProgressActionKind
  item: DiscGuidedProgressItem
}>

function getGuidedProgressActionKey(
  kind: GuidedProgressActionKind,
  slotId: DiscGuidedSlotId,
) {
  return `${kind}:${slotId}`
}

function createGuidedProgressActions(
  progress: DiscGuidedProgressItems,
): readonly GuidedProgressAction[] {
  return [
    ...progress.removedItems.map((item) => ({
      key: getGuidedProgressActionKey('removed', item.slotId),
      kind: 'removed' as const,
      item,
    })),
    ...progress.completedItems.map((item) => ({
      key: getGuidedProgressActionKey('completed', item.slotId),
      kind: 'completed' as const,
      item,
    })),
  ]
}

export function DiscLayoutPresetsPanel({
  guidedProgress,
  onApplyPreset,
  captureCurrentLayout,
  historyDirection,
  onStepHistory,
  onIncludeGuidedSlot,
  onResetGuidedProgress,
  onShowGuidedSlotAgain,
}: DiscLayoutPresetsPanelProps) {
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const { detailsRef, controlRef: registerPresetSelect } =
    useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
      workflowId: 'workflow.disc-layout-presets',
      ownerId: 'owner.disc-layout-presets',
      controlId: 'control.disc-layout-presets.selector',
    })
  const presetSelectRef = useRef<HTMLSelectElement | null>(null)
  const setPresetSelectRef = useCallback((element: HTMLSelectElement | null) => {
    presetSelectRef.current = element
    registerPresetSelect(element)
  }, [registerPresetSelect])
  const progressButtonRefs = useRef(
    new Map<string, HTMLButtonElement>(),
  )
  const resetProgressButtonRef = useRef<HTMLButtonElement | null>(null)
  const pendingProgressFocusRef = useRef<readonly string[] | null>(null)
  const [namedPresets, setNamedPresets] = useState<NamedDiscPreset[]>([])
  const [presetName, setPresetName] = useState('')
  const [saving, setSaving] = useState(false)
  const [libraryStatus, setLibraryStatus] = useState('')
  useEffect(() => {
    let active = true
    listNamedDiscPresets().then(items => {
      if (active) setNamedPresets(current => [...new Map([...items, ...current].map(p => [p.id, p])).values()])
    }).catch(() => { if (active) setLibraryStatus('Saved layouts could not be loaded on this device.') })
    return () => { active = false }
  }, [])
  const named = namedPresets.find(item => item.id === selectedPresetId)
  const selectedPreset = named ?? getDiscRolePreset(selectedPresetId)

  async function saveCurrentLayout() {
    if (saving || !presetName.trim()) return
    setSaving(true)
    try {
      const preset = await saveNamedDiscPreset(presetName, captureCurrentLayout())
      setNamedPresets(current => [...current, preset].sort((a,b) => a.name.localeCompare(b.name)))
      setSelectedPresetId(preset.id)
      setPresetName('')
      setLibraryStatus('Saved ' + preset.name + ' on this device.')
    } catch (error) {
      setLibraryStatus(error instanceof Error ? error.message : 'The preset could not be saved on this device.')
    } finally { setSaving(false) }
  }
  const progressActions = createGuidedProgressActions(guidedProgress)
  const hasGuidedProgress = progressActions.length > 0

  useLayoutEffect(() => {
    const pendingActionKeys = pendingProgressFocusRef.current

    if (!pendingActionKeys) return

    pendingProgressFocusRef.current = null
    const nextProgressButton = pendingActionKeys
      .map((actionKey) => progressButtonRefs.current.get(actionKey))
      .find((button) => Boolean(button))

    ;(
      nextProgressButton ??
      resetProgressButtonRef.current ??
      presetSelectRef.current
    )
      ?.focus({ preventScroll: true })
  }, [guidedProgress])

  function handleApplyPreset() {
    if (!selectedPreset || !onApplyPreset(selectedPreset.id, named)) {
      return
    }

    setSelectedPresetId('')
  }

  function recordPendingProgressFocus(actionKey: string) {
    const currentIndex = progressActions.findIndex(
      (action) => action.key === actionKey,
    )
    const nextActionKeys = progressActions
      .slice(currentIndex + 1)
      .map(({ key }) => key)
    const previousActionKeys = progressActions
      .slice(0, currentIndex)
      .reverse()
      .map(({ key }) => key)

    pendingProgressFocusRef.current = [
      ...nextActionKeys,
      ...previousActionKeys,
    ]
  }

  function handleIncludeAgain(item: DiscGuidedProgressItem) {
    recordPendingProgressFocus(
      getGuidedProgressActionKey('removed', item.slotId),
    )
    onIncludeGuidedSlot(item.slotId)
  }

  function handleShowGuideAgain(item: DiscGuidedProgressItem) {
    recordPendingProgressFocus(
      getGuidedProgressActionKey('completed', item.slotId),
    )
    onShowGuidedSlotAgain(item.slotId)
  }

  function handleResetGuidedProgress() {
    pendingProgressFocusRef.current = []
    onResetGuidedProgress()
  }

  function registerProgressButton(
    actionKey: string,
    element: HTMLButtonElement | null,
  ) {
    if (element) {
      progressButtonRefs.current.set(actionKey, element)
    } else {
      progressButtonRefs.current.delete(actionKey)
    }
  }

  return (
    <EditorPanel detailsRef={detailsRef} title="Layout Presets">
      <label className="field-label" htmlFor="disc-layout-preset">
        Preset
      </label>
      <select
        ref={setPresetSelectRef}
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
      <label className="field-label" htmlFor="disc-preset-name">Preset name</label>
      <input id="disc-preset-name" maxLength={100} value={presetName}
        onChange={event => setPresetName(event.target.value)} />
      <button className="secondary-button" type="button" disabled={saving || !presetName.trim()}
        onClick={saveCurrentLayout}>Save current layout as preset</button>
      <p className="hint">Saved layouts use included items and whole-role styles. The destination keeps its artwork, words, word-level formatting and visibility.</p>
      <div role="status">{libraryStatus}</div>
      {hasGuidedProgress ? (
        <section
          className="disc-guided-progress-section"
          aria-labelledby="disc-guided-progress-heading"
        >
          <h3 id="disc-guided-progress-heading">Guided progress</h3>

          {guidedProgress.removedItems.length > 0 ? (
            <section
              className="disc-guided-progress-group"
              aria-labelledby="disc-guided-removed-heading"
            >
              <h4 id="disc-guided-removed-heading">Removed layout items</h4>
              <div className="disc-guided-progress-list">
                {guidedProgress.removedItems.map((item) => {
                  const actionKey = getGuidedProgressActionKey(
                    'removed',
                    item.slotId,
                  )

                  return (
                    <div className="disc-guided-progress-row" key={item.slotId}>
                      <span>{item.label}</span>
                      <button
                        ref={(element) => registerProgressButton(
                          actionKey,
                          element,
                        )}
                        className="disc-guided-progress-button"
                        type="button"
                        aria-label={`Include ${item.label} in the layout again`}
                        data-guided-progress-kind="removed"
                        data-guided-progress-slot-id={item.slotId}
                        onClick={() => handleIncludeAgain(item)}
                      >
                        Include again
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          {guidedProgress.completedItems.length > 0 ? (
            <section
              className="disc-guided-progress-group"
              aria-labelledby="disc-guided-completed-heading"
            >
              <h4 id="disc-guided-completed-heading">Completed layout items</h4>
              <div className="disc-guided-progress-list">
                {guidedProgress.completedItems.map((item) => {
                  const actionKey = getGuidedProgressActionKey(
                    'completed',
                    item.slotId,
                  )

                  return (
                    <div className="disc-guided-progress-row" key={item.slotId}>
                      <span>{item.label}</span>
                      <button
                        ref={(element) => registerProgressButton(
                          actionKey,
                          element,
                        )}
                        className="disc-guided-progress-button"
                        type="button"
                        aria-label={`Show ${item.label} guide again`}
                        data-guided-progress-kind="completed"
                        data-guided-progress-slot-id={item.slotId}
                        onClick={() => handleShowGuideAgain(item)}
                      >
                        Show guide again
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          <button
            ref={resetProgressButtonRef}
            className="secondary-button disc-guided-progress-reset"
            data-smoke-id="disc-guided-progress-reset"
            type="button"
            aria-label="Reset guided progress"
            onClick={handleResetGuidedProgress}
          >
            Reset guided progress
          </button>
        </section>
      ) : null}
    </EditorPanel>
  )
}
