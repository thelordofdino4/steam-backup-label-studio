import { createDefaultDiscTextLayout } from '../discText/index.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { addAdditionalArtworkElement, createDefaultProjectAdditionalArtwork } from '../project/projectAdditionalArtwork.ts'
import { readDiscExportGuides } from '../export/exportGuides.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { adoptPinnedDiscSave, createLoadedProjectSession, pinDiscSaveRevision, projectPinnedDiscSave,
  selectIsActiveProjectDirty, synchronizeActiveProjectContent } from './projectSession.ts'

test('a guide edit preserves the pinned legacy Save, untouched slots and newer guide state', () => {
  const project = { ...createBlankDiscSavedProject(), export: { guideMode: 'all' as const, futureSetting: 7 } }
  let available = true
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'disc-guides', project,
      currentPath: 'guides.sbls', persistenceFormat: 'sbls-package-v1' }),
    canAcceptCommands: () => available,
  })
  function read() {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'disc')
    return session
  }
  const before = read()
  const pin = pinDiscSaveRevision(before)
  const edit = { sessionId: before.id, expectedRevision: before.revision, operation: { kind: 'export-guide' as const, guide: 'safeZone' as const, checked: false } }
  assert.equal(readDiscExportGuides(before.project.export).safeZone, true)
  assert.equal(root.commitDiscSetting({ ...edit, operation: { ...edit.operation, checked: true } }), 'no-op')
  assert.equal(root.commitDiscSetting({ ...edit, sessionId: 'earlier' }), 'stale')
  available = false
  assert.equal(root.commitDiscSetting(edit), 'unavailable')
  available = true
  assert.equal(read(), before)
  assert.equal(root.commitDiscSetting(edit), 'committed')
  const after = read()
  assert.equal(after.revision, before.revision + 1)
  assert.equal(root.commitDiscSetting(edit), 'stale')
  assert.deepEqual(after.project.export, { ...project.export, guides: {
    centerHole: true, outerEdge: true, printableArea: true, safeZone: false,
  } })
  for (const key of ['background', 'template', 'discText', 'titleArtwork'] as const) {
    assert.equal(after.project[key], before.project[key])
  }
  assert.deepEqual(projectPinnedDiscSave(pin).export, project.export)
  const adopted = adoptPinnedDiscSave(root.getLifecycleState(), pin, 'guides.sbls')
  assert.equal(adopted.activeSession?.project, after.project)
  assert.equal(selectIsActiveProjectDirty(adopted), true)

  const { background, ...echo } = project
  assert.ok(background)
  const sync = { sessionId: before.id, kind: 'disc' as const, project }
  assert.equal(root.synchronizeCurrentProject(sync), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), sync), root.getLifecycleState())
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy: echo }), 'invalid')
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: before.id, legacy: {
    ...echo, export: after.project.export, editor: { guidedLayout: { id: 'disc:guided-layout:classic-top-title', version: 1, completedSlotIds: [], omittedSlotIds: ['disc:guided:game-title:primary'] } },
  } }), 'synchronized')
  assert.equal(read().project.export, after.project.export)
})

test('sparse Disc banner palettes preserve the lockup handle and reject a stale color echo', () => {
  const project = createBlankDiscSavedProject()
  delete project.steamBackupLogo.bannerColors
  project.steamBackupLogo.lockupImageDataUrl = 'data:image/png;base64,AA=='
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'palette', project,
      currentPath: 'palette.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'disc')
    return session
  }
  const initial = read()
  const pinned = pinDiscSaveRevision(initial)
  const reference = ProjectArtworkReference.forProperty(initial.project.steamBackupLogo, 'lockupImageDataUrl')
  assert.ok(reference)
  const basis = { sessionId: initial.id, expectedRevision: initial.revision }
  assert.equal(root.commitDiscSetting({ ...basis, operation: { kind: 'reset-banner-colors' } }), 'no-op')
  const change = { ...basis, operation: { kind: 'banner-color' as const, field: 'accent' as const, value: '#aabbcc' } }
  assert.equal(root.commitDiscSetting(change), 'committed')
  const palette = read().project.steamBackupLogo.bannerColors
  assert.equal(palette?.accent, '#aabbcc')
  assert.equal(ProjectArtworkReference.forProperty(read().project.steamBackupLogo, 'lockupImageDataUrl'), reference)
  assert.equal(root.commitDiscSetting(change), 'stale')
  assert.equal(projectPinnedDiscSave(pinned).steamBackupLogo.bannerColors, undefined)
  assert.equal(root.synchronizeCurrentProject({ sessionId: initial.id, kind: 'disc', project }), 'invalid')
  const { background, ...legacy } = project
  assert.ok(background)
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: initial.id, legacy }), 'invalid')
  const updated = { ...legacy, steamBackupLogo: { ...legacy.steamBackupLogo, bannerColors: { ...palette! } } }
  const staleSide = { ...updated, steamBackupLogo: { ...updated.steamBackupLogo, placement: 'bottom' as const } }
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: initial.id, legacy: staleSide }), 'invalid')
  const sibling = { ...updated, editor: { guidedLayout: { id: 'disc:guided-layout:classic-top-title', version: 1, completedSlotIds: [], omittedSlotIds: ['disc:guided:game-title:primary'] } } }
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: initial.id, legacy: sibling }), 'synchronized')
  assert.equal(read().project.steamBackupLogo.bannerColors, palette)
  assert.equal(read().project.steamBackupLogo.placement, initial.project.steamBackupLogo.placement)
  assert.equal(ProjectArtworkReference.forProperty(read().project.steamBackupLogo, 'lockupImageDataUrl'), reference)
})

test('a primary rating transaction preserves custom pixels, the additional USK choice and pinned Save', () => {
  const project = createBlankDiscSavedProject()
  project.ratingBadge.customImageDataUrl = 'data:image/png;base64,AA=='
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'rating', project,
      currentPath: 'rating.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'disc')
    return session
  }
  const before = read()
  const pinned = pinDiscSaveRevision(before)
  const badge = before.project.ratingBadge!
  const asset = ProjectArtworkReference.forProperty(badge, 'customImageDataUrl')
  assert.ok(asset)
  const edit = { kind: 'primary-rating' as const, sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation,
    system: 'PEGI' as const, value: '12', layout: { ...badge.layout, enabled: true }, uskLayout: badge.uskBadge.layout, completeSlot: false }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, uskLayout: { ...edit.uskLayout, enabled: !edit.uskLayout.enabled } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, layout: { ...edit.layout, scale: 0 } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, layout: { ...edit.layout, enabled: false }, completeSlot: true }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  const accepted = read().project
  assert.deepEqual([accepted.metadata?.ratingSystem, accepted.metadata?.ratingValue], ['PEGI', '12'])
  assert.equal(ProjectArtworkReference.forProperty(accepted.ratingBadge!, 'customImageDataUrl'), asset)
  assert.equal(accepted.ratingBadge?.uskBadge, badge.uskBadge)
  assert.equal(accepted.discText, before.project.discText)
  assert.equal(accepted.background, before.project.background)
  assert.equal(projectPinnedDiscSave(pinned).ratingBadge?.layout.enabled, false)
})

test('combined suggestions reject partial and stale writes and retain manual legal content', () => {
  const project = createBlankDiscSavedProject()
  const text = project.discText!
  text.values = { ...text.values, copyright: 'Earlier manual notice' }
  text.valueSources = { ...text.valueSources, copyright: 'manual' }
  text.htmlSources = { copyright: '<b>Earlier manual notice</b>' }
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'suggestions', project,
      currentPath: 'suggestions.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const initial = root.getLifecycleState().activeSession
  assert.ok(initial?.kind === 'disc')
  const pin = pinDiscSaveRevision(initial)
  const badge = initial.project.ratingBadge!
  const layout = createDefaultDiscTextLayout('top').copyright
  const edit = { sessionId: initial.id, expectedGeneration: root.getStateSnapshot().generation,
    kind: 'metadata-suggestions' as const,
    rating: { system: 'ESRB' as const, value: 'M', layout: { ...badge.layout, enabled: true },
      uskLayout: badge.uskBadge.layout, completeSlot: false },
    legal: { text: 'New notice', layout: { ...layout, mode: 'curved' as const }, completeSlot: false },
  }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, expectedGeneration: edit.expectedGeneration - 1 }), 'stale')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, legal: { ...edit.legal, text: '' } }), 'invalid')
  assert.equal(root.getLifecycleState().activeSession, initial)
  assert.equal(root.commitDiscEditorDocumentEdit(edit), 'committed')
  const after = root.getLifecycleState().activeSession
  assert.ok(after?.kind === 'disc')
  assert.equal(after.revision, initial.revision + 1)
  assert.equal(after.project.metadata?.ratingValue, 'M')
  assert.equal(after.project.metadata?.copyrightText, 'New notice')
  assert.equal(after.project.discText?.valueSources?.copyright, 'metadata')
  assert.equal(after.project.discText?.settings?.copyright, true)
  assert.equal(after.project.discText?.values, initial.project.discText?.values)
  assert.equal(after.project.discText?.htmlSources, initial.project.discText?.htmlSources)
  assert.equal(after.project.ratingBadge?.uskBadge, badge.uskBadge)
  assert.equal(projectPinnedDiscSave(pin).discText?.valueSources?.copyright, 'manual')
  const { background, ...projection } = projectPinnedDiscSave(pinDiscSaveRevision(after))
  assert.ok(background)
  assert.equal(root.acknowledgeDiscHistoryProjection({ sessionId: after.id,
    expectedGeneration: root.getStateSnapshot().generation, projection }), 'committed')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, expectedGeneration: root.getStateSnapshot().generation }), 'no-op')
  assert.equal(root.getLifecycleState().activeSession, after)
})

test('Disc rating source and supplemental edits retain the original artwork handle and reject invalid companions', () => {
  const project = createBlankDiscSavedProject()
  project.ratingBadge.customImageDataUrl = 'data:image/png;base64,AA=='
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'rating-art', project,
      currentPath: 'rating.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'disc')
  const badge = before.project.ratingBadge!
  const asset = ProjectArtworkReference.forProperty(badge, 'customImageDataUrl')
  assert.ok(asset)
  const edit = { kind: 'rating-appearance' as const, sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation,
    layout: badge.layout, uskLayout: badge.uskBadge.layout, completeSlot: false }
  const source = { kind: 'source' as const, source: 'custom' as const }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: { ...source, source: 'placeholder' } }), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: source, uskLayout: { ...edit.uskLayout, enabled: true } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: { kind: 'usk-layout' }, layout: { ...edit.layout, enabled: true } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: { kind: 'upload', url: 'invalid', size: {width: 2, height: 1} } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, expectedGeneration: edit.expectedGeneration - 1, change: { kind: 'clear' } }), 'stale')
  assert.equal(root.getLifecycleState().activeSession, before)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: source }), 'committed')
  const after = root.getLifecycleState().activeSession
  assert.ok(after?.kind === 'disc')
  assert.equal(after.project.ratingBadge?.source, 'custom')
  assert.equal(ProjectArtworkReference.forProperty(after.project.ratingBadge!, 'customImageDataUrl'), asset)
  assert.equal(after.project.ratingBadge?.uskBadge, badge.uskBadge)
  assert.equal(after.project.metadata, before.project.metadata)
  assert.equal(after.project.background, before.project.background)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, change: { kind: 'clear' } }), 'stale')
  assert.equal(root.getLifecycleState().activeSession, after)
})

test('repeated Disc artwork visibility retains the pinned slot, active bounds and image handle', () => {
  const project = createBlankDiscSavedProject()
  const group = addAdditionalArtworkElement(createDefaultProjectAdditionalArtwork())
  const slot = group.elements[0]!
  slot.imageDataUrl = 'data:image/png;base64,AA=='
  slot.imageSize = { width: 3, height: 2, contentBounds: { x: 1, y: 0, width: 1, height: 1 } }
  project.additionalArtwork = group
  const root = createApplicationLifecycleCompositionRoot({
    discHistoryLimit: 4,
    initialState: createLoadedProjectSession({ sessionId: 'art', project, currentPath: 'art.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'disc')
  const pinned = pinDiscSaveRevision(before)
  const first = before.project.additionalArtwork!.elements![0]!
  const handle = ProjectArtworkReference.forProperty(first, 'imageDataUrl')
  assert.ok(handle)
  const edit = { kind: 'additional-artwork' as const, sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation }
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, group }), 'no-op')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, group: { ...group, elements: [slot, slot] } }), 'invalid')
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, expectedGeneration: edit.expectedGeneration - 1, group }), 'stale')
  assert.equal(root.getLifecycleState().activeSession, before)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, group: { ...group, enabled: false } }), 'committed')
  const next = root.getLifecycleState().activeSession
  assert.ok(next?.kind === 'disc')
  assert.equal(next.project.additionalArtwork?.elements, before.project.additionalArtwork?.elements)
  assert.equal(ProjectArtworkReference.forProperty(next.project.additionalArtwork!.elements![0]!, 'imageDataUrl'), handle)
  assert.equal(next.project.background, before.project.background)
  assert.equal(next.project.discText, before.project.discText)
  assert.equal(projectPinnedDiscSave(pinned).additionalArtwork?.enabled, true)
  const portable = projectPinnedDiscSave(pinDiscSaveRevision(next))
  const { background, ...legacy } = portable
  assert.ok(background)
  assert.equal(root.acknowledgeDiscHistoryProjection({
    sessionId: next.id, expectedGeneration: root.getStateSnapshot().generation, projection: legacy,
  }), 'no-op')
  const outdated = { ...legacy, additionalArtwork: group }
  assert.equal(root.synchronizeDiscLegacyProject({ sessionId: next.id, legacy: outdated }), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ sessionId: next.id, kind: 'disc', project: { ...portable, additionalArtwork: group } }), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), {
    sessionId: next.id, kind: 'disc', project: { ...portable, additionalArtwork: group },
  }), root.getLifecycleState())
  assert.equal(root.getLifecycleState().activeSession, next)
  assert.equal(root.getStateSnapshot().discHistory?.past.length, 1)
})

test('an absent legacy Disc artwork group remains sparse after the default no-op', () => {
  const project = createBlankDiscSavedProject()
  delete project.additionalArtwork
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'sparse-artwork', project,
      currentPath: 'legacy.sbls', persistenceFormat: 'sbls-package-v1' }),
  })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'disc')
  const edit = { kind: 'additional-artwork' as const, sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation }
  const group = createDefaultProjectAdditionalArtwork()
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, group }), 'no-op')
  assert.equal(root.getLifecycleState().activeSession, before)
  assert.equal(root.commitDiscEditorDocumentEdit({ ...edit, group: { ...group, enabled: true } }), 'committed')
  assert.deepEqual(root.getLifecycleState().activeSession?.project.additionalArtwork, { enabled: true, elements: [] })
})
