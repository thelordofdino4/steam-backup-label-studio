import { pendingEditorValue, withPendingEditorChange } from '../lifecycle/pendingProjectEditFixture.ts'
import { caseTextBlockContent } from '../caseInsert/templateTextContent.ts'
import { materializeDiscProject } from '../lifecycle/canonicalProject.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createApplicationLifecycleCompositionRoot,
} from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import {
  createLoadedProjectSession,
  selectIsActiveProjectDirty,
} from '../lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import {
  createBlankJewelCaseSavedProject,
} from '../project/caseInsertProjectAdapters.ts'

test('root synchronization publishes one complete canonical change and no identical content', () => {
  const baseline = createBlankDiscSavedProject()
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'sync-root',
      project: baseline,
      currentPath: 'C:\\projects\\sync.sbls',
      persistenceFormat: 'sbls-package-v1',
    }),
  })
  let publications = 0
  root.subscribe(() => publications += 1)
  const before = root.getSnapshot()

  const identical = root.synchronizeCurrentProject({
    sessionId: 'sync-root',
    kind: 'disc',
    project: { ...baseline, savedAt: '2030-01-01T00:00:00.000Z' },
  })
  assert.equal(identical, 'no-op')
  assert.equal(root.getSnapshot(), before)
  assert.equal(publications, 0)

  const edited = withPendingEditorChange(baseline, 'Synchronized edit')
  const synchronized = root.synchronizeCurrentProject({
    sessionId: 'sync-root',
    kind: 'disc',
    project: edited,
  })
  assert.equal(synchronized, 'synchronized')
  assert.equal(publications, 1)
  const session = root.getLifecycleState().activeSession!
  assert.equal(pendingEditorValue(session.project), 'Synchronized edit')
  assert.equal(session.revision, 1)
  assert.equal(session.id, 'sync-root')
  assert.equal(session.currentPath, 'C:\\projects\\sync.sbls')
  assert.equal(session.persistenceFormat, 'sbls-package-v1')
  const retainedBaseline = session.cleanBaseline?.exactSnapshot
  assert.ok(retainedBaseline && 'background' in retainedBaseline)
  assert.deepEqual(materializeDiscProject(retainedBaseline), baseline)
  assert.deepEqual(session.lastEditorRoute, { workspace: 'disc' })
  assert.equal(selectIsActiveProjectDirty(root.getLifecycleState()), true)

  assert.equal(root.synchronizeCurrentProject({
    sessionId: 'retired-root',
    kind: 'disc',
    project: baseline,
  }), 'stale-session')
  assert.equal(root.synchronizeCurrentProject({
    sessionId: 'sync-root',
    kind: 'caseInsert',
    project: createBlankJewelCaseSavedProject(),
  }), 'wrong-kind')
  assert.equal(publications, 1)

  const routed = root.synchronizeCurrentEditorRoute({
    sessionId: 'sync-root',
    kind: 'disc',
    route: { workspace: 'disc' },
  })
  assert.equal(routed, 'no-op')
  assert.equal(publications, 1)
  assert.equal(root.synchronizeCurrentEditorRoute({
    sessionId: 'retired-root',
    kind: 'disc',
    route: { workspace: 'disc' },
  }), 'stale-session')
  assert.equal(root.synchronizeCurrentEditorRoute({
    sessionId: 'sync-root',
    kind: 'caseInsert',
    route: { workspace: 'caseInsert', surface: 'back' },
  }), 'wrong-kind')
  assert.equal(publications, 1)
})

test('root synchronizes one exact Case route without project revision or dirty churn', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'route-root',
      project,
      currentPath: 'C:\\projects\\route-root.sbls',
      persistenceFormat: 'sbls-package-v1',
      lastEditorRoute: { workspace: 'caseInsert', surface: 'front' },
    }),
  })
  let publications = 0
  root.subscribe(() => publications += 1)

  assert.equal(root.synchronizeCurrentEditorRoute({
    sessionId: 'route-root',
    kind: 'caseInsert',
    route: { workspace: 'caseInsert', surface: 'back' },
  }), 'synchronized')
  const routed = root.getLifecycleState()
  assert.deepEqual(routed.activeSession?.lastEditorRoute, {
    workspace: 'caseInsert',
    surface: 'back',
  })
  assert.equal(routed.activeSession?.revision, 0)
  assert.equal(selectIsActiveProjectDirty(routed), false)
  assert.equal(publications, 1)
  assert.equal(root.synchronizeCurrentEditorRoute({
    sessionId: 'route-root',
    kind: 'caseInsert',
    route: { workspace: 'caseInsert', surface: 'back' },
  }), 'no-op')
  assert.equal(publications, 1)
  root.dispose()
})

test('root Case synchronization advances the application revision only for application aggregate changes', () => {
  const baseline = createBlankJewelCaseSavedProject('Case Sync')
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'case-content-root',
      project: baseline,
      currentPath: 'C:\\projects\\case-content-root.sbls',
      persistenceFormat: 'sbls-package-v1',
    }),
  })
  let publications = 0
  root.subscribe(() => publications += 1)
  const initialSession = root.getLifecycleState().activeSession
  assert.equal(initialSession?.kind, 'caseInsert')
  if (initialSession?.kind !== 'caseInsert') {
    throw new Error('expected an active Case Insert session')
  }
  const initialApplication = initialSession.caseInsertPresetApplication

  const titleOnly = structuredClone(baseline)
  titleOnly.title = 'Top-level title only'
  titleOnly.game.manualTitle = 'Top-level title only'
  assert.equal(root.synchronizeCurrentProject({
    sessionId: 'case-content-root', expectedRevision: initialSession.revision,
    kind: 'caseInsert',
    project: titleOnly,
  }), 'synchronized')
  let session = root.getLifecycleState().activeSession
  assert.equal(session?.revision, 1)
  assert.equal(session?.kind, 'caseInsert')
  if (session?.kind !== 'caseInsert') {
    throw new Error('expected an active Case Insert session')
  }
  assert.equal(session.caseInsertPresetApplication, initialApplication)
  assert.equal(session.caseInsertPresetApplication.attachment, initialApplication.attachment)
  assert.equal(
    session.caseInsertPresetApplication.applicationStateIdentity,
    initialApplication.applicationStateIdentity,
  )
  assert.equal(session.caseInsertPresetApplication.applicationRevision, 0)

  const aggregateEdit = structuredClone(titleOnly)
  aggregateEdit.caseInsert.templates.cover.textBlocks[0].layout.x += 1
  assert.equal(root.synchronizeCurrentProject({
    sessionId: 'case-content-root',
    kind: 'caseInsert',
    project: aggregateEdit,
  }), 'invalid')
  assert.equal(root.getLifecycleState().activeSession, session)
  const block = aggregateEdit.caseInsert.templates.cover.textBlocks[0]
  assert.equal(root.commitCaseTextBlockContent({
    sessionId: session.id, expectedRevision: session.revision, pane: 'cover', id: block.id,
    content: caseTextBlockContent(block),
  }), 'committed')
  session = root.getLifecycleState().activeSession
  assert.equal(session?.revision, 2)
  assert.equal(session?.kind, 'caseInsert')
  if (session?.kind !== 'caseInsert') {
    throw new Error('expected an active Case Insert session')
  }
  assert.notEqual(session.caseInsertPresetApplication, initialApplication)
  assert.equal(session.caseInsertPresetApplication.attachment, initialApplication.attachment)
  assert.equal(session.caseInsertPresetApplication.applicationRevision, 1)
  assert.equal(publications, 2)

  assert.equal(root.synchronizeCurrentProject({
    sessionId: 'case-content-root',
    kind: 'caseInsert',
    project: structuredClone(aggregateEdit),
  }), 'no-op')
  assert.equal(publications, 2)
  root.dispose()
})
