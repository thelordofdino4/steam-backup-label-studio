import assert from 'node:assert/strict'
import test from 'node:test'

import {
  createDefaultCaseInsertImageSlot,
} from '../caseInsert/defaults.ts'
import { createBrandingSources } from '../caseInsert/brandingMarkTargetSourcesFixtures.ts'
import {
  createApplicationLifecycleCompositionRoot,
} from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import {
  createLoadedProjectSession,
  createNewProjectSession,
  isProjectSessionDirty,
  type ApplicationLifecycleState,
  type CaseInsertProjectSession,
} from '../lifecycle/projectSession.ts'
import {
  createBlankDiscSavedProject,
} from '../project/blankDiscProject.ts'
import {
  createBlankJewelCaseSavedProject,
} from '../project/caseInsertProjectAdapters.ts'
import {
  createCaseInsertProjectSaveSnapshot,
  createUnattachedCaseInsertLayoutPresetProjectState,
} from '../project/caseInsertPresetProjectPersistence.ts'
import {
  createEmbeddedProjectImageAssetProvenance,
} from '../project/projectAssetStatus.ts'
import { CURRENT_PROJECT_SCHEMA_VERSION } from '../project/projectSchema.ts'
import type {
  ProjectCaseInsertReservedArtworkViewport,
} from '../project/projectTypes.ts'
import {
  CASE_INSERT_PRESET_CATALOG,
  createCaseInsertPresetCatalog,
  type CaseInsertPresetCatalog,
} from '../presets/caseInsertPresetCatalog.ts'
import {
  JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
} from '../presets/builtins/jewelCaseEssentialsCasePreset.ts'
import {
  JEWEL_CASE_ESSENTIALS_CASE_PRESET_V2,
} from '../presets/builtins/jewelCaseEssentialsCasePresetV2.ts'
import {
  createCaseInsertPresetReapplyWarningIdentity,
} from '../presets/caseInsertPresetReapplyIdentity.ts'
import {
  createAppCaseInsertPresetWorkflowOwner,
  type AppCaseInsertPresetWorkflowDecision,
  type AppCaseInsertPresetWorkflowReview,
} from './appCaseInsertPresetWorkflow.ts'
import { stageProjectOpenContents } from './appProjectLoad.ts'
import {
  createCaseInsertPresetPresentationController,
} from './caseInsertPresetPresentationController.ts'

const PRESET = Object.freeze({
  id: JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
  revision: 1,
})

const LATEST_PRESET = Object.freeze({
  id: JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
  revision: 2,
})

const SAMPLE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XMRdAAAAAElFTkSuQmCC'

const CUSTOM_ARTWORK_VIEWPORT: ProjectCaseInsertReservedArtworkViewport = {
  kind: 'sbls/case-insert-artwork-viewport',
  formatVersion: 1,
  templateId: 'jewelCase',
  templateRevision: null,
  coordinateBasis: 'backPanelSafe',
  widthPercent: 24,
  heightPercent: 16,
  focalPosition: { xPercent: 43, yPercent: 57 },
  zoom: 1.3,
}

function requireCaseSession(
  state: ApplicationLifecycleState,
): CaseInsertProjectSession {
  assert.ok(state.activeSession)
  assert.equal(state.activeSession.kind, 'caseInsert')
  if (!state.activeSession || state.activeSession.kind !== 'caseInsert') {
    throw new Error('Expected a Case project session.')
  }
  return state.activeSession
}

function requireReview<Review extends AppCaseInsertPresetWorkflowReview>(
  result: Readonly<{
    ok: true
    status: 'review-required'
    review: Review
  }> | Readonly<{ ok: false; code: string }>,
): Review {
  assert.equal(result.ok, true, JSON.stringify(result))
  if (!result.ok) throw new Error(result.code)
  return result.review
}

function confirm(
  review: AppCaseInsertPresetWorkflowReview,
): Extract<AppCaseInsertPresetWorkflowDecision, { decision: 'confirm' }> {
  return {
    decision: 'confirm',
    operation: review.operation,
    reviewIdentity: review.reviewIdentity,
    selectedPreset: review.selectedPreset,
    reviewedWarningIds: [...review.warningIds],
    acceptedMaterialConsentRequirementIds: [
      ...review.materialConsentRequirementIds,
    ],
  }
}

function withoutLayouts<T>(value: T): unknown {
  if (Array.isArray(value)) return value.map(withoutLayouts)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).flatMap(([key, nested]) =>
    key === 'layout' ? [] : [[key, withoutLayouts(nested)]]))
}

function createRepresentativeProject() {
  const project = createBlankJewelCaseSavedProject('Workflow Essentials')
  const cover = project.caseInsert.templates.cover
  const tray = project.caseInsert.templates.tray
  cover.background.imageDataUrl = SAMPLE_PNG
  cover.background.imageSource =
    createEmbeddedProjectImageAssetProvenance('Front background')
  cover.background.imageSize = { width: 1, height: 1 }
  cover.background.fit = 'contain'
  cover.titleArtwork.imageDataUrl = SAMPLE_PNG
  cover.titleArtwork.imageSource =
    createEmbeddedProjectImageAssetProvenance('Title artwork')
  cover.titleArtwork.imageSize = { width: 1, height: 1 }
  cover.titleArtwork.enabled = false

  const description = tray.textBlocks.find(
    ({ id }) => id === 'tray-description',
  )!
  description.enabled = true
  description.value = 'Rich description'
  description.contentMode = 'html'
  description.htmlSource = '<p><strong>Rich description</strong></p>'
  description.source = 'steam'
  description.align = 'right'
  description.style.color = '#123456'

  tray.additionalArtworkEnabled = true
  tray.artworkSlots = [3, 1, 2].map((slotNumber) => {
    const slot = createDefaultCaseInsertImageSlot(
      `tray-artwork-${slotNumber}`,
      `Renamed screenshot ${4 - slotNumber}`,
      {
        enabled: slotNumber !== 2,
        fit: slotNumber === 1 ? 'cover' : 'contain',
        layout: { x: slotNumber * 9, y: slotNumber * 11, scale: 0.7 },
      },
    )
    slot.imageDataUrl = SAMPLE_PNG
    slot.imageSource = createEmbeddedProjectImageAssetProvenance(slot.label)
    slot.imageSize = { width: 1, height: 1 }
    return slot
  })
  const customArtwork = createDefaultCaseInsertImageSlot(
    'tray-artwork-custom',
    'Untargeted user artwork',
    { enabled: true, layout: { x: 91, y: 9, scale: 0.42 } },
  )
  customArtwork.reservedArtworkViewport =
    structuredClone(CUSTOM_ARTWORK_VIEWPORT)
  tray.artworkSlots.splice(1, 0, customArtwork)
  return project
}

function workflowSetup() {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'jewel-case-essentials-apply',
      project: createRepresentativeProject(),
    }),
  })
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  return { root, owner, commandIds }
}

test('presentation controller requires explicit selection and completes one production Apply', async () => {
  const { root, owner, commandIds } = workflowSetup()
  const feedback: string[] = []
  const controller = createCaseInsertPresetPresentationController({
    workflow: owner,
    catalog: CASE_INSERT_PRESET_CATALOG,
    publishDispatchFeedback: (dispatch) => feedback.push(dispatch.commandId),
  })
  const initial = controller.getSnapshot()
  assert.equal(initial.inspection.ok, true)
  assert.equal(initial.selectedOptionValue, '')
  assert.equal(initial.options.length, 1)
  assert.equal(controller.beginApplyReview().ok, false)
  assert.deepEqual(commandIds, [])

  assert.equal(controller.selectOption(initial.options[0]!.value).ok, true)
  assert.equal(controller.beginApplyReview().ok, true)
  const reviewed = controller.getSnapshot()
  assert.equal(reviewed.review?.operation, 'apply')
  assert.deepEqual(reviewed.review?.selectedPreset, LATEST_PRESET)
  assert.deepEqual(commandIds, [])
  const incomplete = await controller.confirmReview()
  assert.equal(incomplete.ok, false)
  assert.equal(incomplete.code, 'case.layoutPreset.decision-incomplete')
  assert.deepEqual(commandIds, [])
  assert.equal(
    controller.setWarningAcknowledged('unknown-warning', true).ok,
    false,
  )
  for (const id of reviewed.review!.warningIds) {
    assert.equal(controller.setWarningAcknowledged(id, true).ok, true)
  }
  for (const id of reviewed.review!.materialConsentRequirementIds) {
    assert.equal(controller.setMaterialConsentAccepted(id, true).ok, true)
  }

  const first = controller.confirmReview()
  const duplicate = await controller.confirmReview()
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.code, 'case.layoutPreset.confirmation-pending')
  const firstResult = await first
  assert.equal(firstResult.ok, true, JSON.stringify(firstResult))
  assert.deepEqual(commandIds, ['case.layoutPreset.apply'])
  assert.deepEqual(feedback, ['case.layoutPreset.apply'])
  const completed = controller.getSnapshot()
  assert.equal(completed.review, null)
  assert.equal(completed.inspection.ok, true)
  if (completed.inspection.ok) {
    assert.equal(completed.inspection.status, 'attached')
    if (completed.inspection.status === 'attached') {
      assert.equal(completed.inspection.configuration.preset.revision, 2)
    }
  }
  assert.equal(
    requireCaseSession(root.getLifecycleState())
      .caseInsertPresetApplication.attachment.status,
    'attached',
  )
})

test('latest selection, Apply review, and review cancellation leave a clean blank Case session unchanged', () => {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'jewel-case-essentials-nonmutating-review',
      currentPath: 'C:\\projects\\clean-case.sbls',
      persistenceFormat: 'sbls-package-v1',
      project: createBlankJewelCaseSavedProject('Clean Case'),
    }),
  })
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const controller = createCaseInsertPresetPresentationController({
    workflow: owner,
    catalog: CASE_INSERT_PRESET_CATALOG,
    publishDispatchFeedback: () => {
      throw new Error('Review-only interaction must not publish feedback.')
    },
  })
  const before = root.getLifecycleState()
  const source = requireCaseSession(before)
  assert.equal(isProjectSessionDirty(source), false)
  assert.deepEqual(
    source.project.caseInsert.templates.tray.artworkSlots,
    [],
  )

  const option = controller.getSnapshot().options[0]
  assert.ok(option)
  assert.equal(option.revision, 2)
  assert.equal(controller.selectOption(option.value).ok, true)
  assert.strictEqual(root.getLifecycleState(), before)
  assert.equal(controller.beginApplyReview().ok, true)
  assert.strictEqual(root.getLifecycleState(), before)
  assert.equal(controller.getSnapshot().review?.operation, 'apply')

  controller.cancelReview()
  assert.equal(controller.getSnapshot().review, null)
  assert.strictEqual(root.getLifecycleState(), before)
  const after = requireCaseSession(root.getLifecycleState())
  assert.equal(isProjectSessionDirty(after), false)
  assert.deepEqual(after.project.caseInsert.templates.tray.artworkSlots, [])
  assert.deepEqual(commandIds, [])
  root.dispose()
})

test('explicit production Apply preserves content and dispatches one atomic lifecycle command', async () => {
  const { root, owner, commandIds } = workflowSetup()
  const source = requireCaseSession(root.getLifecycleState())
  const sourceProject = structuredClone(source.project)
  const stateBeforePlanning = root.getLifecycleState()
  const invalid = owner.beginApply({
    selectedPreset: {
      id: JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
    } as typeof PRESET,
    requestedScope: { kind: 'complete' },
  })
  assert.equal(invalid.ok, false)
  if (!invalid.ok) assert.equal(
    invalid.code,
    'case.layoutPreset.selection-invalid',
  )

  const first = owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  })
  const second = owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  })
  assert.deepEqual(second, first)
  assert.strictEqual(root.getLifecycleState(), stateBeforePlanning)
  assert.deepEqual(commandIds, [])
  const review = requireReview(first)
  assert.ok(Object.isFrozen(review))
  assert.deepEqual(review.selectedPreset, PRESET)
  assert.deepEqual(
    review.plan.skips.filter(
      ({ kind }) => kind === 'missing-optional-target',
    ),
    [],
  )
  assert.deepEqual(
    review.plan.assignments
      .filter(({ roleId }) => roleId === 'screenshots')
      .map(({ object }) => ({
        bindingId: object.bindingId,
        runtimeId: object.runtimeId,
      })),
    [
      { bindingId: 'tray-artwork-1', runtimeId: 'tray-artwork-1' },
      { bindingId: 'tray-artwork-3', runtimeId: 'tray-artwork-3' },
      { bindingId: 'tray-artwork-2', runtimeId: 'tray-artwork-2' },
    ],
  )

  const completed = await owner.complete(review, confirm(review))
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.deepEqual(commandIds, ['case.layoutPreset.apply'])
  const installed = requireCaseSession(root.getLifecycleState())
  assert.equal(installed.id, source.id)
  assert.equal(installed.revision, source.revision + 1)
  assert.equal(installed.caseInsertPresetApplication.attachment.status, 'attached')
  if (installed.caseInsertPresetApplication.attachment.status === 'attached') {
    assert.deepEqual(
      installed.caseInsertPresetApplication.attachment.configuration.preset,
      {
        id: JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
        revision: 1,
        source: 'builtin',
      },
    )
  }
  assert.deepEqual(withoutLayouts(installed.project), withoutLayouts(sourceProject))
  assert.deepEqual(
    installed.project.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-custom',
    ),
    sourceProject.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-custom',
    ),
  )
  const customArtwork = installed.project.caseInsert.templates.tray
    .artworkSlots.find(({ id }) => id === 'tray-artwork-custom')
  assert.deepEqual(
    customArtwork?.reservedArtworkViewport,
    CUSTOM_ARTWORK_VIEWPORT,
  )
  if (installed.caseInsertPresetApplication.attachment.status === 'attached') {
    assert.equal(
      installed.caseInsertPresetApplication.attachment.configuration.ownedFields
        .some(({ address }) =>
          address.bindingId === 'tray-artwork-custom' ||
          address.runtimeObjectId === 'tray-artwork-custom'),
      false,
    )
  }
  const inspection = owner.inspectCurrent()
  assert.equal(inspection.ok, true)
  if (inspection.ok && inspection.status === 'attached') {
    assert.equal(inspection.customization.ok, true)
    if (inspection.customization.ok) {
      assert.equal(inspection.customization.status, 'clean')
    }
  }
  assert.deepEqual(
    installed.project.caseInsert.templates.tray.titleArtwork,
    sourceProject.caseInsert.templates.tray.titleArtwork,
  )
  assert.deepEqual(
    installed.project.caseInsert.templates.cover.textBlocks.find(
      ({ id }) => id === 'cover-title-text',
    ),
    sourceProject.caseInsert.templates.cover.textBlocks.find(
      ({ id }) => id === 'cover-title-text',
    ),
  )
  assert.deepEqual(
    installed.project.caseInsert.templates.tray.artworkSlots
      .filter(({ id }) => /^tray-artwork-[123]$/.test(id))
      .map(({ id, layout }) => ({ id, x: layout.x, y: layout.y, scale: layout.scale })),
    [
      { id: 'tray-artwork-3', x: 83, y: 78, scale: 0.16 },
      { id: 'tray-artwork-1', x: 17, y: 78, scale: 0.16 },
      { id: 'tray-artwork-2', x: 50, y: 78, scale: 0.16 },
    ],
  )
})

test('missing optional screenshots skip without creation and stale Apply cannot mutate', async () => {
  const { root, owner, commandIds } = workflowSetup()
  const source = requireCaseSession(root.getLifecycleState())
  const noScreenshots = structuredClone(source.project)
  noScreenshots.caseInsert.templates.tray.artworkSlots =
    noScreenshots.caseInsert.templates.tray.artworkSlots.filter(
      ({ id }) => !/^tray-artwork-[123]$/.test(id),
    )
  assert.equal(root.commitCaseArtworkGroup({
    sessionId: source.id, expectedRevision: source.revision,
    pane: 'tray', group: noScreenshots.caseInsert.templates.tray,
  }), 'committed')
  const review = requireReview(owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.deepEqual(
    review.plan.skips
      .filter(({ kind }) => kind === 'missing-optional-target')
      .map((skip) => skip.kind === 'missing-optional-target'
        ? skip.objectId
        : null),
    ['tray-artwork-1', 'tray-artwork-3', 'tray-artwork-2'],
  )
  const current = requireCaseSession(root.getLifecycleState())
  const edited = structuredClone(current.project)
  edited.title = 'Edited after review'
  assert.equal(root.synchronizeCurrentProject({
    sessionId: current.id, expectedRevision: current.revision,
    kind: 'caseInsert',
    project: edited,
  }), 'synchronized')
  const beforeStaleCompletion = root.getLifecycleState()
  const stale = await owner.complete(review, confirm(review))
  assert.equal(stale.ok, false)
  if (!stale.ok) assert.equal(stale.status, 'stale-review')
  assert.strictEqual(root.getLifecycleState(), beforeStaleCompletion)
  assert.deepEqual(commandIds, [])
  assert.deepEqual(
    requireCaseSession(root.getLifecycleState())
      .project.caseInsert.templates.tray.artworkSlots.map(({ id }) => id),
    ['tray-artwork-custom'],
  )
})

test('Disc projects reject the production selection without lifecycle mutation', () => {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'disc-incompatible-production-case-preset',
      project: createBlankDiscSavedProject(),
    }),
  })
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: root,
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const before = root.getLifecycleState()
  const result = owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  })
  assert.equal(result.ok, false)
  if (!result.ok) assert.equal(result.status, 'incompatible-project-kind')
  assert.strictEqual(root.getLifecycleState(), before)
})

test('Save/Open recovers exact production identity, Reapply stays exact, and catalog-free Detach preserves values', async () => {
  const applied = workflowSetup()
  const applyReview = requireReview(applied.owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.equal((await applied.owner.complete(
    applyReview,
    confirm(applyReview),
  )).ok, true)
  const appliedSession = requireCaseSession(applied.root.getLifecycleState())
  assert.equal(
    appliedSession.caseInsertPresetApplication.attachment.status,
    'attached',
  )
  if (appliedSession.caseInsertPresetApplication.attachment.status !==
      'attached') return
  const saved = createCaseInsertProjectSaveSnapshot(
    appliedSession.project,
    appliedSession.caseInsertPresetApplication,
  )
  assert.equal(saved.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)

  const catalogUnavailableStaged = await stageProjectOpenContents({
    selectedPath: 'C:\\projects\\jewel-case-essentials-no-catalog.sbls',
    contents: JSON.stringify(saved),
    persistenceFormat: 'sbls-package-v1',
    caseInsertBrandingSources: createBrandingSources(),
    caseInsertPresetCatalog: {
      getExact: () => { throw new Error('Catalog unavailable.') },
      getLatest: () => { throw new Error('Catalog unavailable.') },
      resolve: () => { throw new Error('Catalog unavailable.') },
      list: () => { throw new Error('Catalog unavailable.') },
    } satisfies CaseInsertPresetCatalog,
  })
  assert.equal(
    catalogUnavailableStaged.status,
    'success',
    JSON.stringify(catalogUnavailableStaged),
  )
  if (catalogUnavailableStaged.status !== 'success' ||
      catalogUnavailableStaged.value.projectType !== 'caseInsert') return
  assert.deepEqual(
    catalogUnavailableStaged.value.caseInsertPresetRecovery.recoveryStatus,
    { status: 'unavailable', code: 'catalog-unavailable' },
  )
  assert.deepEqual(
    catalogUnavailableStaged.value.normalizedProject.caseInsert.templates.tray
      .artworkSlots.find(({ id }) => id === 'tray-artwork-custom')
      ?.reservedArtworkViewport,
    CUSTOM_ARTWORK_VIEWPORT,
  )
  const catalogUnavailableSession = createLoadedProjectSession({
    sessionId: 'jewel-case-essentials-no-catalog-recovered',
    project: catalogUnavailableStaged.value.normalizedProject,
    currentPath: catalogUnavailableStaged.value.selectedPath,
    persistenceFormat: catalogUnavailableStaged.value.persistenceFormat,
    lastEditorRoute: catalogUnavailableStaged.value.editorRoute,
    caseInsertPresetRecovery:
      catalogUnavailableStaged.value.caseInsertPresetRecovery,
  })
  const catalogUnavailableCaseSession = requireCaseSession(
    catalogUnavailableSession,
  )
  assert.deepEqual(
    catalogUnavailableCaseSession.project.caseInsert.templates.tray
      .artworkSlots.find(({ id }) => id === 'tray-artwork-custom')
      ?.reservedArtworkViewport,
    CUSTOM_ARTWORK_VIEWPORT,
  )
  assert.equal(
    catalogUnavailableCaseSession.caseInsertPresetApplication.attachment.status,
    'attached',
  )
  if (catalogUnavailableCaseSession.caseInsertPresetApplication.attachment
    .status === 'attached') {
    assert.deepEqual(
      catalogUnavailableCaseSession.caseInsertPresetApplication.attachment
        .configuration.ownedFields,
      appliedSession.caseInsertPresetApplication.attachment.configuration
        .ownedFields,
    )
    assert.deepEqual(
      catalogUnavailableCaseSession.caseInsertPresetApplication.attachment
        .configuration.preset,
      appliedSession.caseInsertPresetApplication.attachment.configuration
        .preset,
    )
  }
  assert.deepEqual(
    createCaseInsertProjectSaveSnapshot(
      catalogUnavailableCaseSession.project,
      catalogUnavailableCaseSession.caseInsertPresetApplication,
    ).caseInsertLayoutPreset,
    saved.caseInsertLayoutPreset,
  )

  const staged = await stageProjectOpenContents({
    selectedPath: 'C:\\projects\\jewel-case-essentials.sbls',
    contents: JSON.stringify(saved),
    persistenceFormat: 'sbls-package-v1',
    caseInsertBrandingSources: createBrandingSources(),
    caseInsertPresetCatalog: CASE_INSERT_PRESET_CATALOG,
  })
  assert.equal(staged.status, 'success', JSON.stringify(staged))
  if (staged.status !== 'success' || staged.value.projectType !== 'caseInsert') {
    return
  }
  assert.deepEqual(staged.value.caseInsertPresetRecovery.recoveryStatus, {
    status: 'stale',
    savedRevision: 1,
    latestAvailableRevision: 2,
    customization: 'clean',
  })
  const recoveredSession = createLoadedProjectSession({
    sessionId: 'jewel-case-essentials-recovered',
    project: staged.value.normalizedProject,
    currentPath: staged.value.selectedPath,
    persistenceFormat: staged.value.persistenceFormat,
    lastEditorRoute: staged.value.editorRoute,
    caseInsertPresetRecovery: staged.value.caseInsertPresetRecovery,
  })
  const root = createApplicationLifecycleCompositionRoot({
    initialState: recoveredSession,
  })
  const commandIds: string[] = []
  const lifecycle = {
    getLifecycleState: () => root.getLifecycleState(),
    dispatch: async <Value = void>(commandId: string, input?: unknown) => {
      commandIds.push(commandId)
      return root.dispatch<Value>(commandId, input)
    },
  }

  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle,
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const inspection = owner.inspectCurrent()
  assert.equal(inspection.ok, true)
  if (inspection.ok) {
    assert.equal(inspection.status, 'attached')
    assert.deepEqual(inspection.recoveryStatus, {
      status: 'stale',
      savedRevision: 1,
      latestAvailableRevision: 2,
      customization: 'clean',
    })
    if (inspection.status === 'attached') {
      assert.equal(
        inspection.configuration.preset.id,
        JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
      )
      assert.equal(inspection.configuration.preset.revision, 1)
    }
  }
  assert.deepEqual(commandIds, [])

  assert.equal(
    CASE_INSERT_PRESET_CATALOG.getLatest(
      JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
    )?.revision,
    2,
  )
  assert.deepEqual(commandIds, [])
  const reapplyFeedback: string[] = []
  const reapplyController = createCaseInsertPresetPresentationController({
    workflow: owner,
    catalog: CASE_INSERT_PRESET_CATALOG,
    publishDispatchFeedback: (dispatch) =>
      reapplyFeedback.push(dispatch.commandId),
  })
  assert.equal(reapplyController.beginReapplyReview().ok, true)
  const exactReview = reapplyController.getSnapshot().review
  assert.ok(exactReview)
  assert.equal(exactReview.operation, 'reapply')
  if (exactReview.operation !== 'reapply') return
  assert.equal(exactReview.selectedPreset.revision, 1)
  assert.equal(exactReview.plan.preset.selectedRevision, 1)
  for (const id of exactReview.warningIds) {
    reapplyController.setWarningAcknowledged(id, true)
  }
  for (const id of exactReview.materialConsentRequirementIds) {
    reapplyController.setMaterialConsentAccepted(id, true)
  }
  const reapplied = await reapplyController.confirmReview()
  assert.equal(reapplied.ok, true, JSON.stringify(reapplied))
  assert.deepEqual(commandIds, ['case.layoutPreset.reapply'])
  assert.deepEqual(reapplyFeedback, ['case.layoutPreset.reapply'])
  const afterExactReapply = reapplyController.getSnapshot().inspection
  assert.equal(afterExactReapply.ok, true)
  if (afterExactReapply.ok) {
    assert.deepEqual(afterExactReapply.recoveryStatus, {
      status: 'stale',
      savedRevision: 1,
      latestAvailableRevision: 2,
      customization: 'clean',
    })
    if (afterExactReapply.status === 'attached') {
      assert.equal(afterExactReapply.configuration.preset.revision, 1)
    }
  }

  const detachRoot = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'jewel-case-essentials-detach-recovered',
      project: staged.value.normalizedProject,
      currentPath: staged.value.selectedPath,
      persistenceFormat: staged.value.persistenceFormat,
      lastEditorRoute: staged.value.editorRoute,
      caseInsertPresetRecovery: staged.value.caseInsertPresetRecovery,
    }),
  })
  const detachCommandIds: string[] = []
  const detachLifecycle = {
    getLifecycleState: () => detachRoot.getLifecycleState(),
    dispatch: async <Value = void>(commandId: string, input?: unknown) => {
      detachCommandIds.push(commandId)
      return detachRoot.dispatch<Value>(commandId, input)
    },
  }
  const beforeDetach = structuredClone(requireCaseSession(
    detachRoot.getLifecycleState(),
  ).project)
  const emptyCatalog = createCaseInsertPresetCatalog()
  assert.equal(emptyCatalog.ok, true)
  if (!emptyCatalog.ok) return
  const catalogFreeOwner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: detachLifecycle,
    catalog: emptyCatalog.catalog,
  })
  const stillAttached = catalogFreeOwner.inspectCurrent()
  assert.equal(stillAttached.ok, true)
  if (stillAttached.ok) assert.equal(stillAttached.status, 'attached')
  const detachFeedback: string[] = []
  const detachController = createCaseInsertPresetPresentationController({
    workflow: catalogFreeOwner,
    catalog: emptyCatalog.catalog,
    publishDispatchFeedback: (dispatch) =>
      detachFeedback.push(dispatch.commandId),
  })
  assert.equal(detachController.beginDetachReview().ok, true)
  const detachReview = detachController.getSnapshot().review
  assert.ok(detachReview)
  for (const id of detachReview.warningIds) {
    detachController.setWarningAcknowledged(id, true)
  }
  for (const id of detachReview.materialConsentRequirementIds) {
    detachController.setMaterialConsentAccepted(id, true)
  }
  const detached = await detachController.confirmReview()
  assert.equal(detached.ok, true)
  assert.deepEqual(commandIds, ['case.layoutPreset.reapply'])
  assert.deepEqual(detachCommandIds, ['case.layoutPreset.detach'])
  assert.deepEqual(detachFeedback, ['case.layoutPreset.detach'])
  const detachedSession = requireCaseSession(detachRoot.getLifecycleState())
  assert.equal(
    detachedSession.caseInsertPresetApplication.attachment.status,
    'unattached',
  )
  assert.deepEqual(detachedSession.project, beforeDetach)
  assert.deepEqual(
    detachedSession.project.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-custom',
    )?.reservedArtworkViewport,
    CUSTOM_ARTWORK_VIEWPORT,
  )
})

test('revision-1 exact Reapply stays stale without creating slots, viewports, or upgrading', async () => {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'jewel-case-essentials-v1-exact-reapply',
      project: createBlankJewelCaseSavedProject('Exact revision 1'),
    }),
  })
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const applyReview = requireReview(owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.equal((await owner.complete(
    applyReview,
    confirm(applyReview),
  )).ok, true)
  const applied = requireCaseSession(root.getLifecycleState())
  assert.deepEqual(
    applied.caseInsertPresetApplication.recoveryStatus,
    {
      status: 'stale',
      savedRevision: 1,
      latestAvailableRevision: 2,
      customization: 'clean',
    },
  )
  assert.deepEqual(
    applied.project.caseInsert.templates.tray.artworkSlots,
    [],
  )

  const inspection = owner.inspectCurrent()
  assert.equal(inspection.ok, true)
  if (!inspection.ok || inspection.status !== 'attached') return
  assert.equal(inspection.configuration.preset.revision, 1)
  assert.deepEqual(inspection.recoveryStatus, {
    status: 'stale',
    savedRevision: 1,
    latestAvailableRevision: 2,
    customization: 'clean',
  })

  const reapplyReview = requireReview(owner.beginReapply({
    selectedPreset: PRESET,
    customizedFieldPolicies: [],
  }))
  assert.equal(reapplyReview.operation, 'reapply')
  if (reapplyReview.operation !== 'reapply') return
  assert.equal(reapplyReview.plan.preset.selectedRevision, 1)
  assert.equal('objectCreationActions' in reapplyReview.plan, false)
  assert.equal('artworkViewportActions' in reapplyReview.plan, false)
  assert.equal((await owner.complete(
    reapplyReview,
    confirm(reapplyReview),
  )).ok, true)

  const reapplied = requireCaseSession(root.getLifecycleState())
  assert.deepEqual(commandIds, [
    'case.layoutPreset.apply',
    'case.layoutPreset.reapply',
  ])
  assert.deepEqual(reapplied.project.caseInsert.templates.tray.artworkSlots, [])
  assert.equal(reapplied.caseInsertPresetApplication.attachment.status,
    'attached')
  if (reapplied.caseInsertPresetApplication.attachment.status === 'attached') {
    assert.equal(
      reapplied.caseInsertPresetApplication.attachment.configuration.preset
        .revision,
      1,
    )
  }
  assert.deepEqual(
    reapplied.caseInsertPresetApplication.recoveryStatus,
    {
      status: 'stale',
      savedRevision: 1,
      latestAvailableRevision: 2,
      customization: 'clean',
    },
  )
  root.dispose()
})

test('revision-2 review plans three exact empty screenshot slots and one atomic Apply creates their Cover viewports', async () => {
  assert.deepEqual(
    CASE_INSERT_PRESET_CATALOG.getExact(
      JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID,
      2,
    ),
    JEWEL_CASE_ESSENTIALS_CASE_PRESET_V2,
  )
  const project = createBlankJewelCaseSavedProject('Viewport-aware preset')
  assert.deepEqual(project.caseInsert.templates.tray.artworkSlots, [])
  const sourceAdditionalArtworkEnabled =
    project.caseInsert.templates.tray.additionalArtworkEnabled
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'jewel-case-essentials-v2-missing-screenshots',
      project,
    }),
  })
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const beforeReview = root.getLifecycleState()
  const review = requireReview(owner.beginApply({
    selectedPreset: LATEST_PRESET,
    requestedScope: { kind: 'complete' },
  }))

  assert.strictEqual(root.getLifecycleState(), beforeReview)
  assert.deepEqual(commandIds, [])
  assert.deepEqual(
    review.plan.objectCreationActions.map((action) => ({
      objectId: action.target.runtimeObjectId,
      label: action.canonicalInitialObject.label,
      review: action.review.actionLabel,
      initialState: action.review.initialStateLabel,
    })).sort((left, right) => left.objectId.localeCompare(right.objectId)),
    [1, 2, 3].map((number) => ({
      objectId: `tray-artwork-${number}`,
      label: `Artwork ${number}`,
      review: `Create empty Screenshot ${number} slot`,
      initialState: 'Empty and disabled',
    })),
  )
  assert.deepEqual(
    review.plan.artworkViewportActions.map(({ target, targetOrigin, review }) => ({
      objectId: target.runtimeObjectId,
      targetOrigin,
      fitting: review.fittingLabel,
      sourceState: review.sourceStateLabel,
    })).sort((left, right) => left.objectId.localeCompare(right.objectId)),
    [1, 2, 3].map((number) => ({
      objectId: `tray-artwork-${number}`,
      targetOrigin: 'planned-creation',
      fitting: 'Cover',
      sourceState:
        'Future artwork fitting is deferred until an image is selected',
    })),
  )
  assert.equal(
    review.plan.warnings.filter(({ kind }) =>
      kind === 'artwork-cover-fitting-deferred').length,
    3,
  )
  assert.equal(
    review.plan.materialConsentRequirements.some(({ kind }) =>
      kind === 'material-visible-clipping'),
    false,
  )

  const completed = await owner.complete(review, confirm(review))
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.deepEqual(commandIds, ['case.layoutPreset.apply'])
  const installed = requireCaseSession(root.getLifecycleState())
  const tray = installed.project.caseInsert.templates.tray
  assert.deepEqual(
    tray.artworkSlots.map(({ id }) => id),
    ['tray-artwork-1', 'tray-artwork-2', 'tray-artwork-3'],
  )
  assert.equal(
    tray.additionalArtworkEnabled,
    sourceAdditionalArtworkEnabled,
  )
  const screenshotSlots = tray.artworkSlots
    .filter(({ id }) => /^tray-artwork-[123]$/.test(id))
    .sort((left, right) => left.id.localeCompare(right.id))
  assert.equal(screenshotSlots.length, 3)
  for (const [index, slot] of screenshotSlots.entries()) {
    const number = index + 1
    assert.equal(slot.id, `tray-artwork-${number}`)
    assert.equal(slot.label, `Artwork ${number}`)
    assert.equal(slot.enabled, false)
    assert.equal(slot.imageDataUrl, null)
    assert.equal(slot.imageSource, null)
    assert.equal(slot.imageSize, null)
    assert.equal(slot.defaultSteamLogo, null)
    assert.equal(slot.fit, 'cover')
    assert.deepEqual(slot.layout, {
      x: [17, 50, 83][index],
      y: 78,
      scale: 1,
      rotation: 0,
    })
    assert.deepEqual(slot.reservedArtworkViewport, {
      kind: 'sbls/case-insert-artwork-viewport',
      formatVersion: 1,
      templateId: 'jewelCase',
      templateRevision: null,
      coordinateBasis: 'backPanelSafe',
      widthPercent: 26,
      heightPercent: 16,
      focalPosition: { xPercent: 50, yPercent: 50 },
      zoom: 1,
    })
  }
  const attachment = installed.caseInsertPresetApplication.attachment
  assert.equal(attachment.status, 'attached')
  if (attachment.status !== 'attached') return
  assert.equal(attachment.configuration.preset.revision, 2)
  assert.equal(attachment.configuration.formatVersion, 3)
  const screenshotOwnedFields = attachment.configuration.ownedFields
    .filter(({ address }) => /^tray-artwork-[123]$/.test(address.bindingId))
  for (const number of [1, 2, 3]) {
    const ownedFieldIds = screenshotOwnedFields
      .filter(({ address }) => address.bindingId === `tray-artwork-${number}`)
      .map(({ address }) => address.fieldId)
      .sort()
    assert.deepEqual(ownedFieldIds, [
      'image-fit',
      'layout-scale',
      'layout-x',
      'layout-y',
      'object-presence',
      'reserved-artwork-viewport',
    ])
  }
})

test('production revision-2 Reapply recomputes current Cover clipping and installs once after exact review consent', async () => {
  const project = createBlankJewelCaseSavedProject('Viewport Reapply')
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'jewel-case-essentials-v2-reapply',
      project,
    }),
  })
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const applyReview = requireReview(owner.beginApply({
    selectedPreset: LATEST_PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.equal((await owner.complete(
    applyReview,
    confirm(applyReview),
  )).ok, true)
  assert.deepEqual(commandIds, ['case.layoutPreset.apply'])

  const applied = requireCaseSession(root.getLifecycleState())
  const withCurrentArtwork = structuredClone(applied.project)
  const screenshot = withCurrentArtwork.caseInsert.templates.tray.artworkSlots
    .find(({ id }) => id === 'tray-artwork-1')
  assert.ok(screenshot)
  if (!screenshot) throw new Error('Expected the first screenshot slot.')
  screenshot.imageDataUrl = SAMPLE_PNG
  screenshot.imageSource = createEmbeddedProjectImageAssetProvenance(
    'Current square screenshot',
  )
  screenshot.imageSize = { width: 1, height: 1 }
  assert.equal(root.commitCaseArtworkGroup({
    sessionId: applied.id, expectedRevision: applied.revision,
    pane: 'tray', group: withCurrentArtwork.caseInsert.templates.tray,
  }), 'committed')
  commandIds.length = 0

  const sourceBeforeReapply = requireCaseSession(root.getLifecycleState())
  const imageBeforeReapply = structuredClone(
    sourceBeforeReapply.project.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-1',
    ),
  )
  const reapplyReview = requireReview(owner.beginReapply({
    selectedPreset: LATEST_PRESET,
    customizedFieldPolicies: [],
  }))
  assert.equal(reapplyReview.operation, 'reapply')
  if (reapplyReview.operation !== 'reapply') return
  assert.equal(reapplyReview.plan.formatVersion, 3)
  assert.deepEqual(reapplyReview.selectedPreset, LATEST_PRESET)
  const clippingWarnings = reapplyReview.plan.warnings.filter(
    ({ kind }) => kind === 'material-visible-clipping',
  )
  const clippingRequirements =
    reapplyReview.plan.materialConsentRequirements.filter(
      ({ kind }) => kind === 'material-visible-clipping',
    )
  assert.equal(clippingWarnings.length, 1)
  assert.equal(clippingRequirements.length, 1)
  assert.deepEqual(
    reapplyReview.warningIds,
    reapplyReview.plan.warnings.map(
      createCaseInsertPresetReapplyWarningIdentity,
    ),
  )
  assert.deepEqual(
    reapplyReview.materialConsentRequirementIds,
    reapplyReview.plan.materialConsentRequirements.map(({ id }) => id),
  )
  assert.equal(
    clippingRequirements[0]?.evidence.warningId,
    clippingWarnings[0]?.id,
  )
  assert.match(
    clippingWarnings[0]!.id,
    /^case:preset-warning:v1:artwork-visible-clipping:/,
  )
  assert.match(
    clippingRequirements[0]!.id,
    /^case:preset-consent:v1:artwork-visible-clipping:/,
  )
  assert.deepEqual(commandIds, [])

  const completed = await owner.complete(
    reapplyReview,
    confirm(reapplyReview),
  )
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.deepEqual(commandIds, ['case.layoutPreset.reapply'])
  const installed = requireCaseSession(root.getLifecycleState())
  assert.equal(installed.id, sourceBeforeReapply.id)
  assert.notStrictEqual(installed, sourceBeforeReapply)
  assert.equal(installed.caseInsertPresetApplication.attachment.status, 'attached')
  if (installed.caseInsertPresetApplication.attachment.status === 'attached') {
    assert.equal(
      installed.caseInsertPresetApplication.attachment.configuration.preset
        .revision,
      2,
    )
  }
  assert.deepEqual(
    installed.project.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-1',
    ),
    imageBeforeReapply,
  )
  root.dispose()
})

test('production revision-2 Detach is catalog-independent and preserves every created slot value', async () => {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({
      sessionId: 'jewel-case-essentials-v2-detach',
      project: createBlankJewelCaseSavedProject('Viewport Detach'),
    }),
  })
  const applyOwner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: root,
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const applyReview = requireReview(applyOwner.beginApply({
    selectedPreset: LATEST_PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.equal((await applyOwner.complete(
    applyReview,
    confirm(applyReview),
  )).ok, true)

  const applied = requireCaseSession(root.getLifecycleState())
  const customized = structuredClone(applied.project)
  const screenshot = customized.caseInsert.templates.tray.artworkSlots.find(
    ({ id }) => id === 'tray-artwork-2',
  )
  assert.ok(screenshot)
  if (!screenshot) throw new Error('Expected the second screenshot slot.')
  screenshot.label = 'User screenshot label'
  screenshot.enabled = true
  screenshot.imageDataUrl = SAMPLE_PNG
  screenshot.imageSource = createEmbeddedProjectImageAssetProvenance(
    'User screenshot source',
  )
  screenshot.imageSize = { width: 1, height: 1 }
  screenshot.frame = {
    ...screenshot.frame,
    enabled: true,
    color: '#123456',
  }
  screenshot.fit = 'contain'
  screenshot.layout = {
    ...screenshot.layout,
    x: 41,
    y: 67,
    scale: 0.82,
    rotation: 13,
  }
  screenshot.reservedArtworkViewport = structuredClone(CUSTOM_ARTWORK_VIEWPORT)
  assert.equal(root.commitCaseArtworkGroup({
    sessionId: applied.id, expectedRevision: applied.revision,
    pane: 'tray', group: customized.caseInsert.templates.tray,
  }), 'committed')

  const emptyCatalog = createCaseInsertPresetCatalog()
  assert.equal(emptyCatalog.ok, true)
  if (!emptyCatalog.ok) return
  const commandIds: string[] = []
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: {
      getLifecycleState: () => root.getLifecycleState(),
      dispatch: async <Value = void>(commandId: string, input?: unknown) => {
        commandIds.push(commandId)
        return root.dispatch<Value>(commandId, input)
      },
    },
    catalog: emptyCatalog.catalog,
  })
  const beforeDetach = requireCaseSession(root.getLifecycleState())
  const expectedProject = structuredClone(beforeDetach.project)
  const review = requireReview(owner.beginDetach())
  assert.equal(review.operation, 'detach')
  assert.deepEqual(commandIds, [])

  const completed = await owner.complete(review, confirm(review))
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.deepEqual(commandIds, ['case.layoutPreset.detach'])
  const detached = requireCaseSession(root.getLifecycleState())
  assert.equal(detached.caseInsertPresetApplication.attachment.status,
    'unattached')
  assert.deepEqual(detached.project, expectedProject)
  assert.deepEqual(
    detached.project.caseInsert.templates.tray.artworkSlots.map(({ id }) => id),
    ['tray-artwork-1', 'tray-artwork-2', 'tray-artwork-3'],
  )
  assert.deepEqual(
    detached.project.caseInsert.templates.tray.artworkSlots.find(
      ({ id }) => id === 'tray-artwork-2',
    ),
    screenshot,
  )
  root.dispose()
})

test('visually matching explicit detached persistence remains detached after Open', async () => {
  const applied = workflowSetup()
  const review = requireReview(applied.owner.beginApply({
    selectedPreset: PRESET,
    requestedScope: { kind: 'complete' },
  }))
  assert.equal((await applied.owner.complete(review, confirm(review))).ok, true)
  const session = requireCaseSession(applied.root.getLifecycleState())
  const saved = createCaseInsertProjectSaveSnapshot(
    session.project,
    session.caseInsertPresetApplication,
  )
  saved.caseInsertLayoutPreset =
    createUnattachedCaseInsertLayoutPresetProjectState(
      session.caseInsertPresetApplication.applicationRevision,
    )

  const staged = await stageProjectOpenContents({
    selectedPath: 'C:\\projects\\visually-matching-detached.sbls',
    contents: JSON.stringify(saved),
    persistenceFormat: 'sbls-package-v1',
    caseInsertBrandingSources: createBrandingSources(),
    caseInsertPresetCatalog: CASE_INSERT_PRESET_CATALOG,
  })
  assert.equal(staged.status, 'success', JSON.stringify(staged))
  if (staged.status !== 'success' || staged.value.projectType !== 'caseInsert') {
    return
  }
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({
      sessionId: 'visually-matching-detached-recovered',
      project: staged.value.normalizedProject,
      currentPath: staged.value.selectedPath,
      persistenceFormat: staged.value.persistenceFormat,
      lastEditorRoute: staged.value.editorRoute,
      caseInsertPresetRecovery: staged.value.caseInsertPresetRecovery,
    }),
  })
  const owner = createAppCaseInsertPresetWorkflowOwner({
    lifecycle: root,
    catalog: CASE_INSERT_PRESET_CATALOG,
  })
  const inspection = owner.inspectCurrent()
  assert.equal(inspection.ok, true)
  if (inspection.ok) assert.equal(inspection.status, 'detached')
})
