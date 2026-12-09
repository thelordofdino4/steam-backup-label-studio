import assert from 'node:assert/strict'
import { test } from 'node:test'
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
    ...echo, export: after.project.export, title: 'Sibling edit',
  } }), 'synchronized')
  assert.equal(read().project.export, after.project.export)
})
