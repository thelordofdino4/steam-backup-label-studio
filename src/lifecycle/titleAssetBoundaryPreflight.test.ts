import assert from 'node:assert/strict'
import test from 'node:test'
import { makeDiscSteamPngFixtures } from '../app/testing/discSteamPngFixtures.mjs'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { createCanonicalProjectComparisonValue } from './canonicalProject.ts'
import { createLoadedProjectSession, pinDiscSaveRevision, projectPinnedDiscSave, synchronizeActiveProjectContent } from './projectSession.ts'
import { createProjectPackageCapturePlan, locateProjectPackageCaptures } from '../package/projectPackageCapturePlan.ts'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createEmbeddedProjectImageAssetProvenance } from '../project/projectAssetStatus.ts'
import { createDefaultCaseInsertImageSlot } from '../caseInsert/defaults.ts'
import { createProjectPackageWriteProjection } from '../package/projectPackageWriteProjection.ts'
import { loadImage } from '../export/canvasImage.ts'
import { captureNormalizedProjectSnapshot, projectContentsAreSemanticallyEqual } from './canonicalProject.ts'

test('a Disc Title layout edit reuses both artwork references and never serializes either payload in its comparison', () => {
  const saved = createBlankDiscSavedProject()
  const { newer: png } = makeDiscSteamPngFixtures(3, 7)
  const activeAsset = {
    imageDataUrl: png.dataUrl, sourceLabel: 'Synthetic title',
    imageSize: { width: png.width, height: png.height, contentBounds: png.bounds },
    steamArtworkAssetId: 'fixture-logo',
  }
  saved.titleArtwork = {
    ...activeAsset, source: 'steam',
    layout: { enabled: true, x: 0, y: 20, scale: 1 },
    defaultSteamLogo: activeAsset,
  }
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'title-preflight', project: saved,
      currentPath: 'synthetic-title.sbls', persistenceFormat: 'sbls-package-v1',
    }),
  })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'disc')
  assert.ok(before.project.titleArtwork)
  const pin = pinDiscSaveRevision(before)
  const comparison = createCanonicalProjectComparisonValue(before.project)
  const reference = ProjectArtworkReference.forProperty(before.project.titleArtwork, 'imageDataUrl')
  assert.ok(reference)
  assert.ok(before.project.titleArtwork.defaultSteamLogo)
  assert.equal(ProjectArtworkReference.forProperty(before.project.titleArtwork.defaultSteamLogo, 'imageDataUrl'), reference)
  assert.ok(!comparison.includes(png.dataUrl))
  assert.equal(root.commitDiscEditorDocumentEdit({
    kind: 'title-artwork', sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation,
    change: { kind: 'layout' }, layout: { ...before.project.titleArtwork.layout!, scale: 1.25 }, completeSlot: false,
  }), 'committed')
  const after = root.getLifecycleState().activeSession
  assert.ok(after?.kind === 'disc')
  assert.equal(after.revision, before.revision + 1)
  const result = createCanonicalProjectComparisonValue(after.project)
  assert.notEqual(result, comparison)
  assert.ok(!result.includes(png.dataUrl))
  assert.ok(after.project.titleArtwork?.defaultSteamLogo)
  assert.equal(ProjectArtworkReference.forProperty(after.project.titleArtwork, 'imageDataUrl'), reference)
  assert.equal(ProjectArtworkReference.forProperty(after.project.titleArtwork.defaultSteamLogo, 'imageDataUrl'), reference)
  const oldPortable = projectPinnedDiscSave(pin)
  assert.equal(oldPortable.titleArtwork?.layout?.scale, 1)
  assert.equal(oldPortable.titleArtwork?.imageDataUrl, png.dataUrl)
  assert.equal(oldPortable.titleArtwork?.defaultSteamLogo?.imageDataUrl, png.dataUrl)
  assert.equal(Object.getOwnPropertyDescriptor(oldPortable.titleArtwork!, 'imageDataUrl')?.value, png.dataUrl)
  assert.deepEqual(oldPortable.titleArtwork?.imageSize?.contentBounds, png.bounds)
  assert.deepEqual(createProjectPackageCapturePlan(oldPortable).captures.filter(item => item.ownerId.startsWith('disc.title.')),
    ['disc.title.current', 'disc.title.default'].map(ownerId => ({ ownerId, decision: {kind: 'project-owned-data-url'} })))
})

test('Disc custom game logo replacement preserves its original Steam image and prior save pin', () => {
  const saved = createBlankDiscSavedProject()
  const { older, newer } = makeDiscSteamPngFixtures(3, 7)
  const remembered = {
    imageDataUrl: older.dataUrl, sourceLabel: 'Original Steam game logo', steamArtworkAssetId: 'steam-title',
    imageSize: { width: older.width, height: older.height, contentBounds: older.bounds },
  }
  const layout = { enabled: true, x: 50, y: 25, scale: 1 }
  saved.titleArtwork = { ...remembered, source: 'steam', layout, defaultSteamLogo: remembered }
  const root = createApplicationLifecycleCompositionRoot({
    discHistoryLimit: 4,
    initialState: createLoadedProjectSession({ sessionId: 'title-source', project: saved,
      currentPath: 'title.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const session = () => {
    const current = root.getLifecycleState().activeSession
    assert.ok(current?.kind === 'disc')
    return current
  }
  const before = session()
  const pinned = pinDiscSaveRevision(before)
  const update = { kind: 'title-artwork' as const, sessionId: before.id, layout, completeSlot: false,
    expectedGeneration: root.getStateSnapshot().generation }
  const image = { kind: 'upload' as const, url: newer.dataUrl, size: { width: newer.width, height: newer.height, contentBounds: newer.bounds } }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...update, change: { ...image, url: 'unaccepted' } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...update, layout: { ...layout, scale: 0 }, change: image }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...update, expectedGeneration: update.expectedGeneration - 1, change: image }), 'stale')
  assert.equal(session(), before)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...update, change: image }), 'committed')
  const changed = session()
  assert.equal(changed.project.titleArtwork?.defaultSteamLogo, before.project.titleArtwork?.defaultSteamLogo)
  assert.equal(changed.project.background, before.project.background)
  assert.equal(changed.project.discText, before.project.discText)
  assert.deepEqual(changed.project.titleArtwork?.imageSize?.contentBounds, newer.bounds)
  assert.equal(projectPinnedDiscSave(pinned).titleArtwork?.imageDataUrl, older.dataUrl)
  const { background, ...legacy } = projectPinnedDiscSave(pinDiscSaveRevision(changed))
  assert.ok(background)
  assert.equal(root.acknowledgeDiscHistoryProjection({ sessionId: changed.id, expectedGeneration: root.getStateSnapshot().generation, projection: legacy }), 'no-op')
  const oldProject = projectPinnedDiscSave(pinned)
  const { background: previousBackground, ...oldLegacy } = oldProject
  assert.ok(previousBackground)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: changed.id, legacy: oldLegacy }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: changed.id, kind: 'disc', project: oldProject }), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), { sessionId: changed.id, kind: 'disc', project: oldProject }), root.getLifecycleState())
  assert.equal(session(), changed)
  assert.equal(root.getStateSnapshot().discHistory?.past.length, 1)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...update, expectedGeneration: root.getStateSnapshot().generation, change: { kind: 'restore' } }), 'committed')
  assert.deepEqual(projectPinnedDiscSave(pinDiscSaveRevision(session())).titleArtwork, saved.titleArtwork)
  assert.equal(root.getStateSnapshot().discHistory?.past.length, 2)
})

test('Case artwork roles deduplicate by exact source, retain prior references, and preserve portable capture', () => {
  const saved = createBlankJewelCaseSavedProject('Synthetic Case')
  const { newer: png } = makeDiscSteamPngFixtures(3, 7)
  const slot = createDefaultCaseInsertImageSlot('fixture', 'Synthetic art')
  for (const surface of [saved.caseInsert.templates.cover, saved.caseInsert.templates.tray,
    saved.caseInsert.spine.left, saved.caseInsert.spine.right]) {
    surface.artworkSlots = [{ ...slot, imageDataUrl: png.dataUrl }]
    surface.logoSlots = [{ ...slot, imageDataUrl: png.dataUrl }]
    surface.markSlots = [{ ...slot, imageDataUrl: png.dataUrl }]
  }
  const before = captureNormalizedProjectSnapshot(saved)
  assert.equal(before.projectType, 'caseInsert')
  const reference = ProjectArtworkReference.forProperty(before.caseInsert.templates.cover.artworkSlots[0]!, 'imageDataUrl')
  assert.ok(reference)
  const edited = structuredClone(saved)
  edited.caseInsert.templates.cover.artworkSlots[0]!.enabled = !slot.enabled
  const after = captureNormalizedProjectSnapshot(edited, before)
  assert.equal(after.projectType, 'caseInsert')
  assert.equal(projectContentsAreSemanticallyEqual(before, after), false)
  assert.ok(!createCanonicalProjectComparisonValue(after).includes(png.dataUrl))
  const materialized = structuredClone(after) as typeof saved
  assert.deepEqual(materialized.caseInsert, edited.caseInsert)
  const located = locateProjectPackageCaptures(after as unknown as typeof saved)
  const projectAssets = located.filter(entry => entry.capture.decision.kind === 'project-owned-data-url')
  assert.equal(projectAssets.length, 12)
  for (const { container, key } of projectAssets) {
    assert.ok(container)
    assert.equal(ProjectArtworkReference.forProperty(container, key), reference)
  }
  const transport = createProjectPackageWriteProjection(materialized, createProjectPackageCapturePlan(materialized))
  assert.deepEqual(transport.dataUrls, [png.dataUrl])
  assert.ok(!transport.projectJson.includes(png.dataUrl))
})

test('Case screenshot edits preserve slot identity, reject stale writes and share repeated image bytes', () => {
  const parsed = createBlankJewelCaseSavedProject('Portable slots')
  const { older, newer } = makeDiscSteamPngFixtures(8, 9)
  const makeSlot = (id: string, png: typeof newer) => ({
    ...createDefaultCaseInsertImageSlot(id, 'Still', { enabled: true }), imageDataUrl: png.dataUrl,
    imageSource: createEmbeddedProjectImageAssetProvenance('Still'),
    imageSize: { width: png.width, height: png.height, contentBounds: png.bounds },
  })
  parsed.caseInsert.templates.tray.artworkSlots = [makeSlot('tray-artwork-1', older), makeSlot('tray-artwork-2', newer)]
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'screenshots', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: parsed,
  }), caseHistoryLimit: 4 })
  const head = () => {
    const current = root.getLifecycleState().activeSession
    assert.ok(current?.kind === 'caseInsert')
    return current
  }
  const original = head(), originalTray = original.project.caseInsert.templates.tray
  const basis = { sessionId: original.id, expectedRevision: original.revision, pane: 'tray' as const }
  assert.equal(root.commitCaseArtworkGroup({ ...basis, group: originalTray }), 'no-op')
  assert.equal(root.commitCaseArtworkGroup({ ...basis, group: { ...originalTray, artworkSlots: [null as never] } }), 'invalid')
  assert.equal(head(), original)
  assert.equal(root.commitCaseArtworkGroup({ ...basis, group: { ...originalTray, additionalArtworkEnabled: !originalTray.additionalArtworkEnabled } }), 'committed')
  const toggled = head(), tray = toggled.project.caseInsert.templates.tray
  assert.equal(tray.artworkSlots, originalTray.artworkSlots)
  assert.equal(toggled.project.caseInsert.templates.cover, original.project.caseInsert.templates.cover)
  assert.equal(root.commitCaseArtworkGroup({ ...basis, group: originalTray }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: original.id, kind: 'caseInsert', project: parsed }), 'invalid')

  const upload = makeSlot('tray-artwork-3', newer)
  assert.equal(root.commitCaseArtworkGroup({ ...basis, expectedRevision: toggled.revision,
    group: { ...tray, artworkSlots: [...tray.artworkSlots, upload] } }), 'committed')
  const after = head().project.caseInsert.templates.tray.artworkSlots
  assert.equal(after[0], originalTray.artworkSlots[0])
  assert.equal(after[1], originalTray.artworkSlots[1])
  assert.equal(ProjectArtworkReference.forProperty(after[2]!, 'imageDataUrl'), ProjectArtworkReference.forProperty(after[1]!, 'imageDataUrl'))
  upload.label = 'Mutated after commit'
  assert.equal(after[2]!.label, 'Still')
})

test('Case primary artwork retains both Steam references through edits and rejects stale projections', () => {
  const saved = createBlankJewelCaseSavedProject('Primary artwork')
  const { older, newer } = makeDiscSteamPngFixtures(1, 2)
  const title = saved.caseInsert.templates.cover.titleArtwork
  title.imageDataUrl = older.dataUrl
  title.imageSource = createEmbeddedProjectImageAssetProvenance('Fixture')
  title.imageSize = { width: older.width, height: older.height, contentBounds: older.bounds }
  title.defaultSteamLogo = { steamArtworkAssetId: 'fixture-logo', sourceLabel: 'Fixture', sourceUrl: null,
    imageDataUrl: older.dataUrl, imageSize: structuredClone(title.imageSize) }
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'primary-artwork', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const head = () => {
    const current = root.getLifecycleState().activeSession
    assert.ok(current?.kind === 'caseInsert')
    return current
  }
  const before = head(), cover = before.project.caseInsert.templates.cover
  const basis = { sessionId: before.id, expectedRevision: before.revision, pane: 'cover' as const, key: 'titleArtwork' as const }
  const ref = ProjectArtworkReference.forProperty(cover.titleArtwork, 'imageDataUrl')
  assert.ok(ref)
  assert.equal(root.commitCasePrimaryArtwork({ ...basis, slot: cover.titleArtwork }), 'no-op')
  assert.equal(root.commitCasePrimaryArtwork({ ...basis, slot: { ...cover.titleArtwork, id: 'wrong' } }), 'invalid')
  assert.equal(head(), before)
  const replacement = { ...title, imageDataUrl: newer.dataUrl, imageSize: { width: newer.width, height: newer.height, contentBounds: { ...newer.bounds } } }
  assert.equal(root.commitCasePrimaryArtwork({ ...basis, slot: replacement }), 'committed')
  const next = head().project.caseInsert.templates.cover
  assert.notEqual(ProjectArtworkReference.forProperty(next.titleArtwork, 'imageDataUrl'), ref)
  assert.equal(ProjectArtworkReference.forProperty(next.titleArtwork.defaultSteamLogo!, 'imageDataUrl'), ref)
  assert.equal(next.background, cover.background)
  assert.equal(next.artworkSlots, cover.artworkSlots)
  replacement.imageSize.contentBounds.x++
  assert.deepEqual(next.titleArtwork.imageSize?.contentBounds, newer.bounds)
  assert.equal(cover.titleArtwork.imageDataUrl, older.dataUrl)
  assert.equal(root.commitCasePrimaryArtwork({ ...basis, slot: cover.titleArtwork }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('mirrored spine artwork validates both sides before publishing and shares the uploaded asset', () => {
  const saved = createBlankJewelCaseSavedProject('Mirrored spine artwork')
  const { newer: png } = makeDiscSteamPngFixtures(2, 3)
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'spine-art', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const head = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const initial = head(), spine = initial.project.caseInsert.spine
  const group = (side: 'left' | 'right') => ({ additionalArtworkEnabled: true, artworkSlots: [{
    ...createDefaultCaseInsertImageSlot(side + '-spine-artwork-1', 'Pair', { enabled: true }),
    imageDataUrl: png.dataUrl, imageSource: createEmbeddedProjectImageAssetProvenance('Pair'),
    imageSize: { width: png.width, height: png.height, contentBounds: { ...png.bounds } },
  }] })
  const left = group('left'), right = group('right')
  const basis = { sessionId: initial.id, expectedRevision: initial.revision, side: 'left' as const }
  assert.equal(root.commitCaseSpineArtwork({ ...basis, groups: { left } }), 'invalid')
  assert.equal(root.commitCaseSpineArtwork({ ...basis, groups: { left, right: { ...right, artworkSlots: [null as never] } } }), 'invalid')
  assert.equal(head(), initial)
  assert.equal(root.commitCaseSpineArtwork({ ...basis, groups: { left, right } }), 'committed')
  const next = head()
  const slots = ['left', 'right'].map(side => next.project.caseInsert.spine[side as 'left' | 'right'].artworkSlots[0]!)
  const reference = ProjectArtworkReference.forProperty(slots[0]!, 'imageDataUrl')
  assert.ok(reference)
  assert.equal(ProjectArtworkReference.forProperty(slots[1]!, 'imageDataUrl'), reference)
  assert.notEqual(slots[0]!.id, slots[1]!.id)
  left.artworkSlots[0]!.imageSize.contentBounds.x++
  assert.deepEqual(slots[0]!.imageSize?.contentBounds, png.bounds)
  assert.equal(next.project.caseInsert.spine.left.title, spine.left.title)
  assert.equal(next.project.caseInsert.templates, initial.project.caseInsert.templates)
  assert.equal(root.commitCaseSpineArtwork({ ...basis, groups: { left, right } }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: initial.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('spine primary logo replacement validates the pair and retains one portable Steam default', () => {
  const saved = createBlankJewelCaseSavedProject('Spine logo pair')
  const { older, newer } = makeDiscSteamPngFixtures(2, 3)
  const size = (png: typeof older) => ({ width: png.width, height: png.height, contentBounds: { ...png.bounds } })
  for (const side of ['left', 'right'] as const) {
    const slot = saved.caseInsert.spine[side].titleArtwork
    slot.imageDataUrl = older.dataUrl
    slot.imageSource = createEmbeddedProjectImageAssetProvenance('Fixture')
    slot.imageSize = size(older)
    slot.defaultSteamLogo = { steamArtworkAssetId: 'original', sourceLabel: 'Original', sourceUrl: null,
      imageDataUrl: older.dataUrl, imageSize: size(older) }
  }
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'paired-logo', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const head = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = head(), spine = before.project.caseInsert.spine
  const basis = { sessionId: before.id, expectedRevision: before.revision, side: 'left' as const, key: 'titleArtwork' as const }
  const replacement = (side: 'left' | 'right') => ({ ...spine[side].titleArtwork, imageDataUrl: newer.dataUrl, imageSize: size(newer) })
  const left = replacement('left'), right = replacement('right')
  assert.equal(root.commitCaseSpineArtwork({ ...basis, slots: { left } }), 'invalid')
  assert.equal(root.commitCaseSpineArtwork({ ...basis, slots: { left, right: left } }), 'invalid')
  assert.equal(head(), before)
  assert.equal(root.commitCaseSpineArtwork({ ...basis, slots: { left, right } }), 'committed')
  const next = head().project.caseInsert.spine
  const uploaded = ProjectArtworkReference.forProperty(next.left.titleArtwork, 'imageDataUrl')
  assert.ok(uploaded)
  assert.equal(ProjectArtworkReference.forProperty(next.right.titleArtwork, 'imageDataUrl'), uploaded)
  for (const side of ['left', 'right'] as const) {
    assert.equal(ProjectArtworkReference.forProperty(next[side].titleArtwork.defaultSteamLogo!, 'imageDataUrl'),
      ProjectArtworkReference.forProperty(spine[side].titleArtwork, 'imageDataUrl'))
    assert.equal(next[side].background, spine[side].background)
    assert.equal(next[side].artworkSlots, spine[side].artworkSlots)
  }
  assert.equal(root.commitCaseSpineArtwork({ ...basis, slots: { left, right } }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('Case template logos reject stale or duplicate slots and share the exact uploaded image', () => {
  const saved = createBlankJewelCaseSavedProject('Company logos')
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'company-logos', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const head = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = head(), { tray } = before.project.caseInsert.templates
  const { newer: image } = makeDiscSteamPngFixtures(1, 2)
  const slot = (id: string, label: string) => ({ ...createDefaultCaseInsertImageSlot(id, label, { enabled: true }),
    imageDataUrl: image.dataUrl, imageSource: createEmbeddedProjectImageAssetProvenance(label),
    imageSize: { width: image.width, height: image.height, contentBounds: { ...image.bounds } } })
  const basis = { sessionId: before.id, expectedRevision: before.revision, pane: 'tray' as const }
  const developer = slot('developer', 'Developer logo'), publisher = slot('publisher', 'Publisher logo')
  assert.equal(root.commitCaseTemplateLogos({ ...basis, slots: [developer, developer] }), 'invalid')
  assert.equal(head(), before)
  assert.equal(root.commitCaseTemplateLogos({ ...basis, slots: [developer, publisher] }), 'committed')
  const next = head().project.caseInsert.templates
  assert.equal(next.cover, before.project.caseInsert.templates.cover)
  assert.equal(next.tray.markSlots, tray.markSlots)
  const [one, two] = next.tray.logoSlots
  const uploaded = ProjectArtworkReference.forProperty(one!, 'imageDataUrl')
  assert.ok(uploaded)
  assert.equal(ProjectArtworkReference.forProperty(two!, 'imageDataUrl'), uploaded)
  developer.imageSize.contentBounds.x++
  assert.deepEqual(one!.imageSize?.contentBounds, image.bounds)
  assert.equal(root.commitCaseTemplateLogos({ ...basis, slots: [] }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('linked spine logo arrays validate together before publishing either side', () => {
  const saved = createBlankJewelCaseSavedProject('Linked company logos')
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'paired-company', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read(), basis = { sessionId: before.id, expectedRevision: before.revision, side: 'left' as const }
  const { newer: png } = makeDiscSteamPngFixtures(1, 2)
  const create = (side: string) => ({ ...createDefaultCaseInsertImageSlot(side + '-spine-logo-1', 'Developer logo', { enabled: true }),
    imageDataUrl: png.dataUrl, imageSource: createEmbeddedProjectImageAssetProvenance('Developer logo'),
    imageSize: { width: png.width, height: png.height, contentBounds: { ...png.bounds } } })
  const left = create('left'), right = create('right')
  assert.equal(root.commitCaseSpineArtwork({ ...basis, logos: { left: [left] } }), 'invalid')
  assert.equal(root.commitCaseSpineArtwork({ ...basis, logos: { left: [left], right: [right, right] } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseSpineArtwork({ ...basis, logos: { left: [left], right: [right] } }), 'committed')
  const next = read().project.caseInsert
  const reference = ProjectArtworkReference.forProperty(next.spine.left.logoSlots[0]!, 'imageDataUrl')
  assert.ok(reference)
  assert.equal(ProjectArtworkReference.forProperty(next.spine.right.logoSlots[0]!, 'imageDataUrl'), reference)
  assert.equal(next.spine.right.markSlots, before.project.caseInsert.spine.right.markSlots)
  assert.equal(next.templates, before.project.caseInsert.templates)
  assert.equal(root.commitCaseSpineArtwork({ ...basis, logos: { left: [], right: [] } }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('Steam banner changes validate complete linked sides, share the upload and reject stale projections', () => {
  const saved = createBlankJewelCaseSavedProject('Steam banner')
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'paired-banner', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read(), basis = { sessionId: before.id, expectedRevision: before.revision }
  const { newer: png } = makeDiscSteamPngFixtures(1, 2)
  const upload = (side: 'left' | 'right') => ({ ...before.project.caseInsert.spine[side].steamBanner,
    lockupImageDataUrl: png.dataUrl, lockupImageSize: { width: png.width, height: png.height, contentBounds: { ...png.bounds } },
    lockupImageSource: createEmbeddedProjectImageAssetProvenance('Custom Steam icon') })
  const left = upload('left'), right = upload('right')
  assert.equal(root.commitCaseBanner({ ...basis, change: { side: 'left', banners: { left } } }), 'invalid')
  assert.equal(root.commitCaseBanner({ ...basis, change: { side: 'left', banners: { left,
    right: { ...right, lockupLayout: { ...right.lockupLayout, scale: Number.NaN } } } } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseBanner({ ...basis, change: { side: 'left', banners: { left, right } } }), 'committed')
  const state = read().project.caseInsert
  const ref = ProjectArtworkReference.forProperty(state.spine.left.steamBanner, 'lockupImageDataUrl')
  assert.ok(ref)
  assert.equal(ProjectArtworkReference.forProperty(state.spine.right.steamBanner, 'lockupImageDataUrl'), ref)
  assert.equal(state.templates, before.project.caseInsert.templates)
  assert.equal(root.commitCaseBanner({ ...basis, change: { side: 'right', banners: { left, right } } }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
})

test('Case mark transactions share identical artwork and reject the complete edit on a duplicate slot', () => {
  const saved = createBlankJewelCaseSavedProject('Mark collections')
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-marks', currentPath: 'portable.sbls', persistenceFormat: 'sbls-package-v1', project: saved,
  }) })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read(), basis = { sessionId: before.id, expectedRevision: before.revision }
  const { newer: png } = makeDiscSteamPngFixtures(1, 2)
  const mark = (id: string) => ({ ...createDefaultCaseInsertImageSlot(id, 'Media mark', { enabled: true }),
    imageDataUrl: png.dataUrl, imageSource: createEmbeddedProjectImageAssetProvenance('Custom media mark'),
    imageSize: { width: png.width, height: png.height, contentBounds: { ...png.bounds } } })
  const cover = mark('cover-mark'), left = mark('left-mark')
  assert.equal(root.commitCaseMarks({ ...basis, changes: { cover: [cover], left: [left, left] } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseMarks({ ...basis, changes: { cover: [cover], left: [left] } }), 'committed')
  const after = read()
  assert.equal(after.revision, before.revision + 1)
  const state = after.project.caseInsert
  const reference = ProjectArtworkReference.forProperty(state.templates.cover.markSlots[0]!, 'imageDataUrl')
  assert.ok(reference)
  assert.equal(ProjectArtworkReference.forProperty(state.spine.left.markSlots[0]!, 'imageDataUrl'), reference)
  assert.equal(state.spine.right, before.project.caseInsert.spine.right)
  assert.equal(state.templates.tray, before.project.caseInsert.templates.tray)
  assert.equal(root.commitCaseMarks({ ...basis, changes: { cover: [] } }), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: saved }), 'invalid')
  assert.equal(root.commitCaseMarks({ sessionId: after.id, expectedRevision: after.revision,
    changes: { cover: [] } }), 'committed')
  assert.equal(read().project.caseInsert.spine.left, state.spine.left)
  assert.equal(read().project.caseInsert.templates.cover.markSlots.length, 0)
})

test('matching encoded lengths never make different Case artwork clean', () => {
  const first = createBlankJewelCaseSavedProject('Exact artwork')
  const second = structuredClone(first)
  first.caseInsert.templates.cover.background.imageDataUrl = 'data:image/png;base64,YQ=='
  second.caseInsert.templates.cover.background.imageDataUrl = 'data:image/png;base64,Yg=='
  const a = captureNormalizedProjectSnapshot(first)
  const b = captureNormalizedProjectSnapshot(second)
  assert.equal(createCanonicalProjectComparisonValue(a), createCanonicalProjectComparisonValue(b))
  assert.equal(projectContentsAreSemanticallyEqual(a, b), false)
})

test('plain ingress rejects user-supplied asset getters without invoking them', () => {
  const saved = createBlankDiscSavedProject()
  const titleArtwork = { ...saved.titleArtwork }
  let calls = 0
  Object.defineProperty(titleArtwork, 'imageDataUrl', { enumerable: true, get() { calls++; return 'fake' } })
  assert.throws(() => captureNormalizedProjectSnapshot({ ...saved, titleArtwork }), /enumerable data property/)
  assert.equal(calls, 0)
})

test('decode operation releases both listeners on success and rejection', async () => {
  const original = globalThis.Image
  class FixtureImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor() { images.push(this) }
    set src(value: string) {
      queueMicrotask(() => value === 'success' ? this.onload?.() : this.onerror?.())
    }
  }
  const images: FixtureImage[] = []
  try {
    globalThis.Image = FixtureImage as unknown as typeof Image
    assert.equal(await loadImage('success'), images[0])
    await assert.rejects(loadImage('rejected', 'fixture'), /Could not load fixture/)
    assert.deepEqual(images.map(image => [image.onload, image.onerror]), [[null, null], [null, null]])
  } finally {
    globalThis.Image = original
  }
})

test('large title sources remain constant-size in a sequence of scalar comparison projections', () => {
  const project = createBlankDiscSavedProject()
  const source = 'data:image/png;base64,' + 'A'.repeat(1_048_576)
  const slot = { imageDataUrl: source, imageSize: { width: 512, height: 512 },
    sourceLabel: 'Synthetic measurement', steamArtworkAssetId: 'fixture' }
  project.titleArtwork = { ...slot, defaultSteamLogo: slot,
    layout: { enabled: true, scale: 1, x: 0, y: 0 } }
  let prior = captureNormalizedProjectSnapshot(project)
  const layout = project.titleArtwork.layout!
  let serializedBytes = 0
  let legacyArtworkBytes = 0
  for (let scale = 1; scale <= 24; scale++) {
    project.titleArtwork = { ...project.titleArtwork, layout: { ...layout, scale } }
    const next = captureNormalizedProjectSnapshot(project, prior)
    serializedBytes += Buffer.byteLength(createCanonicalProjectComparisonValue(next))
    legacyArtworkBytes += 2 * Buffer.byteLength(source)
    prior = next
  }
  assert.ok(serializedBytes * 100 < legacyArtworkBytes)
  assert.equal(prior.projectType, 'disc')
  assert.equal(prior.titleArtwork?.imageDataUrl, source)
  console.log(`#364 projection measurement: ${serializedBytes} total bytes vs ${legacyArtworkBytes} legacy image payload bytes alone (24 synthetic edits)`)
})
