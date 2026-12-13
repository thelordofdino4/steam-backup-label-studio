import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { ApplicationCommandDispatchResult } from '../lifecycle/applicationCommandTypes.ts'
import { CASE_INSERT_PRESET_CATALOG } from '../presets/caseInsertPresetCatalog.ts'
import { selectApplicationCommandFeedback } from './appApplicationCommandFeedback.ts'

export function casePresetControls(
  root: ApplicationLifecycleCompositionRoot,
  publish: (dispatch: ApplicationCommandDispatchResult<unknown>) => void,
) {
  const current = root.getSnapshot()
  const active = current.lifecycle.activeSession
  const session = active?.kind === 'caseInsert' ? active : null
  const capability = current.capabilities['case.layoutPreset.apply']
  const attachment = session?.caseInsertPresetApplication.attachment
  const recovery = session?.caseInsertPresetApplication.recoveryStatus.status
  return {
    sessionId: session?.id,
    options: CASE_INSERT_PRESET_CATALOG.list(),
    available: !!session && capability.canExecute,
    reason: !capability.canExecute ? capability.userMessage : undefined,
    savedPreset: attachment?.status === 'attached' ? attachment.configuration.preset : null,
    recovery,
    async apply(preset: { id: string; revision: number }) {
      const result = await root.dispatch<'applied' | 'no-op'>('case.layoutPreset.apply', {
        sessionId: session?.id, expectedRevision: session?.revision, preset,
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
