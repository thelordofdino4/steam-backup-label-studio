import type { EditorProjectType } from '../editor/editorTypes.ts'
import type { ApplicationLifecycleStateSnapshot } from '../lifecycle/applicationLifecycleStateStore.ts'

export type GuidedStartSession = Readonly<{
  kind: EditorProjectType
  sessionId: string
  generation: number
}>

// Even returning to the same document through Resume retires the old request.
export function canDeliverGuidedStart(
  { state, generation }: ApplicationLifecycleStateSnapshot,
  expected: GuidedStartSession,
) {
  const session = state.activeSession
  return generation === expected.generation && state.visibleWorkspace === expected.kind &&
    session?.id === expected.sessionId && session.kind === expected.kind &&
    session.revision === 0 && session.currentPath === null &&
    (session.kind === 'disc' || session.lastEditorRoute.surface === 'front')
}
