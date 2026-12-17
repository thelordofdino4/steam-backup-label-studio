import { createNamedGuidePlaceholders } from '../guidedPresets/discNamedGuidePreview.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession } from '../lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { readDiscUserPresetOwners } from './appDiscUserPresetOwners.ts'
import { restoreSavedDiscGuidedWorkflow, createSavedDiscGuidedLayout } from '../project/projectGuidedWorkflow.ts'
import { pendingNamedSlots } from '../guidedPresets/discNamedGuidance.ts'
import { addAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import { DEFAULT_ADDITIONAL_ARTWORK_FRAME } from '../project/additionalArtworkFrame.ts'
import { discTemplates } from '../templates/discTemplateStateModel.ts'
import { captureDiscStyleProfile } from '../presets/discStyleProfile.ts'
import { planDiscStyleProfile, type ProfileGeometry } from '../lifecycle/discStyleProfilePlan.ts'
import { isDiscLibraryEntry, isNamedDiscPreset, type NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import { captureCurrentDiscPreset, applyNamedDiscPreset } from './appNamedDiscPreset.ts'

const stock = discTemplates.standardPrintableDisc
function project(name: string, count: number, x: number, artworkEnabled = true) {
  const saved = createBlankDiscSavedProject()
  saved.metadata!.title = name
  saved.discText = { ...saved.discText, settings: { title: true, subtitle: false },
    htmlSources: { title: '<b>' + name + '</b>' }, styles: { title: { color: name === 'A' ? '#224488' : '#bb3344' } } }
  saved.additionalArtwork = { enabled: artworkEnabled, elements: Array.from({ length: count }, (_, i) => ({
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
  assert.match(applied.message, /fill 2 empty slots/)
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

test('fresh named Apply, Choose artwork 2 first, omit artwork 1, and portable unfinished guidance', () => {
  const a = project('A', 2, 42), b = project('B', 0, 17, false)
  const layout = captureCurrentDiscPreset(a.root, a.read(), stock)
  layout.titleArtwork = { x: 35, y: 24, scale: 0.8 }
  layout.text = []
  const preset: NamedDiscPreset = { version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8',
    name: 'Guided layout', layout }
  assert.equal(applyNamedDiscPreset(b.root, b.read(), stock, preset, () => {}).ok, true)
  const named = () => restoreSavedDiscGuidedWorkflow(b.read().project.editor).named!
  const guides = () => pendingNamedSlots(named())
  const first = guides().find(slot => slot.label === 'Additional Artwork 1')!
  const second = guides().find(slot => slot.label === 'Additional Artwork 2')!
  assert.ok(first && second)
  assert.equal(b.read().project.additionalArtwork?.enabled, true)
  assert.equal(b.read().project.additionalArtwork?.elements?.length, 0)
  const hidden = project('Hidden', 1, 40, false)
  assert.ok(applyNamedDiscPreset(hidden.root, hidden.read(), stock, preset, () => {}).ok)
  assert.equal(hidden.read().project.additionalArtwork?.enabled, false)
  assert.equal(b.read().project.titleArtwork?.imageDataUrl ?? null, null)
  const roundTrip = restoreSavedDiscGuidedWorkflow(JSON.parse(JSON.stringify(b.read().project.editor)))
  assert.deepEqual(createSavedDiscGuidedLayout(roundTrip), b.read().project.editor?.guidedLayout)
  b.root.preferNamedGuide(b.read(), second.id)
  const group = addAdditionalArtworkElement(readDiscUserPresetOwners(b.read().project, stock).projectAdditionalArtwork)
  const commit = () => b.root.commitDiscEditorDocumentEdit({ kind: 'additional-artwork', sessionId: b.read().id,
    expectedGeneration: b.root.getStateSnapshot().generation, group })
  assert.equal(commit(), 'committed')
  assert.ok(guides().some(slot => slot.id === second.id))
  group.elements[0].imageDataUrl = 'data:image/png;base64,AQ=='
  group.elements[0].imageSize = { width: 40, height: 20 }
  assert.equal(commit(), 'committed')
  const filled = b.read().project.additionalArtwork!.elements![0]!
  assert.equal(filled.id, group.elements[0].id)
  assert.equal(filled.imageDataUrl, group.elements[0].imageDataUrl)
  assert.equal(filled.layout!.x, 43)
  assert.equal(filled.frame!.shape, 'circle')
  assert.ok(guides().some(slot => slot.id === first.id))
  assert.ok(!guides().some(slot => slot.id === second.id))
  assert.equal(b.root.acknowledgeDiscDocumentRender({ sessionId: b.read().id, expectedGeneration: b.root.getStateSnapshot().generation,
    project: b.read().project }), 'committed')
  assert.equal(b.root.commitDiscEditorDocumentEdit({ kind: 'omit-named-slot', slotId: first.id, sessionId: b.read().id,
    expectedGeneration: b.root.getStateSnapshot().generation }), 'committed')
  assert.deepEqual(guides().map(slot => slot.label), ['Game Title Artwork'])
  const malformed = structuredClone(createSavedDiscGuidedLayout(roundTrip))!
  ;(malformed.namedLayout as typeof layout).additionalArtwork[0] = { ...layout.additionalArtwork[0], imageDataUrl: 'unexpected' } as never
  assert.equal(restoreSavedDiscGuidedWorkflow({ guidedLayout: malformed }).named, undefined)
})

test('enabling an unfilled named text slot keeps the guide until accepted destination copy exists', () => {
  const a = project('A', 0, 40), b = project('B', 0, 16)
  const layout = captureCurrentDiscPreset(a.root, a.read(), stock)
  const title = layout.text[0]
  layout.text = [{ ...title, role: 'customNote' }]
  const preset: NamedDiscPreset = { version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8',
    name: 'Text guide', layout }
  assert.ok(applyNamedDiscPreset(b.root, b.read(), stock, preset, () => {}).ok)
  const remaining = () => pendingNamedSlots(restoreSavedDiscGuidedWorkflow(b.read().project.editor).named!)
  assert.ok(remaining().some(slot => slot.role === 'customNote'))
  const basis = () => ({ sessionId: b.read().id, expectedGeneration: b.root.getStateSnapshot().generation })
  assert.equal(b.root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'text-visibility', key: 'customNote',
    enabled: true, completeSlot: false }), 'committed')
  assert.ok(remaining().some(slot => slot.role === 'customNote'))
  assert.equal(b.root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'text-content', key: 'customNote',
    value: 'Destination copy', html: null, completeSlot: false }), 'committed')
  assert.ok(!remaining().some(slot => slot.role === 'customNote'))
  assert.equal(b.read().project.discText?.values?.customNote, 'Destination copy')
  assert.equal(b.read().project.discText?.styles?.customNote?.color, '#224488')
})


test('named guides keep per-slot selection geometry across persistence and reject unknown or unsafe measurements', () => {
  const a = project('A', 2, 42), b = project('B', 0, 25)
  const layout = captureCurrentDiscPreset(a.root, a.read(), stock)
  const bounds = [
    { id: 'named:additionalArtwork:additionalArtwork:0', x: 17, y: 45, width: 5, height: 8 },
    { id: 'named:additionalArtwork:additionalArtwork:1', x: 74, y: 69, width: 26, height: 11.5 },
  ]
  const preset: NamedDiscPreset = { version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8',
    name: 'Measured', layout: { ...layout, guideBounds: bounds } }
  assert.ok(isNamedDiscPreset(preset))
  for (const invalid of [{ width: 0 }, { height: Infinity }, { id: 'unknown' }, { id: bounds[1].id },
    { x: NaN }, { imageDataUrl: 'unexpected' }]) {
    assert.ok(!isNamedDiscPreset({ ...preset, layout: { ...layout,
      guideBounds: [{ ...bounds[0], ...invalid }, bounds[1]] } }))
  }
  assert.ok(applyNamedDiscPreset(b.root, b.read(), stock, preset, () => {}).ok)
  const state = restoreSavedDiscGuidedWorkflow(JSON.parse(JSON.stringify(b.read().project.editor))).named!
  const guides = createNamedGuidePlaceholders(state, { choose() {}, omit() {} })
  for (const box of bounds) {
    const guide = guides.find(item => item.slotId === box.id)!
    assert.deepEqual(guide.visualGeometry, { kind: 'rect', centerXPercent: box.x, centerYPercent: box.y,
      widthPercent: box.width, heightPercent: box.height })
  }
})

test('a full Disc background and rim text keep their outlines and have separate setup targets', () => {
  const source = project('A', 0, 42)
  const layout = captureCurrentDiscPreset(source.root, source.read(), stock)
  const guides = createNamedGuidePlaceholders({ id: 'test', completedSlotIds: [], omittedSlotIds: [],
    layout: { ...layout, background: { x: 0, y: 0, scale: 1 },
      text: [{ ...layout.text[0], role: 'copyright' }],
      guideBounds: [
        { id: 'named:background:background:0', x: 50, y: 50, width: 100, height: 100 },
        { id: 'named:text:copyright:0', x: 48, y: 48, width: 96, height: 97 },
      ] } }, { choose() {}, omit() {} })
  const background = guides.find(item => item.visualLayer === 'background')!
  const legal = guides.find(item => item.slotId === 'named:text:copyright:0')!
  assert.equal(legal.visualGeometry.widthPercent, 96)
  assert.equal(background.visualGeometry.widthPercent, 100)
  const a = background.actionGeometry, b = legal.actionGeometry
  assert.ok(Math.abs(a.centerXPercent - b.centerXPercent) > (a.widthPercent + b.widthPercent) / 2 ||
    Math.abs(a.centerYPercent - b.centerYPercent) > (a.heightPercent + b.heightPercent) / 2)
  for (const { visualGeometry: box, actionGeometry: target } of [background, legal]) {
    assert.ok(Math.hypot(target.centerXPercent - 50, target.centerYPercent - 50) > 12)
    assert.ok(Math.abs(target.centerXPercent - box.centerXPercent) + target.widthPercent / 2 <= box.widthPercent / 2)
    assert.ok(Math.abs(target.centerYPercent - box.centerYPercent) + target.heightPercent / 2 <= box.heightPercent / 2)
  }
})

test('Disc style profiles carry local settings only, protect destination content and reject stale or malformed plans', () => {
  const a = project('A', 2, 42), b = project('B', 1, 25)
  const source = a.read(), before = b.read()
  const profile = captureDiscStyleProfile(source.project, readDiscUserPresetOwners(source.project, stock))
  const entry = { version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8', name: 'Shelf', profile }
  assert.deepEqual(profile.text.map(row => row.role), ['title'])
  assert.doesNotMatch(JSON.stringify(profile), /base64|imageDataUrl|metadata|htmlSources|<b>/)
  assert.equal(a.read(), source)
  assert.ok(isDiscLibraryEntry(entry))
  for (const invalid of [{ ...profile, metadata: {} }, { ...profile, variant: 'custom' },
    { ...profile, text: [...profile.text, ...profile.text] }, { ...profile, colors: { ...profile.colors, accent: 'red' } }]) {
    assert.equal(isDiscLibraryEntry({ ...entry, profile: invalid }), false)
  }
  profile.placement = 'bottom'
  profile.colors.accent = '#138e52'
  profile.text[0].fontSizePt = 15
  profile.marks = { media: true, platforms: true, technical: true }
  profile.guides.safeZone = true
  const geometry: ProfileGeometry = {
    clampText: items => items,
    get guard(): never { throw Error('Unchanged stock must not need a custom geometry check') },
  }
  const plan = planDiscStyleProfile(before, profile, geometry)
  assert.ok(plan.needsReview)
  assert.match(plan.notice, /operating systems/)
  assert.equal(b.read(), before)
  const commit = (candidate: typeof plan) => b.root.commitDiscEditorDocumentEdit({
    sessionId: before.id, expectedGeneration: b.root.getStateSnapshot().generation, kind: 'style-profile', plan: candidate,
  })
  assert.equal(commit({ ...plan, target: source.project }), 'stale')
  assert.equal(commit(plan), 'committed')
  const after = b.read()
  assert.equal(after.revision, before.revision + 1)
  assert.deepEqual(after.project.metadata, before.project.metadata)
  assert.deepEqual(after.project.additionalArtwork, before.project.additionalArtwork)
  assert.equal(after.project.background, before.project.background)
  assert.deepEqual(after.project.discText?.htmlSources, before.project.discText?.htmlSources)
  assert.deepEqual(after.project.discText?.settings, before.project.discText?.settings)
  const owners = readDiscUserPresetOwners(after.project, stock)
  const result = captureDiscStyleProfile(after.project, owners)
  assert.deepEqual(result, { ...profile, marks: { ...profile.marks, platforms: false } })
  assert.deepEqual(owners.projectTechnicalMarks.values, [])
  const { background, ...projection } = after.project
  assert.ok(background)
  assert.equal(b.root.acknowledgeDiscHistoryProjection({ sessionId: after.id,
    expectedGeneration: b.root.getStateSnapshot().generation, projection }), 'committed')
  assert.equal(commit(plan), 'stale')
  const repeat = planDiscStyleProfile(after, profile, geometry)
  assert.equal(repeat.needsReview, false)
  assert.equal(commit(repeat), 'no-op')
  assert.equal(b.read(), after)
})

test('named layout can switch a visible Steam banner from top to bottom', () => {
  const a = project('A', 0, 42), b = project('B', 0, 25)
  const layout = captureCurrentDiscPreset(a.root, a.read(), stock)
  assert.ok(layout.steamBanner)
  layout.steamBanner.placement = 'bottom'
  assert.ok(applyNamedDiscPreset(b.root, b.read(), stock, {
    version: 1, id: 'user:disc-preset:7a8078cd-0982-4a93-9492-38572c4c36c8', name: 'Bottom', layout,
  }, () => {}).ok)
  assert.equal(b.read().project.steamBackupLogo.placement, 'bottom')
})
