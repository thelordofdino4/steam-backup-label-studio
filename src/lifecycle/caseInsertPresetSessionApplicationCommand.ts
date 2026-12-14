import { commandFailed, commandSucceeded, type ApplicationCommandCapability, type ApplicationCommandDefinition } from './applicationCommandTypes.ts'
import type { ApplicationLifecycleDefinitionContext } from './applicationLifecycleCommandDefinitions.ts'
import type { ApplicationLifecycleStateSnapshot } from './applicationLifecycleStateStore.ts'
import { hasBusyScopeConflict, type CommandBusyState } from './commandBusyScopes.ts'
import { replaceActiveCaseDocumentHead } from './projectSession.ts'
import { CASE_INSERT_PRESET_CATALOG } from '../presets/caseInsertPresetCatalog.ts'
import { planCasePresetRecipe, type CasePresetRecipeRequest } from '../presets/caseInsertPresetRecipe.ts'

import { planNamedCaseLayout } from '../presets/caseUserLayout.ts'
import { isNamedCaseLayout } from '../presets/caseUserPresetLibrary.ts'

const CASE_INSERT_PRESET_PROJECT_MUTATION_SCOPE = ['project.mutation'] as const

export type CaseInsertPresetSessionApplicationCapabilityContext = Readonly<{
  stateSnapshot: ApplicationLifecycleStateSnapshot
  busy: CommandBusyState
}>

function enabled(): ApplicationCommandCapability {
  return Object.freeze({ canExecute: true })
}

function disabled(
  reasonCode: string,
  userMessage?: string,
): ApplicationCommandCapability {
  return Object.freeze({ canExecute: false, reasonCode, userMessage })
}

export function getCaseInsertPresetSessionApplicationCommandCapability(
  context: CaseInsertPresetSessionApplicationCapabilityContext,
): ApplicationCommandCapability {
  const session = context.stateSnapshot.state.activeSession
  if (!session || session.kind !== 'caseInsert' || context.stateSnapshot.state.visibleWorkspace !== 'caseInsert') {
    return disabled(
      'case.layoutPreset.no-active-case-session',
      'Open a Case project before applying a Case layout preset.',
    )
  }
  if (context.stateSnapshot.caseSteamProjectionPending) {
    return disabled('case.layoutPreset.projection-pending', 'Wait for the Case import to finish updating the editor.')
  }
  if (hasBusyScopeConflict(
    CASE_INSERT_PRESET_PROJECT_MUTATION_SCOPE,
    context.busy,
  )) {
    return disabled(
      'application.command-busy',
      'Another project operation is already in progress.',
    )
  }
  return enabled()
}

function isRecipeRequest(input: unknown): input is CasePresetRecipeRequest {
  if (!input || typeof input !== 'object') return false
  const value = input as Partial<CasePresetRecipeRequest>
  return typeof value.sessionId === 'string' && Number.isSafeInteger(value.expectedRevision) &&
    typeof value.preset?.id === 'string' && Number.isSafeInteger(value.preset.revision) && value.preset.revision > 0
}

function rejected(code: string, message: string) {
  return commandFailed({ code, userMessage: message, diagnosticMessage: message, recoverable: true })
}

export function createCaseInsertPresetCommandDefinition(): ApplicationCommandDefinition<
  ApplicationLifecycleDefinitionContext, unknown, 'applied' | 'no-op'
> {
  return {
    id: 'case.layoutPreset.apply',
    canExecute: context => context.capabilities['case.layoutPreset.apply'],
    acquireScopes: () => CASE_INSERT_PRESET_PROJECT_MUTATION_SCOPE,
    repeatPolicy: 'reject-while-busy',
    feedbackPolicy: { success: 'return-only', cancelled: 'return-only', declined: 'return-only', failure: 'return-only' },
    execute(context, input) {
      const basis = context.getCurrentStateSnapshot()
      const session = basis.state.activeSession
      if (!isRecipeRequest(input) || session?.kind !== 'caseInsert' || basis.state.visibleWorkspace !== 'caseInsert' ||
          basis.caseSteamProjectionPending || session.id !== input.sessionId || session.revision !== input.expectedRevision) {
        return rejected('case.layoutPreset.stale', 'The Case project changed. Select the preset in the current project and try again.')
      }
      if (input.namedLayout !== undefined && (!isNamedCaseLayout(input.namedLayout) ||
          input.preset.id !== input.namedLayout.id || input.preset.revision !== input.namedLayout.version)) {
        return rejected('case.layoutPreset.blocked', 'This saved Case layout is unavailable or incompatible.')
      }
      const plan = input.namedLayout ? planNamedCaseLayout(session.project, input.namedLayout)
        : planCasePresetRecipe(session.project, input, CASE_INSERT_PRESET_CATALOG)
      if (!plan.ok) return rejected('case.layoutPreset.blocked', plan.message)
      const count = 'skipped' in plan && typeof plan.skipped === 'number' ? plan.skipped : 0
      const skipped = count ? ' Skipped ' + count + (count === 1 ? ' unmatched slot.' : ' unmatched slots.') : ''
      if (plan.project === session.project) return commandSucceeded('no-op', skipped ?
        { kind: 'success', message: 'The layout already matches.' + skipped } : undefined)
      const result = context.commitState(basis.generation, state => replaceActiveCaseDocumentHead(state, session, plan.project))
      if (result.status !== 'committed') return rejected('case.layoutPreset.stale', 'The Case changed before Apply finished. Try again.')
      return commandSucceeded('applied', { kind: 'success', message: 'Case layout preset applied.' + skipped,
        deduplicationKey: `case.layoutPreset.apply:${session.id}:${session.revision + 1}` })
    },
  }
}
