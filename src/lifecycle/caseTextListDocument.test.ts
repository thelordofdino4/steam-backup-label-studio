import assert from 'node:assert/strict'
import { test } from 'node:test'
import { caseTextListContent } from '../caseInsert/textListContent.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession, synchronizeActiveProjectContent } from './projectSession.ts'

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
