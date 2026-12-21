import { caseInsertDocumentView } from '../caseInsert/documentView.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { ApplicationCommandDispatchResult } from '../lifecycle/applicationCommandTypes.ts'
import { CASE_INSERT_PRESET_CATALOG } from '../presets/caseInsertPresetCatalog.ts'
import { selectApplicationCommandFeedback } from './appApplicationCommandFeedback.ts'

import { planCasePresetRecipe } from '../presets/caseInsertPresetRecipe.ts'
import { planNamedCaseLayout, captureCaseLayout, type NamedCaseLayout } from '../presets/caseUserLayout.ts'
import type { ProjectJewelCaseState } from '../project/projectTypes.ts'

export function casePresetControls(
  root: ApplicationLifecycleCompositionRoot,
  publish: (dispatch: ApplicationCommandDispatchResult<unknown>) => void,
  stepHistory?: (direction: 'undo' | 'redo') => string,
) {
  const current = root.getSnapshot()
  const active = current.lifecycle.activeSession
  const session = active?.kind === 'caseInsert' ? active : null
  const capability = current.capabilities['case.layoutPreset.apply']
  const attachment = session?.caseInsertPresetApplication.attachment
  const recovery = session?.caseInsertPresetApplication.recoveryStatus.status
  return {
    sessionId: session?.id,
    head: session,
    readHead() {
      const active = root.getLifecycleState().activeSession
      return active?.kind === 'caseInsert' ? active : undefined
    },
    stepHistory,
    capture() {
      if (!session || root.getLifecycleState().activeSession !== session || !capability.canExecute) {
        throw new Error('Finish the current edit before saving the Case layout.')
      }
      return captureCaseLayout(session.project.caseInsert as ProjectJewelCaseState)
    },
    options: CASE_INSERT_PRESET_CATALOG.list(),
    available: !!session && capability.canExecute,
    reason: !capability.canExecute ? capability.userMessage : undefined,
    savedPreset: attachment?.status === 'attached' ? attachment.configuration.preset : null,
    recovery,
    preview(preset: { id: string; revision: number }, named?: NamedCaseLayout) {
      if (!session || !capability.canExecute || session !== root.getLifecycleState().activeSession) return
      const plan = named ? planNamedCaseLayout(session.project, named)
        : planCasePresetRecipe(session.project, { sessionId: session.id, expectedRevision: session.revision, preset }, CASE_INSERT_PRESET_CATALOG)
      if (plan.ok) return { session, design: caseInsertDocumentView(plan.project.caseInsert) }
    },
    async apply(preset: { id: string; revision: number }, namedLayout?: NamedCaseLayout) {
      const result = await root.dispatch<'applied' | 'no-op'>('case.layoutPreset.apply', {
        sessionId: session?.id, expectedRevision: session?.revision, preset, ...(namedLayout ? { namedLayout } : {}),
      })
      if (root.getLifecycleState().activeSession?.id === session?.id) publish(result)
      if (result.disposition === 'executed' && result.result.status === 'success') {
        return { status: result.result.value } as const
      }
      return { status: 'blocked', message: selectApplicationCommandFeedback(result)?.message ?? 'The Case layout could not be applied.' } as const
    },
  }
}
export type CasePresetControls = ReturnType<typeof casePresetControls>
