import assert from 'node:assert/strict'
import { test } from 'node:test'
import { caseTextBlockContent, caseTextListContent, spineTitlePlacement } from '../caseInsert/templateTextContent.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession, synchronizeActiveProjectContent } from './projectSession.ts'

test('Case block edits preserve unrelated records and reject stale or malformed writes', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-block', currentPath: 'title.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read(), pane = 'cover' as const, id = 'cover-title-text'
  const cover = before.project.caseInsert.templates.cover
  const block = cover.textBlocks.find(item => item.id === id)!
  const edit = { sessionId: before.id, expectedRevision: before.revision, pane, id, content: caseTextBlockContent(block) }
  assert.equal(root.commitCaseTextBlockContent(edit), 'no-op')
  assert.equal(root.commitCaseTextBlockContent({ ...edit, id: 'missing' }), 'invalid')
  assert.equal(root.commitCaseTextBlockContent({ ...edit, content: { ...edit.content, value: [] as never } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseTextBlockContent({ ...edit, content: { ...edit.content,
    enabled: true, value: 'Manual', source: 'manual', contentMode: 'html', htmlSource: '<p>Manual</p>' } }), 'committed')
  const after = read()
  assert.equal(after.project.caseInsert.templates.tray, before.project.caseInsert.templates.tray)
  assert.equal(after.project.caseInsert.templates.cover.titleArtwork, cover.titleArtwork)
  assert.equal(after.project.caseInsert.templates.cover.textLists, cover.textLists)
  assert.equal(root.commitCaseTextBlockContent(edit), 'stale')
  const renamed = createBlankJewelCaseSavedProject('Renamed')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project: renamed }), 'invalid')
  assert.equal(read(), after)
  const echo = { sessionId: before.id, kind: 'caseInsert' as const, project }
  assert.equal(root.synchronizeCurrentProject(echo), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), echo), root.getLifecycleState())
  assert.equal(root.commitCaseTextBlockContent({ ...edit, expectedRevision: after.revision }), 'committed')
  assert.deepEqual(read().project.caseInsert.templates.cover.textBlocks.find(item => item.id === id), block)
})

test('Case Game edits retain the layout and reject stale projects and malformed metadata', () => {
  const project = createBlankJewelCaseSavedProject('Old title')
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-game', currentPath: 'case.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'caseInsert')
  const basis = { sessionId: before.id, expectedRevision: before.revision }
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { title: 'Old title' } }), 'no-op')
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { ratingSystem: 'invalid' as never } }), 'invalid')
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { title: 12 as never } }), 'invalid')
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { extra: 'invalid' } as never }), 'invalid')
  assert.equal(root.getLifecycleState().activeSession, before)
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { title: 'New title', developer: 'Studio' } }), 'committed')
  const after = root.getStateSnapshot()
  const changed = after.state.activeSession
  assert.ok(changed?.kind === 'caseInsert')
  assert.equal(changed.project.caseInsert, before.project.caseInsert)
  assert.equal(changed.project.game.selectedSteamGame, before.project.game.selectedSteamGame)
  assert.equal(changed.caseInsertPresetApplication, before.caseInsertPresetApplication)
  assert.equal(changed.project.game.manualTitle, 'New title')
  assert.equal(changed.project.metadata?.title, 'New title')
  assert.equal(changed.project.metadata?.developer, 'Studio')
  assert.equal(after.caseHistory?.past.length, 1)
  assert.equal(root.commitCaseMetadata({ ...basis, fields: { title: 'Stale' } }), 'stale')
  const echo = { sessionId: before.id, kind: 'caseInsert' as const, project }
  assert.equal(root.synchronizeCurrentProject(echo), 'invalid')
  assert.equal(root.synchronizeCurrentProject({ ...echo, expectedRevision: before.revision }), 'stale-session')
  assert.equal(root.getStateSnapshot(), after)
  assert.equal(root.synchronizeCurrentProject({ ...echo, expectedRevision: changed.revision }), 'synchronized')
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 2)
})

test('a whole-project echo cannot replace Case labels or discard earlier Undo', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-labels', currentPath: 'labels.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const before = root.getLifecycleState().activeSession
  assert.ok(before?.kind === 'caseInsert')
  const block = before.project.caseInsert.templates.cover.textBlocks[0]
  assert.equal(root.commitCaseTextBlockContent({
    sessionId: before.id, expectedRevision: before.revision, pane: 'cover', id: block.id,
    content: { ...caseTextBlockContent(block), enabled: !block.enabled },
  }), 'committed')
  const after = root.getStateSnapshot()
  assert.equal(after.caseHistory?.past.length, 1)
  const current = after.state.activeSession
  assert.ok(current?.kind === 'caseInsert')
  for (const change of [
    (view: typeof project.caseInsert) => { view.templates.cover.textBlocks[0].label = 'Stale cover' },
    (view: typeof project.caseInsert) => { view.templates.tray.textLists[0].label = 'Stale list' },
    (view: typeof project.caseInsert) => { view.spine.left.title.label = 'Stale title' },
    (view: typeof project.caseInsert) => { view.spine.right.textBlocks[0].label = 'Stale subtitle' },
  ]) {
    const stale = structuredClone(current.project) as typeof project
    change(stale.caseInsert)
    const echo = { sessionId: before.id, kind: 'caseInsert' as const, project: stale }
    assert.equal(root.synchronizeCurrentProject(echo), 'invalid')
    assert.equal(synchronizeActiveProjectContent(after.state, echo), after.state)
    assert.equal(root.getStateSnapshot(), after)
  }
})


test('mirrored spine blocks commit as one edit and unlinked edits preserve the opposite side', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-spine', currentPath: 'spines.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 6 })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read(), side = 'right' as const
  const record = (s: typeof before, key: 'left' | 'right') =>
    s.project.caseInsert.spine[key].textBlocks.find(block => block.id === key + '-spine-custom-note')!
  const target = { scope: 'spineTextBlock' as const, side, textBlockId: 'right-spine-custom-note' }
  const input = { ...caseTextBlockContent(record(before, side)), enabled: true, value: 'Paired', source: 'manual' as const }
  const basis = { sessionId: before.id, expectedRevision: before.revision }
  assert.equal(root.commitCaseSpineText({ ...basis, change: { kind: 'content', target, sides: { right: input } } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseSpineText({ ...basis, change: { kind: 'content', target, sides: { left: input, right: input } } }), 'committed')
  const both = read()
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 1)
  assert.equal(record(both, 'left').value, 'Paired')
  assert.equal(record(both, 'right').value, 'Paired')
  assert.equal(both.project.caseInsert.templates, before.project.caseInsert.templates)
  assert.equal(both.project.caseInsert.spine.left.titleArtwork, before.project.caseInsert.spine.left.titleArtwork)
  assert.equal(root.commitCaseSpineText({ ...basis, change: { kind: 'mirror', mirrored: false } }), 'stale')
  assert.equal(root.commitCaseSpineText({ ...basis, expectedRevision: both.revision, change: { kind: 'mirror', mirrored: false } }), 'committed')
  const separate = read()
  assert.equal(root.commitCaseSpineText({ ...basis, expectedRevision: separate.revision,
    change: { kind: 'content', target, sides: { right: { ...input, value: 'Only right' } } } }), 'committed')
  const after = read()
  assert.equal(after.project.caseInsert.spine.left, separate.project.caseInsert.spine.left)
  assert.equal(record(after, 'right').value, 'Only right')
  const echo = { sessionId: basis.sessionId, kind: 'caseInsert' as const, project }
  assert.equal(root.synchronizeCurrentProject(echo), 'invalid')
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 3)
})

test('Case list edits isolate their content, reject stale echoes and preserve current history', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-list', currentPath: 'list.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read()
  const id = 'tray-feature-bullets'
  const tray = before.project.caseInsert.templates.tray
  const list = tray.textLists.find(entry => entry.id === id)!
  const edit = { sessionId: before.id, expectedRevision: before.revision, pane: 'tray' as const, id,
    content: caseTextListContent(list) }
  assert.equal(root.commitCaseTextListContent(edit), 'no-op')
  assert.equal(root.commitCaseTextListContent({ ...edit, id: 'absent' }), 'invalid')
  assert.equal(root.commitCaseTextListContent({ ...edit, content: { ...edit.content, htmlSource: {} as never } }), 'invalid')
  assert.equal(read(), before)
  const items = ['Edited']
  const content = { ...edit.content, enabled: true, items, contentMode: 'html' as const, htmlSource: '<p>Edited</p>' }
  assert.equal(root.commitCaseTextListContent({ ...edit, content }), 'committed')
  items[0] = 'mutated'
  const after = read()
  const nextTray = after.project.caseInsert.templates.tray
  const edited = nextTray.textLists.find(entry => entry.id === id)!
  assert.deepEqual(edited.items, ['Edited'])
  assert.equal(edited.htmlSource, '<p>Edited</p>')
  assert.equal(edited.layout, list.layout)
  assert.equal(nextTray.titleArtwork, tray.titleArtwork)
  assert.equal(before.project.caseInsert.templates.cover, after.project.caseInsert.templates.cover)
  assert.equal(root.commitCaseTextListContent(edit), 'stale')
  const echo = { sessionId: before.id, kind: 'caseInsert' as const, project }
  assert.equal(root.synchronizeCurrentProject(echo), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), echo), root.getLifecycleState())
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 1)
  assert.equal(root.commitCaseTextListContent({ ...edit, expectedRevision: after.revision }), 'committed')
  assert.deepEqual(read().project.caseInsert.templates.tray.textLists.find(entry => entry.id === id), list)
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 2)
})

test('spine placement validates both linked layouts before publishing and rejects stale whole-project writes', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-placement', currentPath: 'placement.sbls', persistenceFormat: 'sbls-package-v1', project,
  }) })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read()
  const spine = before.project.caseInsert.spine
  const sides = { left: spineTitlePlacement(spine.left.title), right: spineTitlePlacement(spine.right.title) }
  const edit = { sessionId: before.id, expectedRevision: before.revision,
    change: { kind: 'title-placement' as const, side: 'left' as const, sides } }
  assert.equal(root.commitCaseSpineText(edit), 'no-op')
  const left = { ...sides.left, layout: { ...sides.left.layout, rotation: 16.5 } }
  assert.equal(root.commitCaseSpineText({ ...edit, change: { ...edit.change, sides: { left } } }), 'invalid')
  assert.equal(root.commitCaseSpineText({ ...edit, change: { ...edit.change, sides: { left,
    right: { ...sides.right, layout: { ...sides.right.layout, y: NaN } } } } }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseSpineText({ ...edit, change: { ...edit.change, sides: { ...sides, left } } }), 'committed')
  const after = read()
  left.layout.rotation = 15
  assert.equal(after.project.caseInsert.spine.left.title.layout.rotation, 16.5)
  assert.equal(after.project.caseInsert.spine.right, spine.right)
  assert.equal(after.project.caseInsert.spine.left.textBlocks, spine.left.textBlocks)
  assert.equal(after.project.caseInsert.templates, before.project.caseInsert.templates)
  assert.equal(root.commitCaseSpineText(edit), 'stale')
  assert.equal(root.synchronizeCurrentProject({ sessionId: before.id, kind: 'caseInsert', project }), 'invalid')
  assert.equal(read(), after)
})

test('older content writers keep the current avoidance flag and malformed values are rejected', () => {
  const project = createBlankJewelCaseSavedProject()
  const cover = project.caseInsert.templates.cover.textBlocks[0]
  const list = project.caseInsert.templates.tray.textLists[0]
  cover.avoidVisualElements = true
  list.avoidVisualElements = true
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-avoid', currentPath: 'flags.sbls', persistenceFormat: 'sbls-package-v1', project,
  }) })
  const session = root.getLifecycleState().activeSession!
  const basis = { sessionId: session.id, expectedRevision: session.revision }
  const oldBlock = { enabled: cover.enabled, source: cover.source, value: cover.value }
  const oldList = { enabled: list.enabled, source: list.source, items: list.items }
  assert.equal(root.commitCaseTextBlockContent({ ...basis, pane: 'cover', id: cover.id, content: oldBlock }), 'no-op')
  assert.equal(root.commitCaseTextListContent({ ...basis, pane: 'tray', id: list.id, content: oldList }), 'no-op')
  assert.equal(root.commitCaseTextBlockContent({ ...basis, pane: 'cover', id: cover.id,
    content: { ...oldBlock, avoidVisualElements: 'true' as never } }), 'invalid')
  assert.equal(root.commitCaseTextListContent({ ...basis, pane: 'tray', id: list.id,
    content: { ...oldList, avoidVisualElements: null as never } }), 'invalid')
  assert.equal(root.getLifecycleState().activeSession, session)
})

test('Case text styles are immutable, reject malformed writes and survive older content-only edits', () => {
  const project = createBlankJewelCaseSavedProject()
  const cover = project.caseInsert.templates.cover.textBlocks[0]
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-style', currentPath: 'style.sbls', persistenceFormat: 'sbls-package-v1', project,
  }) })
  const read = () => {
    const current = root.getLifecycleState().activeSession
    assert.ok(current?.kind === 'caseInsert')
    return current
  }
  const original = read()
  const edit = { sessionId: original.id, expectedRevision: original.revision, pane: 'cover' as const, id: cover.id }
  const content = { enabled: cover.enabled, source: cover.source, value: cover.value }
  const style = { ...cover.style, backgroundEnabled: !cover.style.backgroundEnabled, backgroundColor: '#123456' }
  assert.equal(root.commitCaseTextBlockContent({ ...edit, content: { ...content, style: { ...style, backgroundOpacity: 9 } } }), 'invalid')
  assert.equal(read(), original)
  assert.equal(root.commitCaseTextBlockContent({ ...edit, content: { ...content, style } }), 'committed')
  const edited = read()
  const savedStyle = edited.project.caseInsert.templates.cover.textBlocks[0].style
  style.backgroundColor = '#654321'
  assert.equal(savedStyle.backgroundColor, '#123456')
  assert.equal(Object.isFrozen(savedStyle), true)
  assert.equal(edited.project.caseInsert.templates.tray, original.project.caseInsert.templates.tray)
  assert.equal(root.synchronizeCurrentProject({ sessionId: original.id, kind: 'caseInsert', project }), 'invalid')
  assert.equal(root.commitCaseTextBlockContent({ ...edit, expectedRevision: edited.revision,
    content: { ...content, value: 'New text' } }), 'committed')
  assert.equal(read().project.caseInsert.templates.cover.textBlocks[0].style, savedStyle)
})


test('Case list layout edits freeze the complete placement and preserve old content-only writes', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-layout', currentPath: 'list.sbls', persistenceFormat: 'sbls-package-v1', project,
  }) })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const original = read()
  const list = original.project.caseInsert.templates.tray.textLists[0]
  const basis = { sessionId: original.id, expectedRevision: original.revision, pane: 'tray' as const, id: list.id }
  const oldContent = { enabled: list.enabled, source: list.source, items: list.items }
  const layout = { ...list.layout, width: 31 }
  assert.equal(root.commitCaseTextListContent({ ...basis, content: { ...oldContent, layout: { ...layout, x: NaN } } }), 'invalid')
  assert.equal(read(), original)
  assert.equal(root.commitCaseTextListContent({ ...basis, content: { ...oldContent, layout } }), 'committed')
  const edited = read()
  const committed = edited.project.caseInsert.templates.tray.textLists[0].layout
  layout.width = 90
  assert.equal(committed.width, 31)
  assert.equal(Object.isFrozen(committed), true)
  assert.equal(edited.project.caseInsert.templates.cover, original.project.caseInsert.templates.cover)
  assert.equal(root.synchronizeCurrentProject({ sessionId: original.id, kind: 'caseInsert', project }), 'invalid')
  assert.equal(root.commitCaseTextListContent({ ...basis, expectedRevision: edited.revision,
    content: { ...oldContent, items: ['Updated bullet'] } }), 'committed')
  assert.equal(read().project.caseInsert.templates.tray.textLists[0].layout, committed)
})

test('Case paragraph spacing is a checked list style with one reversible history entry', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'case-spacing', currentPath: 'list.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read()
  const list = before.project.caseInsert.templates.tray.textLists[0]
  const edit = (paragraphSpacingPt: number) => root.commitCaseTextListContent({
    sessionId: before.id, expectedRevision: before.revision, pane: 'tray', id: list.id,
    content: { ...caseTextListContent(list), style: { ...list.style, paragraphSpacingPt } },
  })
  assert.equal(edit(99), 'invalid')
  assert.equal(read(), before)
  assert.equal(edit(6), 'committed')
  assert.equal(read().project.caseInsert.templates.tray.textLists[0].style.paragraphSpacingPt, 6)
  assert.equal(edit(4), 'stale')
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 1)
  const step = (direction: 'undo' | 'redo') => root.stepCaseDocumentHistory({
    sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation, direction,
  })
  assert.equal(step('undo'), 'committed')
  assert.deepEqual(read().project.caseInsert.templates.tray.textLists[0], list)
  const snapshot = root.getStateSnapshot()
  if (snapshot.caseSteamProjectionPending) root.acknowledgeCaseSteamProjection({
    sessionId: before.id, expectedGeneration: snapshot.generation, document: read().project,
  })
  assert.equal(step('redo'), 'committed')
  assert.equal(read().project.caseInsert.templates.tray.textLists[0].style.paragraphSpacingPt, 6)
})
