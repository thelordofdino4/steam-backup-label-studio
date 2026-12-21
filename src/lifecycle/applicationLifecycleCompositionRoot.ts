import { deleteDiscPreviewItem } from './discPreviewDelete.ts'
import { isCurrentDiscStylePlan, type DiscStylePlan } from './discStyleProfilePlan.ts'
import { completeNamedGuideFills, applyDiscPresetSettings } from './discNamedGuideCompletion.ts'
import type { NamedGuideId } from '../presets/discNamedGuideSlots.ts'
import { saveNamedGuidance, pendingNamedSlots } from '../guidedPresets/discNamedGuidance.ts'
import { discPresetSiblingKeys, type DiscPresetSiblingFields } from './discPresetSiblingFields.ts'
export type { DiscPresetSiblingFields } from './discPresetSiblingFields.ts'
import { readDiscPointLayout } from './discLayoutFootprint.ts'
import type { JewelCaseGuideId } from '../templates/caseInsertTemplates.ts'
import { prepareCaseLegalSuggestion, prepareCaseSteamImport, type CaseSteamImport } from './caseSteamOperation.ts'
import { readClosedDataFootprint } from './closedDocumentFootprint.ts'
import { prepareDiscSteamImport, type DiscSteamImportAfterState } from './discSteamOperation.ts'
import { beginLifecyclePerformanceSample, type LifecyclePerformanceObserver } from './lifecyclePerformanceObserver.ts'
import {
  type ApplicationCommandCapability,
  type ApplicationCommandExecutionObserver,
  type ApplicationCommandDispatchResult,
  type ApplicationCommandId,
  type ApplicationLifecycleCommandId,
  type CaseInsertPresetApplicationCommandId,
} from './applicationCommandTypes.ts'
import {
  ApplicationCommandDispatcher,
  ApplicationCommandRegistry,
} from './applicationCommandRegistry.ts'
import {
  createApplicationLifecycleCommandDefinitions,
  type ApplicationLifecycleDefinitionContext,
} from './applicationLifecycleCommandDefinitions.ts'
import {
  createApplicationPngExportCommandDefinition,
  getApplicationPngExportCapability,
  type ApplicationPngExportCommandOwner,
} from './applicationPngExportCommand.ts'
import {
  getApplicationLifecycleCommandOwnerAvailability,
  type ApplicationLifecycleCommandContext,
  type ApplicationLifecycleCommandPorts,
} from './applicationLifecycleCommandPorts.ts'
import {
  createCaseInsertPresetCommandDefinition,
  getCaseInsertPresetSessionApplicationCommandCapability,
} from './caseInsertPresetSessionApplicationCommand.ts'
import {
  createApplicationLifecycleStateStore,
  type ApplicationLifecycleStateSnapshot,
} from './applicationLifecycleStateStore.ts'
import {
  CommandBusyScopeCoordinator,
  type CommandBusyState,
} from './commandBusyScopes.ts'
import {
  executableProjectLifecycleCommandCapabilities,
  type ApplicationTerminationCapabilities,
} from './lifecycleCommandCapabilities.ts'
import type { DiscLegacyProjectProjection } from '../project/createProjectSnapshot.ts'
import type { DiscGuidedSlotId } from '../guidedPresets/discGuidedSlots.ts'
import { omitDiscGuidedSlot, resetDiscGuidedProgress, restoreCompletedDiscGuidedSlot, restoreDiscGuidedSlot } from '../guidedPresets/discGuidedWorkflow.ts'
import { createSavedDiscGuidedLayout, restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import type { DiscTextLayoutSettings } from '../discText/types.ts'
import { normalizeUskRatingValue } from '../project/projectMetadata.ts'
import { createDefaultProjectRatingBadge } from '../project/projectRatingBadge.ts'
import type { ProjectRatingBadge, ProjectTechnicalMarks, ProjectMetadata, RatingBadgeLayout, SavedDiscGuidedLayoutState, SavedDiscProject, SavedProject, TitleArtworkLayout } from '../project/projectTypes.ts'
import {
  replaceActiveDiscDocumentHead,
  replaceActiveCaseDocumentHead,
  synchronizeActiveProjectContent,
  editDiscBackground,
  replaceActiveDiscRemainder,
  type DiscBackgroundEdit,
  type DiscProjectSession,
  synchronizeActiveProjectRoute,
  type ApplicationLifecycleState,
  type ProjectSessionEditorRoute,
  type ProjectSessionId,
} from './projectSession.ts'
import { reconcileDiscRatingLayouts, type DiscRatingLayoutSyncBasis } from './discRatingLayoutSync.ts'
import type { EditorProjectType } from '../editor/editorTypes.ts'
import {
  captureNormalizedProjectSnapshot,
  isCapturedSavedDiscProject,
  replaceCapturedArchiveCode, replaceCapturedCaseExportGuides, replaceCapturedCaseTextListContent, replaceCapturedCaseTextBlockContent, replaceCapturedCaseSpineText, replaceCapturedCaseMetadata, type CaseSpineTextEdit, replaceCapturedCaseArtworkGroup, replaceCapturedCasePrimaryArtwork, replaceCapturedTemplateLogoSlots, replaceCapturedCaseBanner, type CaseBannerEdit, replaceCapturedCaseMarks, type CaseMarkChanges, type CaseMarkRating, replaceCapturedSpineArtwork, caseDocumentOwnersMatch, type NormalizedCaseInsertProject,
  savedDiscBackgroundMatches,
  getNormalizedProjectKind,
  normalizedProjectValueMatches,
  replaceCapturedDiscAdditionalArtwork, type DiscAdditionalArtworkEdit,
  discArtworkKeys, discArtworkMatches, replaceCapturedDiscTitleArtwork, type DiscTitleArtworkEdit,
  discTextProjectionMatches,
  replaceCapturedDiscMetadataSuggestions, type DiscMetadataSuggestionsEdit,
  replaceCapturedDiscBrandingMark, type DiscBrandingMarkEdit, replaceCapturedDiscTechnicalMarks, replaceCapturedDiscPrintedText, type DiscTextContentEdit, type DiscTextVisibilityEdit, type DiscTextAppearanceEdit,
  replaceCapturedDiscGameTextField, type DiscGameTextFieldEdit, replaceCapturedDiscRating, type DiscPrimaryRatingEdit, type DiscRatingAppearanceEdit,
  discGameFields, discGameFieldsMatch, discSettingKeys, discSettingsMatch, flipCapturedDiscBanner, replaceCapturedDiscSetting, type DiscSettingEdit,
} from './canonicalProject.ts'

const UNIMPLEMENTED_TERMINATION = Object.freeze({
  closeWindow: 'unimplemented',
  quit: 'unimplemented',
} as const satisfies ApplicationTerminationCapabilities)

export type ApplicationLifecycleCompositionSnapshot = Readonly<{
  generation: number
  stateGeneration: number
  lifecycle: ApplicationLifecycleState
  busy: CommandBusyState
  capabilities: Readonly<Record<
    ApplicationCommandId,
    ApplicationCommandCapability
  >>
}>

export type ApplicationLifecycleCompositionSubscriber = (
  snapshot: ApplicationLifecycleCompositionSnapshot,
) => void

export type ApplicationLifecycleCompositionRootOptions = Readonly<{
  performanceObserver?: LifecyclePerformanceObserver
  initialState?: ApplicationLifecycleState
  discHistoryLimit?: number
  caseHistoryLimit?: number
  ports?: ApplicationLifecycleCommandPorts
  exportPng?: ApplicationPngExportCommandOwner
  termination?: ApplicationTerminationCapabilities
  getTerminationCapabilities?: () => ApplicationTerminationCapabilities
  canAcceptCommands?: () => boolean
  createOperationId?: () => string
  observeExecution?: ApplicationCommandExecutionObserver
  createSessionId?: () => string
  onSubscriberError?: (error: unknown) => void
}>

const presetCompanionKeys = new Set(['kind', 'fields', 'guidedLayout'])
const guidedCompanionKeys = new Set(['kind', 'guidedLayout'])
const optionalGuidedKey = new Set(['guidedLayout'])
const presetSiblingFootprint = new Set<string>(discPresetSiblingKeys)
const presetTextFootprint = new Set(['layout', 'settings', 'styles'])
const presetBannerFootprint = new Set(['placement', 'bannerColors', 'lockupLayout'])
const presetRatingFootprint = new Set(['layout', 'uskLayout'])
function discRemainderOf(project: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(project).filter(([key]) => key !== 'background'))
}

type DiscSupplementalUskEdit = Readonly<{
  sessionId: ProjectSessionId
  expectedGeneration: number
  ratingValue: string
  placement?: Readonly<{ layout: RatingBadgeLayout; uskLayout: RatingBadgeLayout }>
}>
const discSupplementalUskEditKeys = new Set(['sessionId', 'expectedGeneration', 'ratingValue', 'placement'])

function prepareDiscRatingProjection(
  accepted: DiscProjectSession['project']['ratingBadge'],
  draft: Record<string, unknown>,
  basis?: DiscRatingLayoutSyncBasis,
) {
  if (draft.ratingBadge === accepted) return draft
  if (draft.ratingBadge === undefined) return accepted ? { ...draft, ratingBadge: accepted } : draft
  if (!accepted || !draft.ratingBadge || typeof draft.ratingBadge !== 'object' || Array.isArray(draft.ratingBadge)) {
    throw new TypeError('Invalid Disc rating projection.')
  }
  // Previous editor projections may echo layout. Image and source belong to the accepted badge.
  const echo = draft.ratingBadge as ProjectRatingBadge
  if (echo.source !== accepted.source || echo.customImageDataUrl !== accepted.customImageDataUrl ||
      !normalizedProjectValueMatches(echo.customImageSize, accepted.customImageSize)) {
    throw new TypeError('A legacy projection cannot replace Disc rating artwork.')
  }
  const defaults = createDefaultProjectRatingBadge()
  const badge = (draft.ratingBadge ?? accepted ?? defaults) as NonNullable<SavedDiscProject['ratingBadge']>
  const withValue = {
    ...badge, uskBadge: {
      ...defaults.uskBadge, ...badge.uskBadge,
      ratingValue: accepted?.uskBadge?.ratingValue ?? defaults.uskBadge.ratingValue,
    },
  }
  if (!accepted?.layout || !accepted.uskBadge?.layout) return { ...draft, ratingBadge: withValue }
  if (basis) return { ...draft, ratingBadge: reconcileDiscRatingLayouts(basis, withValue, accepted) }
  // An unversioned compatibility projection can still update unrelated
  // content, but cannot claim that an older layout is a deliberate edit.
  return { ...draft, ratingBadge: {
    ...withValue, layout: accepted.layout,
    uskBadge: { ...withValue.uskBadge, layout: accepted.uskBadge.layout },
  } }
}
export type DiscBackgroundCompoundCompanion =
  | Readonly<{ kind: 'preset'; fields: DiscPresetSiblingFields; guidedLayout?: SavedDiscGuidedLayoutState | null }>
  | Readonly<{ kind: 'guided'; guidedLayout: SavedDiscGuidedLayoutState }>

type DiscTemplateDocumentFields = Required<Pick<SavedDiscProject,
  'template' | 'titleArtwork' | 'additionalArtwork' | 'logoAssets' | 'ratingBadge' |
  'mediaMark' | 'platformMarks' | 'technicalMarks'>> & { discTextLayout: DiscTextLayoutSettings }
const discTemplateDocumentKeys = new Set([
  'template', 'titleArtwork', 'additionalArtwork', 'logoAssets', 'ratingBadge',
  'mediaMark', 'platformMarks', 'technicalMarks', 'discTextLayout',
])
type DiscEditorDocumentEdit = Readonly<{ sessionId: ProjectSessionId; expectedGeneration: number }> &
  (Readonly<{ kind: 'template'; fields: DiscTemplateDocumentFields }> |
   Readonly<{ kind: 'style-profile'; plan: DiscStylePlan }> |
   DiscMetadataSuggestionsEdit | DiscTextAppearanceEdit | DiscTextContentEdit | DiscTextVisibilityEdit | DiscGameTextFieldEdit | DiscPrimaryRatingEdit | DiscRatingAppearanceEdit | DiscAdditionalArtworkEdit | DiscTitleArtworkEdit | DiscBrandingMarkEdit | Readonly<{ kind: 'technical-marks'; marks: ProjectTechnicalMarks }> |
   Readonly<{ kind: 'delete-preview-item'; id: string }> |
   Readonly<{ kind: 'flip-banner'; placement: 'top' | 'bottom'; artworkLayout: TitleArtworkLayout; discTextLayout: DiscTextLayoutSettings }> |
   Readonly<{ kind: 'steam-import'; expectedRevision: number; after: DiscSteamImportAfterState }> |
   Readonly<{ kind: 'reset-title-artwork-layout'; layout: TitleArtworkLayout }> |
   Readonly<{ kind: 'reset-guided-progress' }> |
   Readonly<{ kind: 'omit-named-slot'; slotId: NamedGuideId }> |
   Readonly<{ kind: 'edit-guided-slot'; action: 'omit' | 'include' | 'show-again'; slotId: DiscGuidedSlotId }>)

export interface ApplicationLifecycleCompositionRoot {
  getLifecycleState(): ApplicationLifecycleState
  getStateSnapshot(): ApplicationLifecycleStateSnapshot
  getBusyState(): CommandBusyState
  getLifecycleCommandCapabilities(): Readonly<Record<
    ApplicationLifecycleCommandId,
    ApplicationCommandCapability
  >>
  getApplicationCommandCapabilities(): Readonly<Record<
    ApplicationCommandId,
    ApplicationCommandCapability
  >>
  getSnapshot(): ApplicationLifecycleCompositionSnapshot
  dispatch<Value = void>(
    commandId: ApplicationCommandId,
    input?: unknown,
  ): Promise<ApplicationCommandDispatchResult<Value>>
  dispatch<Value = void>(
    commandId: string,
    input?: unknown,
  ): Promise<ApplicationCommandDispatchResult<Value>>
  commitDiscSupplementalUsk(edit: DiscSupplementalUskEdit): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  stepCaseDocumentHistory(input: Readonly<{
    sessionId: ProjectSessionId; expectedGeneration: number; direction: 'undo' | 'redo'
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseSteamImport(edit: CaseSteamImport & Readonly<{ expectedGeneration: number }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  acknowledgeCaseSteamProjection(input: Readonly<{
    sessionId: ProjectSessionId; expectedGeneration: number; document: NormalizedCaseInsertProject
  }>): 'committed' | 'no-op' | 'stale' | 'invalid'
  preferNamedGuide(session: DiscProjectSession, slotId: NamedGuideId): void
  commitDiscEditorDocumentEdit(edit: DiscEditorDocumentEdit): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  stepDiscDocumentHistory(input: Readonly<{
    sessionId: ProjectSessionId
    expectedGeneration: number
    direction: 'undo' | 'redo'
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseSpineArtwork(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    side: Parameters<typeof replaceCapturedSpineArtwork>[1]
  } & Parameters<typeof replaceCapturedSpineArtwork>[2]>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseMetadata(edit: Readonly<{ sessionId: ProjectSessionId; expectedRevision: number; fields: Partial<ProjectMetadata> }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseMarks(edit: Readonly<{ sessionId: ProjectSessionId; expectedRevision: number; changes: CaseMarkChanges; rating?: CaseMarkRating }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseArchiveCode(edit: Readonly<{
    sessionId: ProjectSessionId
    expectedRevision: number
    code: import('../project/projectTypes.ts').CaseArchiveCode
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseBanner(edit: Readonly<{ sessionId: ProjectSessionId; expectedRevision: number; change: CaseBannerEdit }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseTemplateLogos(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    pane: Parameters<typeof replaceCapturedTemplateLogoSlots>[1]
    slots: Parameters<typeof replaceCapturedTemplateLogoSlots>[2]
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCasePrimaryArtwork(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    pane: Parameters<typeof replaceCapturedCasePrimaryArtwork>[1]
    key: Parameters<typeof replaceCapturedCasePrimaryArtwork>[2]
    slot: Parameters<typeof replaceCapturedCasePrimaryArtwork>[3]
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseArtworkGroup(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    pane: Parameters<typeof replaceCapturedCaseArtworkGroup>[1]
    group: Parameters<typeof replaceCapturedCaseArtworkGroup>[2]
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseSpineText(edit: Readonly<{ sessionId: ProjectSessionId; expectedRevision: number; change: CaseSpineTextEdit }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseLegalSuggestion(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number; text: string
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseTextBlockContent(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    pane: Parameters<typeof replaceCapturedCaseTextBlockContent>[1]; id: string
    content: Parameters<typeof replaceCapturedCaseTextBlockContent>[3]
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseTextListContent(edit: Readonly<{
    sessionId: ProjectSessionId; expectedRevision: number
    pane: Parameters<typeof replaceCapturedCaseTextListContent>[1]; id: string
    content: Parameters<typeof replaceCapturedCaseTextListContent>[3]
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitCaseExportGuides(edit: Readonly<{
    sessionId: ProjectSessionId
    expectedRevision: number
    guideIds: readonly JewelCaseGuideId[]
    checked: boolean
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  commitDiscSetting(edit: Readonly<{
    sessionId: ProjectSessionId
    expectedRevision: number
    operation: DiscSettingEdit
  }>): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  canCommitDiscBackground(): boolean
  commitDiscBackground(edit: DiscBackgroundEdit): 'committed' | 'no-op' | 'stale' | 'unavailable' | 'invalid'
  commitDiscBackgroundCompound(
    edit: DiscBackgroundEdit,
    companion: DiscBackgroundCompoundCompanion,
  ): ReturnType<ApplicationLifecycleCompositionRoot['commitDiscBackground']>
  acknowledgeDiscDocumentRender(input: Readonly<{
    sessionId: ProjectSessionId
    project: DiscProjectSession['project']
    expectedGeneration: number
  }>): 'stale' | 'invalid' | 'no-op' | 'committed'
  acknowledgeDiscHistoryProjection(input: Readonly<{
    sessionId: ProjectSessionId
    expectedGeneration: number
    projection: DiscLegacyProjectProjection
  }>): 'committed' | 'no-op' | 'stale' | 'invalid'
  synchronizeDiscLegacyProject(input: Readonly<{
    sessionId: ProjectSessionId
    legacy: DiscLegacyProjectProjection
    ratingBasis?: DiscRatingLayoutSyncBasis
  }>): ReturnType<ApplicationLifecycleCompositionRoot['synchronizeCurrentProject']>
  synchronizeCurrentProject(input: Readonly<{
    expectedRevision?: number
    sessionId: ProjectSessionId
    kind: EditorProjectType
    project: SavedProject
    ratingBasis?: DiscRatingLayoutSyncBasis
  }>): 'synchronized' | 'no-op' | 'stale-session' | 'wrong-kind' | 'invalid'
  synchronizeCurrentEditorRoute(input: Readonly<{
    sessionId: ProjectSessionId
    kind: EditorProjectType
    route: ProjectSessionEditorRoute
  }>): 'synchronized' | 'no-op' | 'stale-session' | 'wrong-kind' | 'invalid'
  subscribe(subscriber: ApplicationLifecycleCompositionSubscriber): () => void
  listRegisteredCommandIds(): readonly ApplicationCommandId[]
  refreshCommandCapabilities(): void
  dispose(): void
}

function createDefaultIdGenerator(prefix: string): () => string {
  let nextId = 1
  return () => {
    if (!Number.isSafeInteger(nextId) || nextId <= 0) {
      throw new RangeError(`${prefix} IDs are exhausted.`)
    }
    const id = `${prefix}-${nextId}`
    nextId += 1
    return id
  }
}

function capturePorts(
  ports: ApplicationLifecycleCommandPorts | undefined,
): ApplicationLifecycleCommandPorts {
  return Object.freeze({ ...(ports ?? {}) })
}

export function createApplicationLifecycleCompositionRoot(
  options: ApplicationLifecycleCompositionRootOptions = {},
): ApplicationLifecycleCompositionRoot {
  const ports = capturePorts(options.ports)
  const termination = Object.freeze({
    ...(options.termination ?? UNIMPLEMENTED_TERMINATION),
  })
  const ownerAvailability =
    getApplicationLifecycleCommandOwnerAvailability(ports)
  const createSessionId = options.createSessionId ??
    createDefaultIdGenerator('project-session')
  const stateStore = createApplicationLifecycleStateStore({
    ...(options.initialState ? { initialState: options.initialState } : {}),
    ...(options.discHistoryLimit === undefined ? {} : { discHistoryLimit: options.discHistoryLimit }),
    ...(options.caseHistoryLimit === undefined ? {} : { caseHistoryLimit: options.caseHistoryLimit }),
    ...(options.onSubscriberError
      ? { onSubscriberError: options.onSubscriberError }
      : {}),
  })
  const busyCoordinator = new CommandBusyScopeCoordinator()
  const registry = new ApplicationCommandRegistry<
    ApplicationLifecycleDefinitionContext
  >()
  const dispatcher = new ApplicationCommandDispatcher(registry, {
    busyScopes: busyCoordinator,
    observeExecution: options.observeExecution,
    createOperationId: options.createOperationId ??
      createDefaultIdGenerator('application-command'),
  })
  const subscribers = new Set<ApplicationLifecycleCompositionSubscriber>()
  let generation = 0
  let disposed = false

  const handoffBlocked: ApplicationCommandCapability = Object.freeze({
    canExecute: false,
    reasonCode: 'application.termination-pending',
    userMessage: 'The native close outcome is pending; project commands are paused.',
  })

  function applyCommandAdmission<Id extends string>(
    capabilities: Readonly<Record<Id, ApplicationCommandCapability>>,
  ): Readonly<Record<Id, ApplicationCommandCapability>> {
    if (options.canAcceptCommands?.() !== false) return capabilities
    return Object.freeze(Object.fromEntries(
      Object.keys(capabilities).map(id => [id, handoffBlocked]),
    )) as Readonly<Record<Id, ApplicationCommandCapability>>
  }

  function capabilitiesFor(
    stateSnapshot: ApplicationLifecycleStateSnapshot,
    busy: CommandBusyState,
  ) {
    const lifecycleCapabilities = lifecycleCapabilitiesFor(stateSnapshot, busy)
    const caseInsertPresetCapability =
      getCaseInsertPresetSessionApplicationCommandCapability({
        stateSnapshot,
        busy,
      })
    const caseInsertPresetCapabilities = Object.freeze({
      'case.layoutPreset.apply': caseInsertPresetCapability,
    }) satisfies Readonly<Record<
      CaseInsertPresetApplicationCommandId,
      ApplicationCommandCapability
    >>
    return applyCommandAdmission(Object.freeze({
      ...lifecycleCapabilities,
      'export.png': getApplicationPngExportCapability(options.exportPng, {
        stateSnapshot,
        busy,
      }),
      ...caseInsertPresetCapabilities,
    }))
  }

  function lifecycleCapabilitiesFor(
    stateSnapshot: ApplicationLifecycleStateSnapshot,
    busy: CommandBusyState,
  ) {
    return applyCommandAdmission(executableProjectLifecycleCommandCapabilities({
      lifecycle: stateSnapshot.state,
      busy,
      termination: options.getTerminationCapabilities?.() ?? termination,
      owners: ownerAvailability,
    }))
  }

  function captureSnapshot(
    stateSnapshot: ApplicationLifecycleStateSnapshot,
    busy: CommandBusyState,
  ): ApplicationLifecycleCompositionSnapshot {
    return Object.freeze({
      generation,
      stateGeneration: stateSnapshot.generation,
      lifecycle: stateSnapshot.state,
      busy,
      capabilities: capabilitiesFor(stateSnapshot, busy),
    })
  }

  let cachedSnapshot = captureSnapshot(
    stateStore.getSnapshot(),
    busyCoordinator.getState(),
  )

  function reportSubscriberError(error: unknown) {
    try {
      options.onSubscriberError?.(error)
    } catch {
      // Observer diagnostics cannot interrupt root notification.
    }
  }

  function notifySubscribers(
    stateSnapshot = stateStore.getSnapshot(),
    busy = busyCoordinator.getState(),
  ) {
    generation += 1
    cachedSnapshot = captureSnapshot(stateSnapshot, busy)
    for (const subscriber of [...subscribers]) {
      try {
        subscriber(cachedSnapshot)
      } catch (error) {
        reportSubscriberError(error)
      }
    }
  }

  const unsubscribeState = stateStore.subscribe((stateSnapshot) => {
    notifySubscribers(stateSnapshot, busyCoordinator.getState())
  })
  const unsubscribeBusy = busyCoordinator.subscribe((busy) => {
    notifySubscribers(stateStore.getSnapshot(), busy)
  })

  for (const definition of createApplicationLifecycleCommandDefinitions(ports)) {
    registry.register(definition)
  }
  registry.register(createApplicationPngExportCommandDefinition(options.exportPng))
  registry.register(createCaseInsertPresetCommandDefinition())

  function createCommandContext(
    commandId: ApplicationCommandId,
  ): ApplicationLifecycleDefinitionContext {
    const stateSnapshot = stateStore.getSnapshot()
    const busy = busyCoordinator.getState()
    const baseContext: ApplicationLifecycleCommandContext = Object.freeze({
      commandId,
      stateSnapshot,
      getCurrentStateSnapshot: () => stateStore.getSnapshot(),
      commitState: (expectedGeneration, transition) =>
        stateStore.commitTransition(expectedGeneration, transition,
          commandId === 'case.layoutPreset.apply' ? 'case-transaction' : undefined),
      createSessionId,
    })

    return Object.freeze({
      ...baseContext,
      busy,
      capabilities: capabilitiesFor(stateSnapshot, busy),
    })
  }

  type SyncResult = ReturnType<ApplicationLifecycleCompositionRoot['synchronizeCurrentProject']>
  // Closed #372 compatibility write footprint. Unknown valid persisted fields
  // inherited from the active snapshot are not a legacy UI write target.
  const discLegacyKeys = new Set([
    'schemaVersion', 'projectType', 'editor', 'savedAt',
  ])

  // Older callers may echo document-owned settings. Verify them before accepting legacy fields.
  const discLegacyReadKeys = new Set([...discLegacyKeys, ...discGameFields, ...discSettingKeys, 'logoAssets', 'platformMarks', 'mediaMark', 'ratingBadge', 'technicalMarks', 'template', 'discText', ...discArtworkKeys])
  function readDiscLegacyFields(input: unknown, session: DiscProjectSession) {
    const fields = readClosedDataFootprint(input, discLegacyReadKeys, discLegacyReadKeys)
    if (!fields || !discSettingsMatch(fields, session.project, true) || !discGameFieldsMatch(fields, session.project, true) ||
        !discArtworkMatches(fields, session.project, true) ||
        (Object.hasOwn(fields, 'template') && !normalizedProjectValueMatches(fields.template, session.project.template))) return null
    if (!discTextProjectionMatches(fields.discText, session.project.discText)) return null
    if (Object.hasOwn(fields, 'logoAssets') && !normalizedProjectValueMatches(fields.logoAssets, session.project.logoAssets)) return null
    delete fields.logoAssets
    if (Object.hasOwn(fields, 'platformMarks') && !normalizedProjectValueMatches(fields.platformMarks, session.project.platformMarks)) return null
    delete fields.platformMarks
    if (Object.hasOwn(fields, 'mediaMark') && !normalizedProjectValueMatches(fields.mediaMark, session.project.mediaMark)) return null
    delete fields.mediaMark
    if (Object.hasOwn(fields, 'technicalMarks') && !normalizedProjectValueMatches(fields.technicalMarks, session.project.technicalMarks)) return null
    delete fields.technicalMarks
    delete fields.discText
    for (const key of discGameFields) delete fields[key]
    for (const key of discArtworkKeys) delete fields[key]
    delete fields.template
    for (const key of discSettingKeys) delete fields[key]
    return fields
  }

  function prepareDiscLegacyRemainder(session: DiscProjectSession, legacy: Record<string, unknown>) {
    const remainder = discRemainderOf(session.project)
    for (const key of discLegacyKeys) Reflect.deleteProperty(remainder, key)
    return Object.assign(remainder, legacy)
  }

  function acknowledgeDiscHistoryProjection(
    input: Parameters<ApplicationLifecycleCompositionRoot['acknowledgeDiscHistoryProjection']>[0],
  ) {
    if (disposed) return 'invalid'
    const snapshot = stateStore.getSnapshot()
    const current = snapshot.state.activeSession
    if (!current || current.kind !== 'disc' || snapshot.state.visibleWorkspace !== 'disc' ||
        input.sessionId !== current.id || input.expectedGeneration !== snapshot.generation) return 'stale'
    if (!snapshot.discHistoryProjectionPending) return 'no-op'
    try {
      const legacy = readDiscLegacyFields(input.projection, current)
      if (!legacy || replaceActiveDiscRemainder(snapshot.state, current,
        prepareDiscLegacyRemainder(current, legacy)) !== snapshot.state) return 'invalid'
      return stateStore.acknowledgeDocumentProjection(snapshot.generation, 'disc').status
    } catch {
      return 'invalid'
    }
  }

  function synchronizeDiscLegacyProject(input: Parameters<ApplicationLifecycleCompositionRoot['synchronizeDiscLegacyProject']>[0]): SyncResult {
    if (disposed) return 'invalid'
    const snapshot = stateStore.getSnapshot()
    const session = snapshot.state.activeSession
    if (!session || session.id !== input.sessionId) return 'stale-session'
    if (session.kind !== 'disc') return 'wrong-kind'
    if (snapshot.discHistoryProjectionPending) return 'stale-session'
    try {
      const legacy = readDiscLegacyFields(input.legacy, session)
      if (!legacy) return 'invalid'
      // The editor controls the presence of its known optional fields, but
      // the document-owned fields and unknown retained fields are preserved.
      const remainder = prepareDiscLegacyRemainder(session, legacy)
      // Reflection/validation may run nested proxy traps. Prepare before the
      // generation check so a reentrant acceptance cannot be overwritten.
      const prepared = replaceActiveDiscRemainder(snapshot.state, session,
        prepareDiscRatingProjection(session.project.ratingBadge, remainder, input.ratingBasis))
      const result = stateStore.commitTransition(snapshot.generation, () => prepared)
      return result.status === 'committed' ? 'synchronized' :
        result.status === 'no-op' ? 'no-op' : 'stale-session'
    } catch {
      return 'invalid'
    }
  }

  function commitCaseEdit(edit: { sessionId: ProjectSessionId; expectedRevision: number },
    update: (project: NormalizedCaseInsertProject) => NormalizedCaseInsertProject) {
    const snapshot = stateStore.getSnapshot()
    const session = snapshot.state.activeSession
    if (disposed || options.canAcceptCommands?.() === false || snapshot.caseSteamProjectionPending ||
        snapshot.state.visibleWorkspace !== 'caseInsert' || session?.kind !== 'caseInsert' ||
        busyCoordinator.getState().occupiedScopes.includes('project.mutation')) return 'unavailable'
    if (edit.sessionId !== session.id || edit.expectedRevision !== session.revision) return 'stale'
    try {
      const project = update(session.project)
      return stateStore.commitTransition(snapshot.generation,
        state => replaceActiveCaseDocumentHead(state, session, project), 'case-transaction').status
    } catch { return 'invalid' }
  }

  function synchronizeCurrentProject(input: Readonly<{
    expectedRevision?: number
    sessionId: ProjectSessionId
    kind: EditorProjectType
    project: SavedProject
    ratingBasis?: DiscRatingLayoutSyncBasis
  }>) {
    if (disposed) return 'invalid'

    const snapshot = stateStore.getSnapshot()
    const session = snapshot.state.activeSession
    if (!session || session.id !== input.sessionId) return 'stale-session'
    if (session.kind !== input.kind) return 'wrong-kind'
    if ((session.kind === 'disc' && snapshot.discHistoryProjectionPending) ||
        (session.kind === 'caseInsert' && snapshot.caseSteamProjectionPending)) return 'stale-session'

    let result
    try {
      const project = captureNormalizedProjectSnapshot(input.project)
      if (getNormalizedProjectKind(project) !== input.kind) return 'wrong-kind'
      // A complete compatibility projection must agree with each migrated owner.
      if (session.kind === 'disc' && (!isCapturedSavedDiscProject(project) ||
        !savedDiscBackgroundMatches(project.background, session.project.background) || !discGameFieldsMatch(project, session.project) ||
        !normalizedProjectValueMatches(project.logoAssets, session.project.logoAssets) ||
          !normalizedProjectValueMatches(project.platformMarks, session.project.platformMarks) ||
        !normalizedProjectValueMatches(project.mediaMark, session.project.mediaMark) ||
        !normalizedProjectValueMatches(project.technicalMarks, session.project.technicalMarks) ||
        !discArtworkMatches(project, session.project) ||
        !discSettingsMatch(project, session.project) || !normalizedProjectValueMatches(project.template, session.project.template))) return 'invalid'
      if (session.kind === 'disc' && isCapturedSavedDiscProject(project)) {
        if (!normalizedProjectValueMatches(project.discText, session.project.discText)) return 'invalid'
      }
      if (session.kind === 'caseInsert' && input.expectedRevision !== undefined && input.expectedRevision !== session.revision) return 'stale-session'
      if (session.kind === 'caseInsert' && (project.projectType !== 'caseInsert' ||
        !caseDocumentOwnersMatch(session.project, project, input.expectedRevision === session.revision))) return 'invalid'
      const prepared = session.kind === 'disc' && isCapturedSavedDiscProject(project)
        ? replaceActiveDiscRemainder(snapshot.state, session,
          prepareDiscRatingProjection(session.project.ratingBadge, discRemainderOf(project), input.ratingBasis))
        : synchronizeActiveProjectContent(snapshot.state, { sessionId: input.sessionId, kind: input.kind, project: project as unknown as SavedProject,
          ...(input.expectedRevision !== undefined && { expectedRevision: input.expectedRevision }) })
      result = stateStore.commitTransition(snapshot.generation, () => prepared, session.kind === 'caseInsert' ? 'case-transaction' : undefined)
    } catch {
      return 'invalid'
    }

    if (result.status === 'committed') return 'synchronized'
    if (result.status === 'no-op') return 'no-op'
    return 'stale-session'
  }

  function canCommitDiscBackground() {
    const { state, discHistoryProjectionPending } = stateStore.getSnapshot()
    return !discHistoryProjectionPending && !disposed && options.canAcceptCommands?.() !== false &&
      !busyCoordinator.getState().occupiedScopes.includes('project.mutation') &&
      state.visibleWorkspace === 'disc' && state.activeSession?.kind === 'disc'
  }

  let preferredGuide: { sessionId: string; editor: DiscProjectSession['project']['editor']; slotId: NamedGuideId } | undefined
  function commitDiscTransition(generation: number, transition: (state: ApplicationLifecycleState) => ApplicationLifecycleState,
    policy: 'record-disc-transaction' | 'record-disc-transaction-with-projection') {
    const basis = stateStore.getSnapshot()
    const prior = basis.state.activeSession
    if (basis.generation !== generation || prior?.kind !== 'disc' || !prior.project.editor?.guidedLayout?.namedLayout)
      return stateStore.commitTransition(generation, transition, policy)
    const prepared = transition(basis.state)
    const accepted = prepared.activeSession
    if (accepted?.kind !== 'disc' || accepted.id !== prior.id || accepted.revision !== prior.revision + 1)
      return stateStore.commitTransition(generation, () => prepared, policy)
    const selected = preferredGuide?.sessionId === prior.id && preferredGuide.editor === prior.project.editor ? preferredGuide.slotId : undefined
    const fitted = completeNamedGuideFills(prior.project, accepted.project, selected)
    if (fitted === accepted.project) return stateStore.commitTransition(generation, () => prepared, policy)
    return stateStore.commitTransition(generation, state => replaceActiveDiscDocumentHead(state, prior, fitted),
      'record-disc-transaction-with-projection')
  }

  const root: ApplicationLifecycleCompositionRoot = Object.freeze({
    getLifecycleState: () => stateStore.getSnapshot().state,
    getStateSnapshot: () => stateStore.getSnapshot(),
    getBusyState: () => busyCoordinator.getState(),
    getLifecycleCommandCapabilities: () => {
      const stateSnapshot = stateStore.getSnapshot()
      return lifecycleCapabilitiesFor(
        stateSnapshot,
        busyCoordinator.getState(),
      )
    },
    getApplicationCommandCapabilities: () => {
      const stateSnapshot = stateStore.getSnapshot()
      return capabilitiesFor(stateSnapshot, busyCoordinator.getState())
    },
    getSnapshot: () => cachedSnapshot,
    async dispatch(commandId: string, input?: unknown) {
      if (disposed) {
        throw new Error('The application lifecycle composition root is disposed.')
      }
      const definition = registry.resolve(commandId)
      if (!definition) {
        return Object.freeze({
          disposition: 'not-executed',
          reason: 'unknown-command',
          commandId,
        })
      }
      // Native menus and programmatic callers are outside the inert DOM.
      // Retain semantic admission protection after command busy scopes release.
      if (options.canAcceptCommands?.() === false) {
        return Object.freeze({
          disposition: 'not-executed', reason: 'disabled', commandId,
          userMessage: handoffBlocked.userMessage,
        })
      }
      const measured = commandId === 'project.open' || commandId === 'project.save' ||
        commandId === 'project.save-as' || commandId === 'export.png'
      const finish = measured && options.performanceObserver ? beginLifecyclePerformanceSample(
        options.performanceObserver, commandId, stateStore.getSnapshot().generation,
      ) : undefined
      const pending = dispatcher.dispatch(
        commandId,
        createCommandContext(definition.id),
        input,
      )
      if (finish) {
        // Observe the existing promise; do not replace it or await an extra stage.
        void pending.then(
          result => finish(result.disposition === 'executed'
            ? result.result.status : 'not-executed', stateStore.getSnapshot().generation),
          () => finish('threw', stateStore.getSnapshot().generation),
        )
      }
      return pending
    },
    stepDiscDocumentHistory(input: Readonly<{
      sessionId: ProjectSessionId; expectedGeneration: number; direction: 'undo' | 'redo'
    }>) {
      if (options.discHistoryLimit === undefined || !canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      if (input.sessionId !== snapshot.state.activeSession?.id ||
          input.expectedGeneration !== snapshot.generation) return 'stale'
      if (input.direction !== 'undo' && input.direction !== 'redo') return 'invalid'
      return stateStore.stepDiscHistory(snapshot.generation, input.direction).status
    },
    canCommitDiscBackground,
    stepCaseDocumentHistory(input: Parameters<ApplicationLifecycleCompositionRoot['stepCaseDocumentHistory']>[0]) {
      const snapshot = stateStore.getSnapshot()
      if (options.caseHistoryLimit === undefined || disposed || options.canAcceptCommands?.() === false ||
          snapshot.caseSteamProjectionPending || snapshot.state.visibleWorkspace !== 'caseInsert' ||
          busyCoordinator.getState().occupiedScopes.includes('project.mutation')) return 'unavailable'
      if (input.sessionId !== snapshot.state.activeSession?.id ||
          input.expectedGeneration !== snapshot.generation) return 'stale'
      if (input.direction !== 'undo' && input.direction !== 'redo') return 'invalid'
      try {
        return stateStore.stepCaseHistory(snapshot.generation, input.direction).status
      } catch { return 'invalid' }
    },
    commitCaseSteamImport({ expectedGeneration, ...edit }: Parameters<ApplicationLifecycleCompositionRoot['commitCaseSteamImport']>[0]) {
      const snapshot = stateStore.getSnapshot()
      if (disposed || options.canAcceptCommands?.() === false || snapshot.caseSteamProjectionPending ||
          busyCoordinator.getState().occupiedScopes.includes('project.mutation')) return 'unavailable'
      if (snapshot.generation !== expectedGeneration) return 'stale'
      const prepared = prepareCaseSteamImport(snapshot.state, edit)
      if (prepared.status !== 'prepared') return prepared.status
      return stateStore.commitTransition(snapshot.generation, () => prepared.state, 'case-steam-transaction-with-projection').status
    },
    acknowledgeCaseSteamProjection(input: Parameters<ApplicationLifecycleCompositionRoot['acknowledgeCaseSteamProjection']>[0]) {
      if (disposed) return 'invalid'
      const snapshot = stateStore.getSnapshot()
      const current = snapshot.state.activeSession
      if (snapshot.state.visibleWorkspace !== 'caseInsert' || current?.kind !== 'caseInsert' ||
          current.id !== input.sessionId || snapshot.generation !== input.expectedGeneration) return 'stale'
      if (!snapshot.caseSteamProjectionPending) return 'no-op'
      if (input.document !== current.project) return 'invalid'
      return stateStore.acknowledgeDocumentProjection(snapshot.generation, 'caseInsert').status
    },
    preferNamedGuide(session: DiscProjectSession, slotId: NamedGuideId) {
      if (stateStore.getSnapshot().state.activeSession === session && session.project.editor?.guidedLayout?.namedLayout) {
        preferredGuide = { sessionId: session.id, editor: session.project.editor, slotId }
      }
    },
    commitDiscEditorDocumentEdit(edit: DiscEditorDocumentEdit) {
      if (!canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (session?.kind !== 'disc') return 'unavailable'
      try {
        if (edit.sessionId !== session.id || edit.expectedGeneration !== snapshot.generation) return 'stale'
        if (edit.kind === 'delete-preview-item') {
          const project = deleteDiscPreviewItem(session.project, edit.id)
          if (!project) return 'invalid'
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project),
            'record-disc-transaction-with-projection').status
        }
        if (edit.kind === 'style-profile') {
          if (!isCurrentDiscStylePlan(edit.plan, session)) return 'stale'
          if (edit.plan.target === session.project) return 'no-op'
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, edit.plan.target),
            'record-disc-transaction-with-projection').status
        }
        if (edit.kind === 'steam-import') {
          const prepared = prepareDiscSteamImport(snapshot.state, {
            sessionId: edit.sessionId, expectedRevision: edit.expectedRevision, after: edit.after,
          })
          if (prepared.status !== 'prepared') return prepared.status
          return commitDiscTransition(snapshot.generation, () => prepared.state,
            'record-disc-transaction-with-projection').status
        }
        if (edit.kind === 'media-mark' || edit.kind === 'platform-marks' || edit.kind === 'company-logos') {
          const project = replaceCapturedDiscBrandingMark(session.project, edit)
          const policy = project.editor === session.project.editor ? 'record-disc-transaction' : 'record-disc-transaction-with-projection'
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project), policy).status
        }
        if (edit.kind === 'technical-marks') {
          const project = replaceCapturedDiscTechnicalMarks(session.project, edit.marks)
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project), 'record-disc-transaction').status
        }
        if (edit.kind === 'title-artwork') {
          const project = replaceCapturedDiscTitleArtwork(session.project, edit)
          const policy = project.editor === session.project.editor ? 'record-disc-transaction' : 'record-disc-transaction-with-projection'
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project), policy).status
        }
        if (edit.kind === 'additional-artwork') {
          const project = replaceCapturedDiscAdditionalArtwork(session.project, edit.group)
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project),
            'record-disc-transaction').status
        }
        if (edit.kind === 'metadata-suggestions') {
          const project = replaceCapturedDiscMetadataSuggestions(session.project, edit)
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project),
            'record-disc-transaction-with-projection').status
        }
        if (edit.kind === 'text-appearance' || edit.kind === 'text-content' || edit.kind === 'text-visibility' || edit.kind === 'game-text-field' || edit.kind === 'primary-rating' || edit.kind === 'rating-appearance') {
          const project = edit.kind === 'text-appearance' || edit.kind === 'text-content' || edit.kind === 'text-visibility' ? replaceCapturedDiscPrintedText(session.project, edit) :
            edit.kind === 'game-text-field' ? replaceCapturedDiscGameTextField(session.project, edit) :
            replaceCapturedDiscRating(session.project, edit)
          const policy = session.project.editor === project.editor
            ? 'record-disc-transaction' : 'record-disc-transaction-with-projection'
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project), policy).status
        }
        const remainder = discRemainderOf(session.project)
        if (edit.kind === 'flip-banner') {
          const { titleArtwork, discText } = session.project
          const layout = readDiscPointLayout(edit.artworkLayout)
          if (!titleArtwork?.layout || !discText || !layout || typeof layout.enabled !== 'boolean' ||
              layout.enabled !== titleArtwork.layout.enabled) return 'invalid'
          Object.assign(remainder, { titleArtwork: { ...titleArtwork, layout }, discText: { ...discText, layout: edit.discTextLayout } })
          const prepared = replaceActiveDiscRemainder(snapshot.state, session, remainder).activeSession
          if (prepared?.kind !== 'disc') return 'invalid'
          const project = flipCapturedDiscBanner(prepared.project, edit.placement)
          return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project),
            'record-disc-transaction-with-projection').status
        }
        if (edit.kind === 'template') {
          const fields = readClosedDataFootprint(edit.fields, discTemplateDocumentKeys)
          if (!fields || Object.keys(fields).length !== discTemplateDocumentKeys.size || !session.project.discText) return 'invalid'
          if (normalizedProjectValueMatches(session.project.template, fields.template)) return 'no-op'
          const { discTextLayout, ...owners } = fields
          Object.assign(remainder, owners, { discText: { ...session.project.discText, layout: discTextLayout } })
        } else if (edit.kind === 'reset-title-artwork-layout') {
          const artwork = session.project.titleArtwork
          const layout = readDiscPointLayout(edit.layout)
          if (!artwork?.layout || !layout || typeof layout.enabled !== 'boolean' ||
              layout.enabled !== artwork.layout.enabled) return 'invalid'
          if (normalizedProjectValueMatches(artwork.layout, layout)) return 'no-op'
          Object.assign(remainder, { titleArtwork: { ...artwork, layout } })
        } else if (edit.kind === 'omit-named-slot') {
          const named = restoreSavedDiscGuidedWorkflow(session.project.editor).named
          if (!named || !pendingNamedSlots(named).some(slot => slot.id === edit.slotId)) return 'no-op'
          remainder.editor = { ...session.project.editor, guidedLayout: saveNamedGuidance({
            ...named, omittedSlotIds: [...named.omittedSlotIds, edit.slotId],
          }) }
        } else if (edit.kind === 'reset-guided-progress' || edit.kind === 'edit-guided-slot') {
          const workflow = restoreSavedDiscGuidedWorkflow(session.project.editor)
          const result = edit.kind === 'reset-guided-progress' ? resetDiscGuidedProgress(workflow) :
            edit.action === 'omit' ? omitDiscGuidedSlot(workflow, edit.slotId) :
            edit.action === 'include' ? restoreDiscGuidedSlot(workflow, edit.slotId) :
            edit.action === 'show-again' ? restoreCompletedDiscGuidedSlot(workflow, edit.slotId) : null
          if (!result) return 'invalid'
          if (result.state === workflow) return 'no-op'
          const guidedLayout = createSavedDiscGuidedLayout(result.state)
          if (!guidedLayout) return 'invalid'
          Object.assign(remainder, { editor: { ...session.project.editor, guidedLayout } })
        } else return 'invalid'
        const prepared = replaceActiveDiscRemainder(snapshot.state, session, remainder)
        return commitDiscTransition(snapshot.generation, () => prepared, 'record-disc-transaction-with-projection').status
      } catch {
        return 'invalid'
      }
    },
    commitDiscSupplementalUsk(edit: DiscSupplementalUskEdit) {
      if (!canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (session?.kind !== 'disc') return 'unavailable'
      try {
        const fields = readClosedDataFootprint(edit, discSupplementalUskEditKeys)
        if (!fields || typeof fields.sessionId !== 'string' || typeof fields.expectedGeneration !== 'number' ||
            typeof fields.ratingValue !== 'string') return 'invalid'
        if (fields.sessionId !== session.id || fields.expectedGeneration !== snapshot.generation) return 'stale'
        const ratingValue = normalizeUskRatingValue(fields.ratingValue)
        if (ratingValue === null) return 'invalid'
        const defaults = createDefaultProjectRatingBadge()
        const current = session.project.ratingBadge
        if (ratingValue === (current?.uskBadge?.ratingValue ?? defaults.uskBadge.ratingValue) &&
            !Object.hasOwn(fields, 'placement')) return 'no-op'
        let primary = current?.layout ?? defaults.layout
        let supplemental = current?.uskBadge?.layout ?? defaults.uskBadge.layout
        if (Object.hasOwn(fields, 'placement')) {
          const patch = readClosedDataFootprint(fields.placement, presetRatingFootprint)
          const layout = readDiscPointLayout(patch?.layout)
          const uskLayout = readDiscPointLayout(patch?.uskLayout)
          if (!layout || !uskLayout || !layout.enabled || !uskLayout.enabled) return 'invalid'
          primary = { ...layout, enabled: true }
          supplemental = { ...uskLayout, enabled: true }
        }
        const remainder = discRemainderOf(session.project)
        Object.assign(remainder, { ratingBadge: {
          ...defaults, ...current, layout: primary,
          uskBadge: { ...defaults.uskBadge, ...current?.uskBadge, layout: supplemental, ratingValue },
        } })
        const prepared = replaceActiveDiscRemainder(snapshot.state, session, remainder)
        return commitDiscTransition(snapshot.generation, () => prepared, 'record-disc-transaction').status
      } catch {
        return 'invalid'
      }
    },
    commitCaseExportGuides(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseExportGuides']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseExportGuides(project, edit.guideIds, edit.checked))
    },
    commitCaseSpineArtwork(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseSpineArtwork']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedSpineArtwork(project, edit.side, edit))
    },
    commitCaseMarks(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseMarks']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseMarks(project, edit.changes, edit.rating))
    },
    commitCaseArchiveCode(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseArchiveCode']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedArchiveCode(project, edit.code))
    },
    commitCaseBanner(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseBanner']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseBanner(project, edit.change))
    },
    commitCaseTemplateLogos(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseTemplateLogos']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedTemplateLogoSlots(project, edit.pane, edit.slots))
    },
    commitCasePrimaryArtwork(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCasePrimaryArtwork']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCasePrimaryArtwork(project, edit.pane, edit.key, edit.slot))
    },
    commitCaseArtworkGroup(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseArtworkGroup']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseArtworkGroup(project, edit.pane, edit.group))
    },
    commitCaseSpineText(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseSpineText']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseSpineText(project, edit.change))
    },
    commitCaseMetadata(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseMetadata']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseMetadata(project, edit.fields))
    },
    commitCaseLegalSuggestion(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseLegalSuggestion']>[0]) {
      return commitCaseEdit(edit, project => prepareCaseLegalSuggestion(project, edit.text))
    },
    commitCaseTextBlockContent(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseTextBlockContent']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseTextBlockContent(project, edit.pane, edit.id, edit.content))
    },
    commitCaseTextListContent(edit: Parameters<ApplicationLifecycleCompositionRoot['commitCaseTextListContent']>[0]) {
      return commitCaseEdit(edit, project => replaceCapturedCaseTextListContent(project, edit.pane, edit.id, edit.content))
    },
    commitDiscSetting(edit: Parameters<ApplicationLifecycleCompositionRoot['commitDiscSetting']>[0]) {
      if (!canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (session?.kind !== 'disc') return 'unavailable'
      if (session.id !== edit.sessionId || session.revision !== edit.expectedRevision) return 'stale'
      try {
        const project = replaceCapturedDiscSetting(session.project, edit.operation)
        return commitDiscTransition(snapshot.generation, state => replaceActiveDiscDocumentHead(state, session, project), 'record-disc-transaction').status
      } catch {
        return 'invalid'
      }
    },
    commitDiscBackground(edit: DiscBackgroundEdit) {
      if (!canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (!session || session.kind !== 'disc' || snapshot.state.visibleWorkspace !== 'disc') return 'unavailable'
      if (session.id !== edit.sessionId || session.revision !== edit.expectedRevision) return 'stale'
      try {
        const prepared = editDiscBackground(snapshot.state, edit)
        return commitDiscTransition(snapshot.generation, () => prepared, 'record-disc-transaction').status
      } catch {
        return 'invalid'
      }
    },
    commitDiscBackgroundCompound(edit: DiscBackgroundEdit, companion: DiscBackgroundCompoundCompanion) {
      if (!canCommitDiscBackground()) return 'unavailable'
      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (session?.kind !== 'disc') return 'unavailable'
      if (session.id !== edit.sessionId || session.revision !== edit.expectedRevision) return 'stale'
      try {
        if (edit.operation.kind !== 'asset' && edit.operation.kind !== 'visibility') return 'invalid'
        const envelope = readClosedDataFootprint(companion, presetCompanionKeys, optionalGuidedKey)
        if (!envelope || (envelope.kind !== 'preset' && envelope.kind !== 'guided')) return 'invalid'
        let settings = session.project
        const remainder = discRemainderOf(session.project)
        if (envelope.kind === 'preset') {
          const fields = readClosedDataFootprint(envelope.fields, presetSiblingFootprint)
          if (!fields) return 'invalid'
          const { discText, ratingBadge, steamBackupLogo, ...directFields } = fields
          if (Object.hasOwn(fields, 'steamBackupLogo')) {
            const banner = readClosedDataFootprint(steamBackupLogo, presetBannerFootprint)
            if (!banner) return 'invalid'
            remainder.steamBackupLogo = { ...session.project.steamBackupLogo, ...banner }
          }
          if (Object.hasOwn(fields, 'discText')) {
            const text = readClosedDataFootprint(discText, presetTextFootprint)
            if (!text) return 'invalid'
            Object.assign(remainder, { discText: { ...session.project.discText, ...text } })
          }
          if (Object.hasOwn(fields, 'ratingBadge')) {
            const rating = readClosedDataFootprint(ratingBadge, presetRatingFootprint)
            const layout = readDiscPointLayout(rating?.layout)
            const uskLayout = readDiscPointLayout(rating?.uskLayout)
            if (!layout || !uskLayout) return 'invalid'
            const defaults = createDefaultProjectRatingBadge()
            const accepted = session.project.ratingBadge
            Object.assign(remainder, { ratingBadge: {
              ...defaults,
              ...accepted,
              layout: { ...(accepted?.layout ?? defaults.layout), ...layout },
              uskBadge: {
                ...defaults.uskBadge, ...accepted?.uskBadge,
                layout: { ...(accepted?.uskBadge?.layout ?? defaults.uskBadge.layout), ...uskLayout },
              },
            } })
          }
          settings = applyDiscPresetSettings(session.project, fields as DiscPresetSiblingFields)
          Object.assign(remainder, directFields)
          if (settings !== session.project) {
            remainder.steamBackupLogo = settings.steamBackupLogo
            if (settings.discNumberArtwork) remainder.discNumberArtwork = settings.discNumberArtwork
          }
        } else if (Object.keys(envelope).some(key => !guidedCompanionKeys.has(key)) ||
                   envelope.guidedLayout === undefined || envelope.guidedLayout === null) {
          return 'invalid'
        }
        if (envelope.guidedLayout !== undefined) {
          if (envelope.guidedLayout === null) {
            const editor = { ...session.project.editor }
            delete editor.guidedLayout
            if (Object.keys(editor).length) remainder.editor = editor
            else delete remainder.editor
          } else {
            Object.assign(remainder, { editor: { ...session.project.editor, guidedLayout: envelope.guidedLayout } })
          }
        }
        const settingsSession = settings === session.project ? session : { ...session, project: settings }
        const state = settingsSession === session ? snapshot.state : { ...snapshot.state, activeSession: settingsSession }
        const prepared = replaceActiveDiscRemainder(state, settingsSession, remainder, edit)
        if (settings !== session.project && prepared === state)
          return stateStore.commitTransition(snapshot.generation, base => replaceActiveDiscDocumentHead(base, session, settings), 'record-disc-transaction').status
        return commitDiscTransition(snapshot.generation, () => prepared, 'record-disc-transaction').status
      } catch {
        return 'invalid'
      }
    },
    acknowledgeDiscDocumentRender({ sessionId, project, expectedGeneration }: Parameters<ApplicationLifecycleCompositionRoot['acknowledgeDiscDocumentRender']>[0]) {
      if (disposed) return 'invalid'
      const snapshot = stateStore.getSnapshot()
      const current = snapshot.state.activeSession
      if (current?.kind !== 'disc' || snapshot.state.visibleWorkspace !== 'disc' || current.id !== sessionId ||
          current.project !== project || snapshot.generation !== expectedGeneration) return 'stale'
      if (!snapshot.discHistoryProjectionPending) return 'no-op'
      return stateStore.acknowledgeDocumentProjection(expectedGeneration, 'disc').status
    },
    acknowledgeDiscHistoryProjection,
    synchronizeDiscLegacyProject,
    synchronizeCurrentProject(input: Parameters<ApplicationLifecycleCompositionRoot['synchronizeCurrentProject']>[0]) {
      const observer = options.performanceObserver
      if (!observer) return synchronizeCurrentProject(input)
      const finish = beginLifecyclePerformanceSample(observer, 'synchronize-current-project', stateStore.getSnapshot().generation)
      const result = synchronizeCurrentProject(input)
      finish?.(result, stateStore.getSnapshot().generation)
      return result
    },
    synchronizeCurrentEditorRoute(input: Readonly<{
      sessionId: ProjectSessionId
      kind: EditorProjectType
      route: ProjectSessionEditorRoute
    }>) {
      if (disposed) return 'invalid'

      const snapshot = stateStore.getSnapshot()
      const session = snapshot.state.activeSession
      if (!session || session.id !== input.sessionId) return 'stale-session'
      if (
        session.kind !== input.kind ||
        input.route.workspace !== input.kind
      ) {
        return 'wrong-kind'
      }

      let result
      try {
        result = stateStore.commitTransition(snapshot.generation, (state) =>
          synchronizeActiveProjectRoute(state, input))
      } catch {
        return 'invalid'
      }

      if (result.status === 'committed') return 'synchronized'
      if (result.status === 'no-op') return 'no-op'
      return 'stale-session'
    },
    subscribe(subscriber: ApplicationLifecycleCompositionSubscriber) {
      if (disposed) {
        throw new Error('The application lifecycle composition root is disposed.')
      }
      subscribers.add(subscriber)
      return () => subscribers.delete(subscriber)
    },
    listRegisteredCommandIds: () => registry.listIds(),
    refreshCommandCapabilities() {
      if (disposed) return
      notifySubscribers()
    },
    dispose() {
      if (disposed) return
      disposed = true
      unsubscribeState()
      unsubscribeBusy()
      subscribers.clear()
      stateStore.dispose()
      busyCoordinator.disposeSubscriptions()
    },
  })

  return root
}
