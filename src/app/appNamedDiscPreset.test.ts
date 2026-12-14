import assert from 'node:assert/strict'
import test from 'node:test'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession } from '../lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { DEFAULT_ADDITIONAL_ARTWORK_FRAME } from '../project/additionalArtworkFrame.ts'
import { discTemplates } from '../templates/discTemplateStateModel.ts'
import { isNamedDiscPreset, type NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import { captureCurrentDiscPreset, applyNamedDiscPreset } from './appNamedDiscPreset.ts'

const stock = discTemplates.standardPrintableDisc
function project(name: string, count: number, x: number) {
  const saved = createBlankDiscSavedProject()
  saved.metadata!.title = name
  saved.discText = { ...saved.discText, settings: { title: true, subtitle: false },
    htmlSources: { title: '<b>' + name + '</b>' }, styles: { title: { color: name === 'A' ? '#224488' : '#bb3344' } } }
  saved.additionalArtwork = { enabled: true, elements: Array.from({ length: count }, (_, i) => ({
    id: name + i, label: name, source: 'custom', sourceId: name + i, sourceLabel: name,
    imageDataUrl: 'data:image/png;base64,' + (name === 'A' ? 'AA==' : 'AQ=='), imageSize: { width: 40, height: 20 },
    layout: { enabled: true, x: x + i, y: 20, scale: 0.6 },
    frame: { ...DEFAULT_ADDITIONAL_ARTWORK_FRAME, enabled: true, shape: name === 'A' ? 'circle' : 'rectangle' },
  })) }
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    project: saved, sessionId: name, currentPath: name + '.sbls', persistenceFormat: 'sbls-package-v1',
  }), discHistoryLimit: 5 })
  const read = () => {
    const s = root.getLifecycleState().activeSession
    assert.ok(s?.kind === 'disc')
    return s
  }
  return { root, read }
}

test('named layout captures A without edits, applies only included slots to B in one undoable revision', () => {
  const a = project('A', 3, 42), b = project('B', 1, 25)
  const source = a.read()
  const payload: NamedDiscPreset = { version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8',
    name: 'My layout', layout: captureCurrentDiscPreset(a.root, source, stock) }
  assert.equal(a.read(), source)
  assert.ok(isNamedDiscPreset(structuredClone(payload)))
  assert.deepEqual(payload.layout.text.map(slot => slot.role), ['title'])
  assert.equal(payload.layout.additionalArtwork.length, 3)
  const original = b.read()
  const apply = (template = stock) => applyNamedDiscPreset(b.root, b.read(), template, payload, () => {})
  assert.equal(apply(discTemplates.stickyLabelDisc).ok, false)
  assert.equal(b.read(), original)
  const applied = apply()
  assert.ok(applied.ok)
  assert.match(applied.message, /Skipped 2 unmatched slots/)
  const edited = b.read()
  assert.equal(edited.revision, original.revision + 1)
  assert.deepEqual(edited.project.discText?.htmlSources, original.project.discText?.htmlSources)
  assert.deepEqual(edited.project.discText?.settings, original.project.discText?.settings)
  assert.equal(edited.project.discText?.styles?.title?.color, '#224488')
  assert.deepEqual(edited.project.metadata, original.project.metadata)
  const elem = edited.project.additionalArtwork?.elements?.[0]
  assert.equal(elem?.id,'B0')
  assert.equal(elem?.sourceId,'B0')
  assert.equal(elem?.imageDataUrl,'data:image/png;base64,AQ==')
  assert.equal(elem?.layout?.x,42)
  assert.equal(elem?.frame?.shape,'circle')
  const step = (direction: 'undo' | 'redo') => b.root.stepDiscDocumentHistory({ direction, sessionId: edited.id,
    expectedGeneration: b.root.getStateSnapshot().generation })
  assert.equal(step('undo'), 'committed')
  assert.equal(b.read().project, original.project)
  const { background: _bg, ...legacy } = original.project
  assert.ok(_bg)
  assert.equal(b.root.acknowledgeDiscHistoryProjection({ sessionId: edited.id, expectedGeneration: b.root.getStateSnapshot().generation,
    projection: legacy }), 'committed')
  assert.equal(step('redo'), 'committed')
  assert.equal(b.read().project, edited.project)
})
