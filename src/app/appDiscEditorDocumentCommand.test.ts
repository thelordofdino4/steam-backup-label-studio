import { addAdditionalLogoAsset, updateAdditionalLogoAssetLabel } from '../project/projectLogoAssets.ts'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { createDefaultProjectTechnicalMarkAsset } from '../project/projectTechnicalMarks.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createDiscTextContentSelector, readCommittedDiscTextLayout } from '../discText/committedContent.ts'
import { normalizeCustomDiscTemplate } from '../disc/geometry.ts'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { materializeDiscProject, replaceCapturedDiscPrintedText } from '../lifecycle/canonicalProject.ts'
import { createLoadedProjectSession, pinDiscSaveRevision, projectPinnedDiscSave, synchronizeActiveProjectContent } from '../lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createDefaultDiscTemplateState, getSelectedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import type { DiscTextLayoutSettings } from '../discText/types.ts'
import type {
  ProjectAdditionalArtwork, ProjectLogoAssets, ProjectTechnicalMarks, ProjectTitleArtwork,
} from '../project/projectTypes.ts'
import { readDiscEditorDocumentBasis, applyDiscEditorDocumentEdit } from './appDiscEditorDocumentCommand.ts'
import { prepareDiscHistoryProjection, readDiscHistoryTemplate } from './appDiscHistoryProjection.ts'
import { makeDiscSteamPngFixtures } from './testing/discSteamPngFixtures.mjs'
import { planDiscTemplateDocumentEdit } from './appDiscTemplateDocumentPlan.ts'

const guidedLayout = { id: 'disc:guided-layout:classic-top-title', version: 1,
  omittedSlotIds: [], completedSlotIds: [] }

function setup() {
  const saved = createBlankDiscSavedProject()
  saved.titleArtwork = { ...saved.titleArtwork, layout: { enabled: true, x: 50, y: 25, scale: 1 } }
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'disc', project: saved, currentPath: 'test.sbls', persistenceFormat: 'sbls-package-v1',
    }),
    discHistoryLimit: 6,
  })
  const snapshot = root.getStateSnapshot
  const read = () => {
    const session = snapshot().state.activeSession
    assert.equal(session?.kind, 'disc')
    return session
  }
  const basis = () => ({ sessionId: read().id, expectedGeneration: snapshot().generation })
  const legacy = () => {
    const { background, ...projection } = materializeDiscProject(read().project)
    void background
    return projection
  }
  const acknowledge = () => root.acknowledgeDiscHistoryProjection({ ...basis(), projection: legacy() })
  const before = read()
  assert.equal(root.commitDiscBackgroundCompound({
    sessionId: before.id, expectedRevision: before.revision,
    operation: { kind: 'visibility', enabled: false, scale: 1, offset: { x: 0, y: 0 } },
  }, { kind: 'preset', fields: {}, guidedLayout }), 'committed')
  const preset = read()
  return { root, snapshot, read, basis, acknowledge, legacy, before, preset }
}

test('template commits existing owner clamps in one recorded revision; exact undo restores prior history', () => {
  const { root, snapshot, read, basis, acknowledge, legacy, before, preset } = setup()
  const project = legacy()
  const defaults = createDefaultDiscTemplateState()
  const next = {
    selectedDiscTemplateId: 'custom' as const,
    customDiscTemplate: normalizeCustomDiscTemplate({ ...defaults.customDiscTemplate,
      innerHoleDiameterMm: 65, safeDiameterMm: 100 }),
  }
  const original = project.titleArtwork as ProjectTitleArtwork
  const { fields } = planDiscTemplateDocumentEdit(next, {
    titleArtwork: original, ratingBadge: project.ratingBadge!, mediaMark: project.mediaMark!,
    platformMarks: project.platformMarks!, technicalMarks: project.technicalMarks as ProjectTechnicalMarks,
    logoAssets: project.logoAssets as ProjectLogoAssets, additionalArtwork: project.additionalArtwork as ProjectAdditionalArtwork,
    metadata: project.metadata!, discTextLayout: project.discText?.layout as DiscTextLayoutSettings,
  }, layout => layout)
  assert.notDeepEqual(fields.titleArtwork.layout, original.layout)
  assert.equal(fields.titleArtwork.imageDataUrl, original.imageDataUrl)
  assert.equal(readDiscEditorDocumentBasis(root, { ...preset, revision: preset.revision - 1 }), null)
  const capturedBasis = readDiscEditorDocumentBasis(root, preset)
  assert.ok(capturedBasis)
  assert.equal(readDiscEditorDocumentBasis(root, { ...preset, project: { ...preset.project, title: 'unrelated editor change' } }), null)
  const pinned = pinDiscSaveRevision(preset)
  let mirror = 0
  assert.equal(applyDiscEditorDocumentEdit(root, capturedBasis, { kind: 'template', fields },
    run => run(), session => {
      mirror++
      assert.equal(root.synchronizeDiscLegacyProject({ sessionId: session.id, legacy: project }), 'stale-session')
      assert.equal(snapshot().discHistoryProjectionPending, true)
      assert.deepEqual(session.project.titleArtwork, fields.titleArtwork)
    }), true)
  assert.equal(mirror, 1)
  const switched = read()
  assert.equal(switched.revision, preset.revision + 1)
  assert.deepEqual(snapshot().discHistory?.past, [before.project, preset.project])
  assert.equal(projectPinnedDiscSave(pinned).template.variant, 'standardPrintableDisc')
  assert.equal(acknowledge(), 'committed')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), expectedGeneration: capturedBasis.expectedGeneration,
    kind: 'template', fields }), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'template', fields }), 'no-op')
  const undo = prepareDiscHistoryProjection(switched, preset.project)
  const redo = prepareDiscHistoryProjection(preset, switched.project)
  assert.equal(undo?.template?.selectedDiscTemplateId, 'standardPrintableDisc')
  assert.deepEqual(redo?.template && readDiscHistoryTemplate(redo.template), next.customDiscTemplate)
  assert.equal(undo?.titleArtwork, undefined)
  assert.deepEqual(preset.project.titleArtwork?.layout, original.layout)
  assert.equal(undo?.guidedWorkflow?.activeLayout?.id, guidedLayout.id)
  assert.equal(redo?.guidedWorkflow?.activeLayout?.id, guidedLayout.id)
  assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'undo' }), 'committed')
  assert.equal(read().project, preset.project)
  assert.equal(acknowledge(), 'committed')
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: read().id, legacy: { ...legacy(), template: fields.template } }), 'invalid')
  assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'undo' }), 'committed')
  assert.equal(read().project, before.project)
})

test('same-session omission and Reset Guided Progress keep the earlier Apply undoable', () => {
  const { root, snapshot, read, basis, acknowledge, before, preset } = setup()
  const omit = { kind: 'edit-guided-slot' as const, action: 'omit' as const, slotId: 'disc:guided:game-title:primary' as const }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), ...omit }), 'committed')
  const omitted = read()
  assert.equal(acknowledge(), 'committed')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'reset-guided-progress' }), 'committed')
  const reset = read()
  assert.equal(reset.id, omitted.id)
  assert.equal(reset.revision, omitted.revision + 1)
  assert.deepEqual(reset.project.editor?.guidedLayout, guidedLayout)
  assert.equal(reset.project.background, omitted.project.background)
  assert.equal(acknowledge(), 'committed')
  const ready = snapshot()
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'reset-guided-progress' }), 'no-op')
  assert.equal(snapshot(), ready)
  for (const expected of [omitted.project, preset.project, before.project]) {
    assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'undo' }), 'committed')
    assert.equal(read().project, expected)
    assert.equal(acknowledge(), 'committed')
  }
  for (const expected of [preset.project, omitted.project, reset.project]) {
    assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'redo' }), 'committed')
    assert.equal(read().project, expected)
    assert.equal(acknowledge(), 'committed')
  }
})

test('game logo layout reset retains artwork and earlier history, and refuses a hidden visibility change', () => {
  const saved = createBlankDiscSavedProject()
  const { newer } = makeDiscSteamPngFixtures(1, 2)
  const asset = { imageDataUrl: newer.dataUrl, sourceLabel: 'Fixture logo',
    steamArtworkAssetId: 'fixture-logo', imageSize: { width: newer.width, height: newer.height } }
  const previousLayout = { enabled: true, scale: 1.4, x: 52, y: 20 }
  saved.titleArtwork = { ...asset, source: 'steam', defaultSteamLogo: asset, layout: previousLayout }
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'disc', project: saved, currentPath: 'test.sbls', persistenceFormat: 'sbls-package-v1',
    }),
    discHistoryLimit: 4,
  })
  const read = () => {
    const session = root.getStateSnapshot().state.activeSession
    assert.equal(session?.kind, 'disc')
    return session
  }
  const fresh = () => ({ sessionId: read().id, expectedGeneration: root.getStateSnapshot().generation })
  const acknowledge = () => {
    const { background, ...projection } = materializeDiscProject(read().project)
    void background
    assert.equal(root.acknowledgeDiscHistoryProjection({ ...fresh(), projection }), 'committed')
  }
  const initial = read()
  assert.equal(root.commitDiscBackgroundCompound({ sessionId: initial.id, expectedRevision: initial.revision,
    operation: { kind: 'visibility', enabled: false, scale: 1, offset: { x: 0, y: 0 } },
  }, { kind: 'preset', fields: {}, guidedLayout }), 'committed')
  const applied = read()
  const layout = { enabled: true, scale: 1, x: 48, y: 25 }
  const reset = { kind: 'reset-title-artwork-layout' as const, layout }
  const beforeReset = root.getStateSnapshot()
  assert.equal(root.commitDiscEditorDocumentEdit({ ...fresh(), ...reset, layout: { ...layout, enabled: false } }), 'invalid')
  assert.equal(root.getStateSnapshot(), beforeReset)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...fresh(), ...reset }), 'committed')
  const ready = read()
  assert.equal(ready.revision, applied.revision + 1)
  assert.deepEqual(ready.project.titleArtwork, { ...applied.project.titleArtwork, layout })
  assert.equal(materializeDiscProject(ready.project).titleArtwork?.imageDataUrl, newer.dataUrl)
  assert.equal(materializeDiscProject(ready.project).titleArtwork?.defaultSteamLogo?.imageDataUrl, newer.dataUrl)
  assert.equal(ready.project.background, applied.project.background)
  assert.deepEqual(root.getStateSnapshot().discHistory?.past, [initial.project, applied.project])
  acknowledge()
  assert.equal(root.commitDiscEditorDocumentEdit({ ...fresh(), ...reset }), 'no-op')
  assert.equal(root.stepDiscDocumentHistory({ ...fresh(), direction: 'undo' }), 'committed')
  assert.equal(read().project, applied.project)
  acknowledge()
  assert.equal(root.stepDiscDocumentHistory({ ...fresh(), direction: 'undo' }), 'committed')
  assert.equal(read().project, initial.project)
  acknowledge()
  assert.equal(root.stepDiscDocumentHistory({ ...fresh(), direction: 'redo' }), 'committed')
  assert.equal(read().project, applied.project)
  acknowledge()
  assert.equal(root.stepDiscDocumentHistory({ ...fresh(), direction: 'redo' }), 'committed')
  assert.equal(read().project, ready.project)
})

test('Game text edits reject cross-field layout and guided writes and stale work atomically', () => {
  const { root, read, preset: before, basis, acknowledge } = setup()
  const source = basis()
  const edit = { ...source, kind: 'game-text-field' as const, field: 'developer' as const, value: 'Archive', completeSlot: false }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, completeSlot: true }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, field: 'ratingValue' }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, field: 'releaseDate', textLayout: before.project.discText!.layout!.title as DiscTextLayoutSettings['title'] }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  assert.equal(acknowledge(), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'no-op')
  assert.equal(read().project.metadata?.developer, 'Archive')
  assert.equal(read().project.discText, before.project.discText)
  assert.equal(read().project.game, before.project.game)
})

test('printed visibility rejects unrelated fitted geometry and preserves pinned content and earlier Undo', () => {
  const { root, read, preset, basis, acknowledge, snapshot } = setup()
  const edit = { ...basis(), kind: 'text-visibility' as const, key: 'developer' as const, enabled: true, completeSlot: false }
  const fittedLayout = preset.project.discText!.layout!.title as DiscTextLayoutSettings['title']
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, fittedLayout }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, completeSlot: true }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, key: 'title', enabled: false, fittedLayout }), 'invalid')
  assert.equal(read(), preset)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  assert.equal(preset.project.discText?.settings?.developer, false)
  assert.equal(read().project.discText?.settings?.developer, true)
  assert.equal(read().project.discText?.layout, preset.project.discText?.layout)
  assert.equal(read().project.background, preset.project.background)
  assert.equal(snapshot().discHistory?.past.at(-1), preset.project)
  assert.equal(acknowledge(), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'no-op')
  assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'undo' }), 'committed')
  assert.equal(read().project, preset.project)
})

test('a keyed text content edit pins the other text and rejects misplaced or stale writes', () => {
  const { root, read, preset, basis, acknowledge } = setup()
  const edit = { ...basis(), kind: 'text-content' as const, key: 'customNote' as const,
    value: 'Archive', html: '<b>Archive</b>', completeSlot: false }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, source: 'manual' }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, key: 'title' }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, completeSlot: true }), 'invalid')
  assert.equal(read(), preset)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  const changed = read().project.discText!
  assert.equal(changed.values?.customNote, 'Archive')
  assert.equal(changed.htmlSources?.customNote, '<b>Archive</b>')
  assert.equal(changed.valueSources, preset.project.discText?.valueSources)
  assert.equal(changed.layout, preset.project.discText?.layout)
  assert.equal(preset.project.discText?.values?.customNote, '')
  assert.equal(acknowledge(), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis(), html: null }), 'committed')
  assert.deepEqual(read().project.discText?.htmlSources, {})
  assert.equal(changed.htmlSources?.customNote, '<b>Archive</b>')
})

test('turning off legacy formatted text preserves other Markdown and makes its metadata binding explicit', () => {
  const saved = createBlankDiscSavedProject()
  saved.discText!.valueSources = {}
  saved.discText!.markdownSources = { title: '**Legacy title**', copyright: '*Studio*' }
  const session = createLoadedProjectSession({ sessionId: 'legacy', project: saved,
    currentPath: 'legacy.json', persistenceFormat: 'legacy-json' }).activeSession
  assert.equal(session?.kind, 'disc')
  const next = replaceCapturedDiscPrintedText(session.project, {
    kind: 'text-content', key: 'title', value: '', source: 'metadata', html: null, completeSlot: false,
  })
  assert.equal(next.discText?.valueSources?.title, 'metadata')
  assert.deepEqual(next.discText?.markdownSources, { copyright: '*Studio*' })
  assert.equal(session.project.discText?.markdownSources?.title, '**Legacy title**')
})

test('a stale compatibility capture cannot replace authored Disc content or clear earlier Undo', () => {
  const { root, read, preset, basis, legacy, acknowledge, snapshot } = setup()
  const previous = legacy()
  const edit = { kind: 'text-content' as const, key: 'customNote' as const,
    value: 'Archive note', html: '<b>Archive</b> note', completeSlot: false }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'committed')
  assert.equal(acknowledge(), 'no-op')
  const authored = read()
  const saved = materializeDiscProject(preset.project)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: authored.id, legacy: previous }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: authored.id, kind: 'disc', project: saved }), 'invalid')
  assert.equal(synchronizeActiveProjectContent(snapshot().state, {
    sessionId: authored.id, kind: 'disc', project: saved,
  }), snapshot().state)
  const legacyText = { ...previous.discText }
  delete legacyText.values
  delete legacyText.titleValue
  delete legacyText.htmlSources
  delete legacyText.markdownSources
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: authored.id, legacy: { ...previous, discText: legacyText } }), 'no-op')
  assert.equal(read().project.discText?.values?.customNote, 'Archive note')
  assert.equal(snapshot().discHistory?.past.at(-1), preset.project)
  assert.equal(read(), authored)
})

test('a printed style edit retains the pinned layout and history and rejects stale mirrors', () => {
  const { root, read, basis, legacy, acknowledge, snapshot } = setup()
  const prior = read()
  const stale = legacy()
  const saved = materializeDiscProject(prior.project)
  const style = createDiscTextContentSelector()(saved.discText).styles.title
  const edit = { kind: 'text-appearance' as const, key: 'title' as const, ...basis(),
    fittedLayout: saved.discText!.layout!.title as DiscTextLayoutSettings['title'],
    style: { ...style, color: '#aabbcc' } }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, fittedLayout: { ...edit.fittedLayout, x: NaN } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, style: { ...style, color: 'invalid' } }), 'invalid')
  assert.equal(read(), prior)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  const accepted = read()
  assert.equal(accepted.project.discText?.styles?.title?.color, '#aabbcc')
  assert.equal(accepted.project.discText?.layout, prior.project.discText?.layout)
  assert.equal(accepted.project.discText?.styles?.copyright, prior.project.discText?.styles?.copyright)
  assert.equal(accepted.project.editor, prior.project.editor)
  assert.equal(acknowledge(), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'no-op')
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: prior.id, legacy: stale }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: prior.id, kind: 'disc', project: saved }), 'invalid')
  assert.equal(read(), accepted)
  assert.equal(snapshot().discHistory?.past.at(-1), prior.project)
  assert.equal(root.stepDiscDocumentHistory({ ...basis(), direction: 'undo' }), 'committed')
  assert.equal(read().project, prior.project)
})

test('the Disc content view normalizes legacy sources and reuses unaffected text across revisions', () => {
  const select = createDiscTextContentSelector()
  const project = createBlankDiscSavedProject()
  const base = { ...project.discText, markdownSources: { customNote: '**Archive**' } }
  const initial = select(base)
  assert.match(initial.htmlSources.customNote!, /<(strong|b)>Archive<\//)
  const fitted = select({ ...base, layout: {} })
  assert.equal(fitted.settings, initial.settings)
  assert.equal(fitted.valueSources, initial.valueSources)
  assert.equal(fitted.values, initial.values)
  assert.equal(fitted.htmlSources, initial.htmlSources)
  const renamed = select({ ...base, titleValue: 'Second edition' })
  assert.equal(renamed.titleValue, 'Second edition')
  assert.equal(renamed.values, initial.values)
  assert.equal(initial.titleValue, '')
})

for (const field of ['settings', 'valueSources', 'layout'] as const) {
  test('a delayed Disc compatibility write cannot replace accepted ' + field, () => {
    const { root, read, basis, acknowledge, snapshot } = setup()
    const initial = read()
    const edit = field === 'layout'
      ? { kind: 'text-appearance' as const, key: 'title' as const,
          fittedLayout: { ...initial.project.discText!.layout!.title as DiscTextLayoutSettings['title'], x: 23 } }
      : field === 'settings'
      ? { kind: 'text-visibility' as const, key: 'developer' as const, enabled: true, completeSlot: false }
      : { kind: 'text-content' as const, key: 'developer' as const, value: 'Archive', source: 'manual' as const, html: null, completeSlot: false }
    assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), ...edit }), 'committed')
    acknowledge()
    const accepted = read()
    const saved = materializeDiscProject(accepted.project)
    const stale = { ...saved, discText: { ...saved.discText, [field]: initial.project.discText![field] } }
    const { background, ...echo } = stale
    assert.ok(background)
    assert.equal(root.synchronizeDiscLegacyProject({ sessionId: accepted.id, legacy: echo }), 'invalid')
    assert.equal(root.synchronizeCurrentProject({ sessionId: accepted.id, kind: 'disc', project: stale }), 'invalid')
    assert.equal(read(), accepted)
    assert.equal(snapshot().discHistory?.past.at(-1), initial.project)
    delete echo.discText![field]
    assert.equal(root.synchronizeDiscLegacyProject({ sessionId: accepted.id, legacy: echo }), 'no-op')
    assert.equal(read(), accepted)
  })
}

test('sparse Disc bindings infer legacy manual content and preserve explicit choices', () => {
  const select = createDiscTextContentSelector()
  const p = createBlankDiscSavedProject()
  const metadata = { ...p.metadata!, developer: 'Game Studio' }
  const text = { settings: { developer: true }, valueSources: { title: 'manual' as const }, values: { developer: 'Old studio' } }
  const first = select(text, undefined, metadata)
  assert.equal(first.settings.developer, true)
  assert.equal(first.valueSources.developer, 'manual')
  assert.equal(first.valueSources.title, 'manual')
  const matched = select(text, undefined, { ...metadata, developer: 'Old studio' })
  assert.equal(matched.valueSources.developer, 'metadata')
  assert.equal(matched.settings, first.settings)
})

test('Disc geometry keeps complete accepted coordinates and resolves sparse legacy leaves', () => {
  const template = getSelectedDiscTemplate(createDefaultDiscTemplateState())
  const saved = createBlankDiscSavedProject().discText!.layout!
  const complete = readCommittedDiscTextLayout(saved, 'top', template)
  assert.equal(complete, saved)
  const sparse = readCommittedDiscTextLayout({ title: { x: 0, y: 83.625 }, copyright: { arcDegrees: 81 } }, 'top', template)
  assert.equal(sparse.title.x, 0)
  assert.equal(sparse.title.y, 83.625)
  assert.equal(sparse.copyright.arcDegrees, 81)
  assert.equal(sparse.copyright.mode, 'curved')
  assert.equal(sparse.developer.fontSizePt, complete.developer.fontSizePt)
})

for (const field of ['title', 'developer'] as const) {
  test('a delayed metadata capture cannot undo an accepted ' + field + ' edit', () => {
    const { root, read, basis, acknowledge, snapshot } = setup()
    const initial = read()
    const old = materializeDiscProject(initial.project)
    assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'game-text-field', field, value: 'Archive',
      completeSlot: false }), 'committed')
    acknowledge()
    const accepted = read()
    const { background, ...echo } = old
    assert.ok(background)
    assert.equal(root.synchronizeDiscLegacyProject({ sessionId: accepted.id, legacy: echo }), 'invalid')
    assert.equal(root.synchronizeCurrentProject({ sessionId: accepted.id, kind: 'disc', project: old }), 'invalid')
    assert.equal(read(), accepted)
    assert.equal(snapshot().discHistory?.past.at(-1), initial.project)
  })
}


test('technical edits preserve pinned artwork, reject stale projections and require unique repeated IDs', () => {
  const { root, read, basis, snapshot } = setup()
  const before = read()
  const original = materializeDiscProject(before.project)
  const asset = { ...createDefaultProjectTechnicalMarkAsset('audio'), id: 'repeat', source: 'custom' as const,
    customImageDataUrl: 'data:image/png;base64,AA==', customImageSize: { width: 8, height: 4 } }
  const marks: ProjectTechnicalMarks = { values: ['audio'], assets: { audio: createDefaultProjectTechnicalMarkAsset('audio') },
    additionalAssets: { audio: [asset] } }
  const commit = (marks: ProjectTechnicalMarks) => root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'technical-marks', marks })
  assert.equal(commit(marks), 'committed')
  const first = read()
  const getAsset = () => read().project.technicalMarks!.additionalAssets!.audio![0]
  const handle = ProjectArtworkReference.forProperty(getAsset(), 'customImageDataUrl')
  assert.ok(handle)
  const pin = pinDiscSaveRevision(first)
  assert.equal(commit(marks), 'no-op')
  const duplicate = { ...marks, additionalAssets: { audio: [asset, asset] } }
  assert.equal(commit(duplicate), 'invalid')
  const renamed = { ...marks, additionalAssets: { audio: [{ ...asset, label: 'Second Audio' }] } }
  assert.equal(commit(renamed), 'committed')
  assert.equal(ProjectArtworkReference.forProperty(getAsset(), 'customImageDataUrl'), handle)
  assert.equal(projectPinnedDiscSave(pin).technicalMarks!.additionalAssets!.audio![0].label, asset.label)
  const { background, ...old } = original
  assert.ok(background)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: first.id, legacy: old }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: first.id, kind: 'disc', project: original }), 'invalid')
  assert.equal(read().project.background, before.project.background)
  assert.equal(snapshot().discHistory?.past.at(-1), first.project)
})


for (const route of ['full', 'partial']) {
  test('a stale ' + route + ' Disc rating echo cannot clear an accepted custom image or prior Undo', () => {
    const { root, read, basis, acknowledge, snapshot } = setup()
    const before = read()
    const old = materializeDiscProject(before.project)
    const badge = old.ratingBadge!
    const url = 'data:image/png;base64,AA=='
    assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'rating-appearance',
      change: { kind: 'upload', url, size: { width: 2, height: 3 } },
      layout: { ...badge.layout, enabled: true }, uskLayout: badge.uskBadge.layout, completeSlot: false }), 'committed')
    acknowledge()
    const accepted = read()
    assert.equal(accepted.project.ratingBadge?.customImageDataUrl, url)
    const { background, ...legacy } = old
    assert.ok(background)
    const result = route === 'full' ? root.synchronizeCurrentProject({ sessionId: before.id, kind: 'disc', project: old }) :
      root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy })
    assert.equal(result, 'invalid')
    assert.equal(read(), accepted)
    assert.equal(snapshot().discHistory?.past.at(-1), before.project)
  })
}


test('media source and layout preserve the pinned alpha image and reject both stale capture routes', () => {
  const { root, read, basis, snapshot } = setup()
  const before = read()
  const original = materializeDiscProject(before.project)
  const mark = { ...original.mediaMark!, value: 'dvdRom' as const, source: 'custom' as const,
    layout: { ...original.mediaMark!.layout, enabled: true }, customImageDataUrl: 'data:image/png;base64,AA==',
    customImageSize: { width: 8, height: 5, contentBounds: { x: 2, y: 1, width: 4, height: 3 } } }
  const edit = { kind: 'media-mark' as const, mark, completeSlot: false }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'committed')
  const first = read()
  const pin = pinDiscSaveRevision(first)
  const handle = ProjectArtworkReference.forProperty(first.project.mediaMark!, 'customImageDataUrl')
  assert.ok(handle)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis(), mark: { ...mark, layout: { ...mark.layout, x: 31 } } }), 'committed')
  const moved = read()
  assert.equal(ProjectArtworkReference.forProperty(moved.project.mediaMark!, 'customImageDataUrl'), handle)
  assert.equal(moved.project.platformMarks, first.project.platformMarks)
  assert.deepEqual(projectPinnedDiscSave(pin).mediaMark, mark)
  const { background, ...legacy } = original
  assert.ok(background)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'disc', project: original }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis(), mark: { ...mark, theme: 'unrecognized' } }), 'invalid')
  assert.equal(read(), moved)
  assert.equal(snapshot().discHistory?.past.at(-1), first.project)
})


test('platform inference and source ownership reject stale echoes and retain the pinned PC image', () => {
  const { root, read, basis, snapshot } = setup()
  const before = read()
  const original = materializeDiscProject(before.project)
  const pc = { source: 'custom' as const, theme: 'light' as const, customImageDataUrl: 'data:image/png;base64,AA==',
    customImageSize: { width: 8, height: 4 }, layout: { enabled: true, x: 20, y: 70, scale: 1 } }
  const marks = { values: ['pc' as const], assets: { pc }, inference: { source: 'manual' as const, status: 'manual' as const,
    steamAppId: null, values: ['pc' as const], message: 'Manual PC' } }
  const edit = { kind: 'platform-marks' as const, completeSlot: false, marks }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis() }), 'committed')
  const first = read()
  const pin = pinDiscSaveRevision(first)
  const handle = ProjectArtworkReference.forProperty(first.project.platformMarks!.assets.pc!, 'customImageDataUrl')
  assert.ok(handle)
  const moved = { ...marks, assets: { pc: { ...pc, layout: { ...pc.layout, x: 24 } } } }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis(), marks: moved }), 'committed')
  assert.equal(ProjectArtworkReference.forProperty(read().project.platformMarks!.assets.pc!, 'customImageDataUrl'), handle)
  assert.deepEqual(projectPinnedDiscSave(pin).platformMarks, marks)
  const { background, ...legacy } = original
  assert.ok(background)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'disc', project: original }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, ...basis(), marks: { ...marks, values: ['pc','pc'] } }), 'invalid')
  assert.equal(snapshot().discHistory?.past.at(-1), first.project)
})

test('Disc company logos retain the pinned repeat and alpha image when renamed or rejected', () => {
  const { root, read, basis, snapshot } = setup()
  const before = read()
  const old = materializeDiscProject(before.project)
  const first = addAdditionalLogoAsset(old.logoAssets as ProjectLogoAssets, 'publisher')
  const slot = first.additionalPublisherLogos[0]
  const logos = { ...first, additionalPublisherLogos: [{ ...slot, imageDataUrl: 'data:image/png;base64,AA==',
    imageSize: { width: 8, height: 5, contentBounds: { x: 2, y: 1, width: 4, height: 3 } } }] }
  const edit = (value: ProjectLogoAssets) => root.commitDiscEditorDocumentEdit({
    ...basis(), kind: 'company-logos', logos: value, completeRole: false,
  })
  assert.equal(edit(logos), 'committed')
  const firstHead = read()
  const pin = pinDiscSaveRevision(firstHead)
  const reference = () => ProjectArtworkReference.forProperty(read().project.logoAssets!.additionalPublisherLogos![0], 'imageDataUrl')
  const handle = reference()
  assert.ok(handle)
  assert.equal(edit(updateAdditionalLogoAssetLabel(logos, 'publisher', slot.id, 'Second publisher')), 'committed')
  assert.equal(reference(), handle)
  assert.deepEqual(projectPinnedDiscSave(pin).logoAssets, logos)
  const repeated = logos.additionalPublisherLogos[0]
  assert.equal(edit({ ...logos, additionalPublisherLogos: [repeated, repeated] }), 'invalid')
  const { background, ...legacy } = old
  assert.ok(background)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'disc', project: old }), 'invalid')
  assert.equal(snapshot().discHistory?.past.at(-1), firstHead.project)
})

test('only the rendered active document can acknowledge a pending Guided change', () => {
  const { root, read, basis, snapshot } = setup()
  const before = read()
  assert.equal(root.commitDiscEditorDocumentEdit({ ...basis(), kind: 'edit-guided-slot',
    slotId: 'disc:guided:game-title:primary', action: 'omit' }), 'committed')
  const current = read()
  assert.equal(snapshot().discHistoryProjectionPending, true)
  assert.equal(root.acknowledgeDiscDocumentRender({ ...basis(), project: before.project }), 'stale')
  assert.equal(root.acknowledgeDiscDocumentRender({ ...basis(), expectedGeneration: basis().expectedGeneration - 1, project: current.project }), 'stale')
  assert.equal(snapshot().discHistoryProjectionPending, true)
  assert.equal(root.acknowledgeDiscDocumentRender({ ...basis(), project: current.project }), 'committed')
  assert.equal(read().project, current.project)
  assert.equal(root.acknowledgeDiscDocumentRender({ ...basis(), project: current.project }), 'no-op')
})
