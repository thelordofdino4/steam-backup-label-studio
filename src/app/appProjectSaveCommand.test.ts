import { pendingEditorValue, withPendingEditorChange } from '../lifecycle/pendingProjectEditFixture.ts'
import { createApplicationCommandDiagnostics } from '../diagnostics/applicationCommandDiagnostics.ts'
import { DiscBackgroundRaster, readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import { captureNormalizedProjectSnapshot } from '../lifecycle/canonicalProject.ts'
import { createProjectPackageCommandFailure } from '../tauri/packageProjectFile.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  createApplicationLifecycleCompositionRoot,
} from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type {
  ApplicationLifecycleCommandContext,
} from '../lifecycle/applicationLifecycleCommandPorts.ts'
import {
  captureApplicationLifecycleState,
  createEmptyApplicationLifecycleState,
  createLoadedProjectSession,
  createNewProjectSession,
  hasEligibleSblsPath,
  selectIsActiveProjectDirty,
  type ApplicationLifecycleState,
  type ProjectPersistenceFormat,
} from '../lifecycle/projectSession.ts'
import {
  type ProjectFileCommandSuccess,
} from '../tauri/binaryProjectFile.ts'
import {
  createProjectFileCommandFailure,
} from '../tauri/projectFileFailure.ts'
import { createProjectPackageWriteRequest, type ProjectPackageWritePort } from '../tauri/projectPackageWrite.ts'
import { createProjectPackageCapturePlan } from '../package/projectPackageCapturePlan.ts'
import {
  createBlankJewelCaseSavedProject,
} from '../project/caseInsertProjectAdapters.ts'
import {
  createDefaultCaseInsertImageSlot,
} from '../caseInsert/defaults.ts'
import { CURRENT_PROJECT_SCHEMA_VERSION } from '../project/projectSchema.ts'
import type { SavedDiscProject, SavedProject } from '../project/projectTypes.ts'
import {
  buildCaseInsertPresetApplicationAdoptionFixture,
} from '../presets/caseInsertPresetApplicationAdoption.testFixture.test.ts'
import {
  representCaseInsertPresetApplicationSnapshot,
} from '../lifecycle/caseInsertPresetSessionApplication.ts'
import {
  createApplicationProjectSaveCommandOwners,
  getDefaultPackageFileName,
  type ApplicationProjectSaveRuntimeDependencies,
} from './appProjectSaveCommand.ts'

function discProject(
  title = 'Save Disc',
  savedAt = '2026-07-29T00:00:00.000Z',
): SavedDiscProject {
  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectType: 'disc',
    title,
    savedAt,
    game: { manualTitle: title, selectedSteamGame: null },
    template: {
      type: 'disc',
      variant: 'standardPrintableDisc',
      customDimensions: null,
    },
    steamBackupLogo: { placement: 'top' },
    background: {
      scale: 1,
      offset: { x: 0, y: 0 },
      imageDataUrl: null,
      note: 'package save fixture',
    },
  }
}

function stateFor(
  project: SavedProject,
  format: ProjectPersistenceFormat | null,
  path: string | null,
): ApplicationLifecycleState {
  return format === null || path === null
    ? createNewProjectSession({ sessionId: 'stable-session', project })
    : createLoadedProjectSession({
        sessionId: 'stable-session',
        project,
        currentPath: path,
        persistenceFormat: format,
      })
}

function attachedCaseStateForSave(): ApplicationLifecycleState {
  const fixture = buildCaseInsertPresetApplicationAdoptionFixture(
    'stable-session',
  )
  const project = createBlankJewelCaseSavedProject('Authorized Case')
  project.caseInsert = structuredClone(
    fixture.firstApplication.snapshot.caseInsert,
  )
  const loaded = createLoadedProjectSession({
    sessionId: 'stable-session',
    project,
    currentPath: 'authorized-case.sbls',
    persistenceFormat: 'sbls-package-v1',
  })
  const represented = representCaseInsertPresetApplicationSnapshot({
    sessionId: 'stable-session',
    project,
    snapshot: fixture.firstApplication,
  })
  assert.equal(represented.ok, true)
  if (!represented.ok) throw new Error(represented.detail)
  const session = loaded.activeSession
  assert.equal(session?.kind, 'caseInsert')
  if (!session || session.kind !== 'caseInsert') {
    throw new Error('Expected a Case Insert save fixture.')
  }
  return captureApplicationLifecycleState({
    ...loaded,
    activeSession: {
      ...session,
      caseInsertPresetApplication: represented.application,
    },
  })
}

type WriteInput = Parameters<ProjectPackageWritePort['encodeAndWrite']>[0]

function createHarness(options: Readonly<{
  state: ApplicationLifecycleState
  dialogResult?: string | null
  write?: (input: WriteInput) => Promise<ProjectFileCommandSuccess>
}>) {
  const dialogCalls: Array<Parameters<
    ApplicationProjectSaveRuntimeDependencies['saveDialog']
  >[0]> = []
  const writeCalls: WriteInput[] = []
  const dependencies: ApplicationProjectSaveRuntimeDependencies = {
    saveDialog: async (dialogOptions) => {
      dialogCalls.push(dialogOptions)
      return options.dialogResult ?? null
    },
    packageWrite: {
      async encodeAndWrite(input) {
        writeCalls.push(input)
        return options.write
          ? options.write(input)
          : Object.freeze({ status: 'success' })
      },
    },
  }
  const owners = createApplicationProjectSaveCommandOwners(() => dependencies)
  const diagnostics = createApplicationCommandDiagnostics()
  const root = createApplicationLifecycleCompositionRoot({
    initialState: options.state,
    observeExecution: diagnostics.observeExecution,
    ports: {
      saveProject: owners.saveProject,
      saveProjectAs: owners.saveProjectAs,
    },
  })
  return {
    root,
    diagnostics,
    dialogCalls,
    writeCalls,
    synchronizeCurrentProject(project: SavedProject) {
      const session = root.getLifecycleState().activeSession
      assert.ok(session)
      return root.synchronizeCurrentProject({
        sessionId: session.id,
        kind: session.kind,
        project,
      })
    },
  }
}

test('Save routing uses a direct write only for truthful package sessions', async () => {
  const cases = [
    { format: null, path: null, dialog: 1, legacy: null },
    { format: 'legacy-json', path: 'legacy.json', dialog: 1, legacy: 'legacy.json' },
    {
      format: 'legacy-json',
      path: 'legacy.sbls.json',
      dialog: 1,
      legacy: 'legacy.sbls.json',
    },
    {
      format: 'legacy-json',
      path: 'legacy.sbls',
      dialog: 1,
      legacy: 'legacy.sbls',
    },
    {
      format: 'sbls-package-v1',
      path: null,
      dialog: 1,
      legacy: null,
    },
    {
      format: 'sbls-package-v1',
      path: 'wrong.json',
      dialog: 1,
      legacy: null,
    },
    {
      format: 'sbls-package-v1',
      path: 'direct.sbls',
      dialog: 0,
      legacy: null,
    },
    {
      format: 'sbls-package-v1',
      path: 'mixed.SbLs',
      dialog: 0,
      legacy: null,
    },
  ] as const

  for (const item of cases) {
    const harness = createHarness({
      state: stateFor(discProject(), item.format, item.path),
      dialogResult: 'converted.sbls',
    })
    const result = await harness.root.dispatch('project.save')
    assert.equal(result.disposition, 'executed')
    assert.equal(harness.dialogCalls.length, item.dialog)
    assert.equal(harness.writeCalls.length, 1)
    assert.equal(
      harness.writeCalls[0].destinationPath,
      item.dialog ? 'converted.sbls' : item.path,
    )
    assert.equal(harness.writeCalls[0].legacySourcePath, item.legacy)
    assert.equal(harness.root.getLifecycleState().activeSession?.id, 'stable-session')
    assert.equal(
      harness.root.getLifecycleState().activeSession?.persistenceFormat,
      'sbls-package-v1',
    )
  }
})

test('clean direct package Save succeeds when baseline adoption is already exact', async () => {
  const project = discProject('Already Clean')
  const harness = createHarness({
    state: stateFor(project, 'sbls-package-v1', 'clean.sbls'),
  })

  const result = await harness.root.dispatch('project.save')

  assert.equal(result.disposition, 'executed')
  if (result.disposition === 'executed') {
    assert.equal(result.result.status, 'success')
  }
  assert.equal(harness.dialogCalls.length, 0)
  assert.deepEqual(
    harness.writeCalls.map(({ destinationPath }) => destinationPath),
    ['clean.sbls'],
  )
  assert.equal(
    harness.root.getLifecycleState().activeSession?.currentPath,
    'clean.sbls',
  )
})

test('Save and Save As are unavailable without an active session', async () => {
  const harness = createHarness({
    state: createEmptyApplicationLifecycleState(),
  })
  for (const commandId of ['project.save', 'project.save-as']) {
    const result = await harness.root.dispatch(commandId)
    assert.equal(result.disposition, 'not-executed')
    assert.equal(harness.dialogCalls.length, 0)
    assert.equal(harness.writeCalls.length, 0)
  }
})

test('Save As exposes only .sbls and exact kind-specific default names', async () => {
  assert.equal(getDefaultPackageFileName('disc'), 'steam-backup-label.sbls')
  assert.equal(
    getDefaultPackageFileName('caseInsert'),
    'steam-backup-case-insert.sbls',
  )
  for (const project of [
    discProject(),
    createBlankJewelCaseSavedProject('Save Case'),
  ]) {
    const harness = createHarness({
      state: stateFor(project, null, null),
      dialogResult: 'chosen.sbls',
    })
    await harness.root.dispatch('project.save-as')
    assert.deepEqual(harness.dialogCalls[0].filters, [{
      name: 'Steam Backup Label Studio Package',
      extensions: ['sbls'],
    }])
    assert.equal(harness.dialogCalls[0].defaultPath.endsWith('.sbls'), true)
  }
})

test('wrong suffix and cancellation perform no write or lifecycle adoption', async () => {
  for (const dialogResult of ['chosen.json', 'chosen.sbls.json', null]) {
    const initial = stateFor(discProject(), 'legacy-json', 'legacy.json')
    const harness = createHarness({ state: initial, dialogResult })
    const before = harness.root.getStateSnapshot()
    const result = await harness.root.dispatch('project.save-as')

    assert.equal(result.disposition, 'executed')
    assert.equal(harness.writeCalls.length, 0)
    assert.equal(harness.root.getStateSnapshot(), before)
    assert.equal(
      result.disposition === 'executed' ? result.result.status : null,
      dialogResult === null ? 'cancelled' : 'failure',
    )
  }
})

test('direct Save uses the lifecycle-owned project without an editor capture port', async () => {
  const initial = stateFor(
    discProject('Authorized Disc'),
    'sbls-package-v1',
    'authorized.sbls',
  )
  const harness = createHarness({ state: initial })
  const result = await harness.root.dispatch('project.save')

  assert.equal(harness.writeCalls.length, 1)
  assert.equal(
    harness.writeCalls[0].normalizedProject.title,
    'Authorized Disc',
  )
  assert.equal(result.disposition, 'executed')
  if (result.disposition === 'executed') {
    assert.equal(result.result.status, 'success')
  }
})

test('Case Save As pins the portable pane while navigation stays outside document history', async () => {
  for (const surface of ['front', 'back', 'spine'] as const) {
    const project = createBlankJewelCaseSavedProject('Pane selection')
    const initial = stateFor(project, 'sbls-package-v1', 'original.sbls')
    const later = surface === 'front' ? 'back' : 'front'
    const harness = createHarness({
      state: initial,
      dialogResult: 'copy.sbls',
      write: async () => {
        assert.equal(navigate(later), 'synchronized')
        return { status: 'success' }
      },
    })
    function navigate(target: typeof surface) {
      return harness.root.synchronizeCurrentEditorRoute({
        kind: 'caseInsert', sessionId: 'stable-session',
        route: { workspace: 'caseInsert', surface: target },
      })
    }
    navigate(surface)
    const admitted = harness.root.getLifecycleState().activeSession
    assert.equal(admitted?.revision, initial.activeSession?.revision)
    assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()), false)
    const result = await harness.root.dispatch('project.save-as')
    assert.equal(result.disposition === 'executed' && result.result.status, 'success')
    const saved = harness.writeCalls[0].normalizedProject
    assert.equal(saved.projectType, 'caseInsert')
    if (saved.projectType !== 'caseInsert') throw new Error('Expected Case save')
    assert.equal(saved.editor?.activeCaseInsertTemplatePane, surface === 'front' ? 'cover' : 'tray')
    const current = harness.root.getLifecycleState().activeSession
    assert.deepEqual(current?.lastEditorRoute, { workspace: 'caseInsert', surface: later })
    assert.equal(current?.revision, admitted?.revision)
    assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()), false)
  }
})

test('Case Save preserves lifecycle-owned reserved artwork viewport and asset evidence in the package write input', async () => {
  const imageDataUrl = 'data:image/png;base64,YXJ0d29yay1ieXRlcw=='
  const project = createBlankJewelCaseSavedProject('Viewport Save')
  project.caseInsert.templates.tray.artworkSlots = [{
    ...createDefaultCaseInsertImageSlot(
      'tray-artwork-viewport',
      'Tray artwork viewport',
      { enabled: true },
    ),
    imageDataUrl,
    imageSource: {
      source: 'uploaded',
      sourceId: 'upload:tray-artwork-viewport',
      sourceLabel: 'Tray artwork upload',
      sourceUrl: null,
    },
    imageSize: { width: 1600, height: 900 },
    reservedArtworkViewport: {
      kind: 'sbls/case-insert-artwork-viewport',
      formatVersion: 1,
      templateId: 'jewelCase',
      templateRevision: null,
      coordinateBasis: 'backPanelSafe',
      widthPercent: 42,
      heightPercent: 28,
      focalPosition: { xPercent: 37, yPercent: 61 },
      zoom: 1.35,
    },
  }]
  const initial = stateFor(
    project,
    'sbls-package-v1',
    'viewport-save.sbls',
  )
  const current = initial.activeSession
  assert.equal(current?.kind, 'caseInsert')
  if (!current || current.kind !== 'caseInsert') return
  const currentSlot = current.project.caseInsert.templates.tray.artworkSlots[0]
  assert.ok(currentSlot)
  const harness = createHarness({ state: initial })

  const result = await harness.root.dispatch('project.save')

  assert.equal(result.disposition, 'executed')
  assert.equal(harness.writeCalls.length, 1)
  const normalizedProject = harness.writeCalls[0].normalizedProject
  assert.equal(normalizedProject.projectType, 'caseInsert')
  if (normalizedProject.projectType !== 'caseInsert') return
  const savedSlot = normalizedProject.caseInsert.templates.tray.artworkSlots[0]
  assert.ok(savedSlot)
  assert.deepEqual(savedSlot, currentSlot)
  assert.equal(savedSlot.imageDataUrl, imageDataUrl)
  assert.deepEqual(savedSlot.imageSource, currentSlot.imageSource)
  assert.deepEqual(
    savedSlot.reservedArtworkViewport,
    currentSlot.reservedArtworkViewport,
  )
})

test('Case Save projects explicit preset persistence and preserves session application metadata', async () => {
  const initial = attachedCaseStateForSave()
  const before = initial.activeSession
  assert.equal(before?.kind, 'caseInsert')
  if (!before || before.kind !== 'caseInsert') return
  assert.equal(before.caseInsertPresetApplication.attachment.status, 'attached')
  assert.ok(before.caseInsertPresetApplication.applicationRevision > 0)
  const harness = createHarness({ state: initial })

  const result = await harness.root.dispatch('project.save')

  assert.equal(result.disposition, 'executed')
  assert.equal(harness.writeCalls.length, 1)
  const saved = harness.writeCalls[0].normalizedProject
  assert.equal(saved.projectType, 'caseInsert')
  if (saved.projectType !== 'caseInsert') return
  assert.deepEqual(saved.caseInsert, before.project.caseInsert)
  assert.equal(saved.caseInsertLayoutPreset.attachment.status, 'attached')
  assert.equal(
    saved.caseInsertLayoutPreset.applicationRevision,
    before.caseInsertPresetApplication.applicationRevision,
  )
  const serializedInput = JSON.stringify(
    harness.writeCalls[0].normalizedProject,
  )
  for (const sessionOnlyField of [
    'caseInsertPresetApplication',
    'applicationStateIdentity',
    'attachmentIdentity',
    'snapshotIdentity',
  ]) {
    assert.equal(serializedInput.includes(sessionOnlyField), false)
  }
  const after = harness.root.getLifecycleState().activeSession
  assert.equal(after?.kind, 'caseInsert')
  if (!after || after.kind !== 'caseInsert') return
  assert.deepEqual(
    after.caseInsertPresetApplication,
    before.caseInsertPresetApplication,
  )
  assert.equal(after.caseInsertPresetApplication.attachment.status, 'attached')
  if (after.caseInsertPresetApplication.attachment.status === 'attached' &&
      before.caseInsertPresetApplication.attachment.status === 'attached') {
    assert.equal(
      after.caseInsertPresetApplication.attachment.configuration
        .configurationIdentity,
      before.caseInsertPresetApplication.attachment.configuration
        .configurationIdentity,
    )
  }
  assert.equal(
    after.caseInsertPresetApplication.applicationRevision,
    before.caseInsertPresetApplication.applicationRevision,
  )
  assert.equal(
    after.caseInsertPresetApplication.applicationStateIdentity,
    before.caseInsertPresetApplication.applicationStateIdentity,
  )
  assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()), false)
})

test('wrong-kind synchronization during a write cannot mutate the active session', async () => {
  let resolveWrite!: () => void
  const writeGate = new Promise<void>((resolve) => {
    resolveWrite = resolve
  })
  const initial = stateFor(
    discProject('Authorized Disc'),
    'sbls-package-v1',
    'authorized.sbls',
  )
  const harness = createHarness({
    state: initial,
    write: async () => {
      await writeGate
      return { status: 'success' }
    },
  })
  const save = harness.root.dispatch('project.save')
  await new Promise((resolve) => setImmediate(resolve))
  const before = harness.root.getStateSnapshot()
  assert.equal(
    harness.synchronizeCurrentProject(
      createBlankJewelCaseSavedProject('Replacement Case'),
    ),
    'wrong-kind',
  )
  assert.equal(harness.root.getStateSnapshot(), before)
  resolveWrite()
  const result = await save

  assert.equal(harness.writeCalls.length, 1)
  assert.equal(result.disposition, 'executed')
  if (result.disposition === 'executed') {
    assert.equal(result.result.status, 'success')
  }
})

test('successful Save As adopts path, format, and exact written baseline after commit', async () => {
  let resolveWrite!: () => void
  const writeGate = new Promise<void>((resolve) => {
    resolveWrite = resolve
  })
  const written = discProject('Written R')
  const harness = createHarness({
    state: stateFor(written, 'legacy-json', 'legacy.json'),
    dialogResult: 'converted.SBLS',
    write: async () => {
      await writeGate
      return { status: 'success' }
    },
  })
  const save = harness.root.dispatch('project.save-as')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(
    harness.root.getLifecycleState().activeSession?.currentPath,
    'legacy.json',
  )
  assert.equal(
    harness.root.getLifecycleState().activeSession?.persistenceFormat,
    'legacy-json',
  )

  resolveWrite()
  await save
  const session = harness.root.getLifecycleState().activeSession!
  assert.equal(session.id, 'stable-session')
  assert.equal(session.currentPath, 'converted.SBLS')
  assert.equal(session.persistenceFormat, 'sbls-package-v1')
  assert.deepEqual(session.cleanBaseline?.exactSnapshot, session.project)
  assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()), false)
})

test('an edit made while snapshot R writes remains current and dirty', async () => {
  let resolveWrite!: () => void
  const writeGate = new Promise<void>((resolve) => {
    resolveWrite = resolve
  })
  const writtenR = discProject('Revision R')
  const latestR1 = withPendingEditorChange(writtenR, 'Revision R+1')
  const harness = createHarness({
    state: stateFor(writtenR, 'sbls-package-v1', 'direct.sbls'),
    write: async () => {
      await writeGate
      return { status: 'success' }
    },
  })

  const first = harness.root.dispatch('project.save')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(harness.synchronizeCurrentProject(latestR1), 'synchronized')
  const repeated = await harness.root.dispatch('project.save')
  assert.equal(repeated.disposition, 'not-executed')
  assert.equal(harness.writeCalls.length, 1)
  resolveWrite()
  await first

  const session = harness.root.getLifecycleState().activeSession!
  assert.equal(pendingEditorValue(session.project), 'Revision R+1')
  assert.equal(session.cleanBaseline?.exactSnapshot.title, 'Revision R')
  assert.equal(pendingEditorValue(session.cleanBaseline!.exactSnapshot), pendingEditorValue(writtenR))
  assert.equal(session.revision, 1)
  assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()), true)
})

test('Disc revision pin separates immutable R from the package projection and refuses a foreign session', async () => {
  // This seam is exercised independently of the Save-command writer port.
  const { pinDiscSaveRevision, projectPinnedDiscSave, adoptPinnedDiscSave } =
    await import('../lifecycle/projectSession.ts')
  const source = discProject('Pinned R')
  source.background = { ...source.background,
    imageDataUrl: 'data:image/png;base64,AA==',
    imageSource: { source: 'uploaded', sourceLabel: 'Fixture', sourceId: null },
    imageSize: { width: 1, height: 1 },
  }
  const start = stateFor(source, 'sbls-package-v1', 'before.sbls')
  const r = start.activeSession
  assert.ok(r?.kind === 'disc')
  const pin = pinDiscSaveRevision(r)
  const payload = projectPinnedDiscSave(pin)
  assert.notEqual(payload, r.project)
  assert.equal(payload.background.imageDataUrl, source.background.imageDataUrl)
  assert.equal(Object.hasOwn(payload.background, 'asset'), false)
  assert.ok(Object.isFrozen(payload))
  assert.deepEqual(createProjectPackageWriteRequest(payload, createProjectPackageCapturePlan(payload)),
    createProjectPackageWriteRequest(
      captureNormalizedProjectSnapshot(source) as SavedDiscProject,
      createProjectPackageCapturePlan(captureNormalizedProjectSnapshot(source) as SavedDiscProject)))
  const harness = createHarness({state:start})
  assert.equal(harness.root.commitDiscBackground({sessionId:r.id, expectedRevision:r.revision,
    operation:{kind:'transform', scale:1.2, offset:{x:2,y:3}}}), 'committed')
  const current = harness.root.getLifecycleState()
  const currentProject = current.activeSession!.project
  const saved = adoptPinnedDiscSave(current,pin,'after.sbls')
  assert.equal(saved.activeSession!.project,currentProject)
  assert.equal(saved.activeSession!.cleanBaseline!.exactSnapshot,r.project)
  assert.equal(saved.activeSession!.currentPath,'after.sbls')
  assert.equal(selectIsActiveProjectDirty(saved),true)
  const replacement = createNewProjectSession({sessionId:'replacement',project:source})
  assert.equal(adoptPinnedDiscSave(replacement,pin,'must-not-adopt.sbls'),replacement)
})

test('an in-flight Disc Save writes exact Background R; success or failure never overwrites R+1', async () => {
  for (const failWrite of [false, true]) {
    let finishWrite!: () => void
    const writeGate = new Promise<void>(resolve => { finishWrite = resolve })
    const source = discProject('Asset R')
    source.background = { ...source.background,
      imageDataUrl: 'data:image/png;base64,AA==',
      imageSource: { source: 'uploaded', sourceLabel: 'Fixture R', sourceId: null },
      imageSize: { width: 1, height: 1 },
    }
    const storedR = await DiscBackgroundRaster.stageAcceptedSource(source.background.imageDataUrl)
    assert.ok(DiscBackgroundRaster.owns(storedR))
    const harness = createHarness({
      state: createLoadedProjectSession({sessionId:'stable-session',project:source,
        currentPath:'before.json',persistenceFormat:'legacy-json',stagedDiscBackground:storedR}),
      dialogResult: 'after.sbls',
      write: async () => {
        await writeGate
        if (failWrite) throw createProjectFileCommandFailure(
          'project.atomic-write.replace-destination', 'permission-denied',
          'project.atomic-write.replace-destination')
        return {status:'success'}
      },
    })
    const r = harness.root.getLifecycleState().activeSession!
    assert.ok(r.kind === 'disc')
    assert.equal(r.project.background.asset, storedR)
    const save = harness.root.dispatch('project.save')
    let advancedState!: ApplicationLifecycleState
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      const [written] = harness.writeCalls
      assert.ok(written)
      assert.notEqual(written.normalizedProject, r.project)
      assert.equal(written.normalizedProject.background.imageDataUrl, source.background.imageDataUrl)
      assert.deepEqual(createProjectPackageWriteRequest(written.normalizedProject, written.capturePlan),
        createProjectPackageWriteRequest(
          captureNormalizedProjectSnapshot(source) as SavedDiscProject,
          createProjectPackageCapturePlan(captureNormalizedProjectSnapshot(source) as SavedDiscProject)))
      const replacementSource = 'data:image/png;base64,AQ=='
      const stagedAsset = await DiscBackgroundRaster.stageAcceptedSource(replacementSource)
      assert.equal(harness.root.commitDiscBackground({sessionId:r.id, expectedRevision:r.revision,
        operation:{kind:'asset',stagedAsset,background:{...source.background,
          imageDataUrl:replacementSource, scale:1.2}}}), 'committed')
      advancedState = harness.root.getLifecycleState()
    } finally {
      finishWrite()
    }
    const result = await save
    assert.equal(result.disposition, 'executed')
    if (result.disposition !== 'executed') throw new Error('Expected a completed Save.')
    assert.equal(result.result.status, failWrite ? 'failure' : 'success')
    const active = harness.root.getLifecycleState().activeSession
    assert.ok(active?.kind === 'disc')
    assert.equal(readDiscBackgroundAsset(active.project.background.asset), 'data:image/png;base64,AQ==')
    assert.equal(active.revision,r.revision+1)
    assert.equal(selectIsActiveProjectDirty(harness.root.getLifecycleState()),true)
    assert.equal(active.cleanBaseline!.exactSnapshot,failWrite ? r.cleanBaseline!.exactSnapshot : r.project)
    if (failWrite) assert.equal(harness.root.getLifecycleState(), advancedState)
    assert.equal(active.currentPath, failWrite ? 'before.json' : 'after.sbls')
    assert.equal(active.persistenceFormat, failWrite ? 'legacy-json' : 'sbls-package-v1')
  }
})

test('a replaced session cannot adopt path, format, or baseline after commit', async () => {
  const initial = stateFor(
    discProject('Written session'),
    'sbls-package-v1',
    'written.sbls',
  )
  const replacement = createNewProjectSession({
    sessionId: 'replacement-session',
    project: discProject('Replacement session'),
  })
  let state = initial
  let generation = 0
  const owners = createApplicationProjectSaveCommandOwners(() => ({
    saveDialog: async () => null,
    packageWrite: {
      async encodeAndWrite() {
        state = replacement
        generation += 1
        return { status: 'success' }
      },
    },
  }))
  assert.equal(owners.saveProject.availability, 'implemented')
  if (owners.saveProject.availability !== 'implemented') return
  const context: ApplicationLifecycleCommandContext = {
    commandId: 'project.save',
    stateSnapshot: { generation, state },
    getCurrentStateSnapshot: () => ({ generation, state }),
    commitState: () => {
      throw new Error('A stale session must be rejected before adoption.')
    },
    createSessionId: () => 'unused-session',
  }

  const result = await owners.saveProject.executeSaveProject(
    context,
    undefined,
    {
      id: 'stale-save',
      commandId: 'project.save',
      rootScopes: ['lifecycle.transition', 'persistence.write'],
      ownsScope: () => true,
      withScopes: async (_scopes, run) => run(),
    },
  )

  assert.equal(result.status, 'failure')
  if (result.status === 'failure') {
    assert.equal(result.error.code, 'project.save-stale-session')
  }
  assert.equal(state.activeSession?.id, 'replacement-session')
  assert.equal(state.activeSession?.currentPath, null)
  assert.equal(state.activeSession?.persistenceFormat, null)
  assert.equal(state.activeSession?.cleanBaseline, null)
})

test('failed writes preserve the complete prior session and safe taxonomy', async () => {
  const initial = stateFor(
    discProject('Failure Baseline'),
    'sbls-package-v1',
    'existing.sbls',
  )
  const expected = createProjectFileCommandFailure(
    'project.atomic-write.replace-destination',
    'permission-denied',
    'project.atomic-write.replace-destination',
  )
  const harness = createHarness({
    state: initial,
    write: async () => {
      throw expected
    },
  })
  const before = harness.root.getStateSnapshot()
  const result = await harness.root.dispatch('project.save')
  assert.equal(harness.root.getStateSnapshot(), before)
  assert.equal(result.disposition, 'executed')
  if (result.disposition === 'executed') {
    assert.equal(result.result.status, 'failure')
    if (result.result.status === 'failure') {
      assert.equal(
        result.result.error.code,
        'project.atomic-write.replace-destination',
      )
      assert.equal(result.result.error.cause, expected)
    }
  }
})

test('ASCII case-insensitive .sbls eligibility is exact and never rewrites names', () => {
  for (const path of [
    'a.sbls',
    'a.SBLS',
    'folder/name.SbLs',
    'C:\\Project\\name.sBlS',
  ]) assert.equal(hasEligibleSblsPath(path), true, path)
  for (const path of [
    null,
    '',
    '.sbls',
    'name.sbls.json',
    'name.sbls ',
    'name',
  ]) assert.equal(hasEligibleSblsPath(path), false, String(path))
})


test('capacity rejection gives recovery guidance and preserves the session', async () => {
  const expected = createProjectFileCommandFailure(
    'project.file-too-large', 'size-limit-exceeded', 'project-package-write-request',
  )
  const harness = createHarness({
    state: stateFor(discProject('Capacity'), 'sbls-package-v1', 'existing.sbls'),
    write: async () => { throw expected },
  })
  const before = harness.root.getStateSnapshot()
  const result = await harness.root.dispatch('project.save')
  assert.equal(harness.root.getStateSnapshot(), before)
  assert.equal(result.disposition, 'executed')
  if (result.disposition === 'executed' && result.result.status === 'failure') {
    assert.equal(result.result.error.cause, expected)
    assert.match(result.result.error.userMessage, /Reduce image dimensions.*save again/)
  } else assert.fail('Expected a safe capacity failure')
})

test('unsupported legacy image save gives replacement guidance without changing session or source path', async () => {
  const expected = createProjectPackageCommandFailure('project.package.asset-type-unsupported', 'asset-capture')
  const harness = createHarness({
    state: stateFor(discProject('Legacy vector'), 'legacy-json', 'original.sbls.json'),
    dialogResult: 'converted.sbls',
    write: async () => { throw expected },
  })
  const before = harness.root.getStateSnapshot()
  const result = await harness.root.dispatch('project.save')
  assert.equal(harness.root.getStateSnapshot(), before)
  if (result.disposition === 'executed' && result.result.status === 'failure') {
    assert.equal(result.result.error.cause, expected)
    assert.match(result.result.error.userMessage, /Convert SVG.*PNG/)
  } else assert.fail('Expected a safe unsupported-image failure')
})

test('noncanonical legacy image rejection also explains how to replace the image', async () => {
  const expected = createProjectPackageCommandFailure('project.package.asset-type-invalid', 'asset-capture')
  const harness = createHarness({
    state: stateFor(discProject('Legacy image'), 'legacy-json', 'original.sbls.json'),
    dialogResult: 'converted.sbls',
    write: async () => { throw expected },
  })
  const before = harness.root.getStateSnapshot()
  const result = await harness.root.dispatch('project.save')
  assert.equal(harness.root.getStateSnapshot(), before)
  if (result.disposition === 'executed' && result.result.status === 'failure') {
    assert.equal(result.result.error.cause, expected)
    assert.match(result.result.error.userMessage, /Re-export.*PNG/)
  } else assert.fail('Expected a safe image-format failure')
})

test('failed Save As replacement leaves both the session and report safe, then recovers', async () => {
  const initial = stateFor(discProject('private-project-title'), 'sbls-package-v1', 'private-existing.sbls')
  const failed = createProjectFileCommandFailure(
    'project.atomic-write.replace-destination', 'private-category', 'private-native-operation',
  )
  let writeAttempts = 0
  const harness = createHarness({
    state: initial,
    dialogResult: 'private-new-destination.sbls',
    write: async () => {
      if (++writeAttempts === 1) throw failed
      return { status: 'success' }
    },
  })
  const before = harness.root.getStateSnapshot()
  const result = await harness.root.dispatch('project.save-as')
  assert.equal(result.disposition, 'executed')
  if (result.disposition !== 'executed') assert.fail('Save As did not run')
  assert.equal(result.result.status, 'failure')
  assert.equal(result.result.feedback?.message, 'The existing project file could not be replaced safely.')
  assert.equal(harness.root.getStateSnapshot(), before)
  assert.deepEqual(harness.root.getBusyState().occupiedScopes, [])
  const [record] = harness.diagnostics.snapshot().records
  assert.deepEqual([record.commandId, record.status, record.failureCode, record.stage], [
    'project.save-as', 'failure', 'project.atomic-write.replace-destination', 'replace-destination',
  ])
  assert.match(record.operationId ?? '', /^application-command-\d+$/)
  assert.doesNotMatch(harness.diagnostics.toJson(), /private-|cause|permission-denied/)
  const retry = await harness.root.dispatch('project.save-as')
  assert.equal(retry.disposition === 'executed' && retry.result.status, 'success')
  assert.equal(harness.root.getLifecycleState().activeSession?.currentPath, 'private-new-destination.sbls')
  assert.deepEqual(harness.diagnostics.snapshot().records.map(row => row.status), ['failure', 'success'])
})
