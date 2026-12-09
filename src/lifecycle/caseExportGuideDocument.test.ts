import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession, selectIsActiveProjectDirty, synchronizeActiveProjectContent } from './projectSession.ts'

test('grouped Case guides retain siblings and surface selection and reject a stale full projection', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'case-guides', currentPath: 'guides.sbls',
      persistenceFormat: 'sbls-package-v1', project }), caseHistoryLimit: 4,
  })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read()
  const edit = { sessionId: before.id, expectedRevision: before.revision,
    guideIds: ['leftSpineBounds', 'rightSpineBounds'] as const, checked: true }
  assert.equal(root.commitCaseExportGuides({ ...edit, checked: false }), 'no-op')
  assert.equal(root.commitCaseExportGuides({ ...edit, guideIds: ['unknown' as never] }), 'invalid')
  assert.equal(read(), before)
  assert.equal(root.commitCaseExportGuides(edit), 'committed')
  const after = read()
  assert.equal(root.commitCaseExportGuides(edit), 'stale')
  assert.equal(after.revision, before.revision + 1)
  assert.equal(after.caseInsertPresetApplication.applicationRevision, before.caseInsertPresetApplication.applicationRevision + 1)
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 1)
  assert.equal(after.project.caseInsert.templates, before.project.caseInsert.templates)
  assert.equal(after.project.caseInsert.spine, before.project.caseInsert.spine)
  assert.equal(after.project.caseInsert.export.surfaces, before.project.caseInsert.export.surfaces)
  assert.deepEqual(before.project.caseInsert.export.guideIds, [])
  assert.deepEqual(after.project.caseInsert.export.guideIds, edit.guideIds)
  const stale = { sessionId: before.id, kind: 'caseInsert' as const, project }
  assert.equal(root.synchronizeCurrentProject(stale), 'invalid')
  assert.equal(synchronizeActiveProjectContent(root.getLifecycleState(), stale), root.getLifecycleState())
  assert.equal(read(), after)
  assert.equal(selectIsActiveProjectDirty(root.getLifecycleState()), true)
})
