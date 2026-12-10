import type { ApplicationLifecycleCompositionRoot as Root } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'

/** A path-only Save As may advance the generation while preserving the exact rendered content. */
export function readDiscEditorDocumentBasis(root: Root, rendered: DiscProjectSession | null) {
  if (!rendered || !root.canCommitDiscBackground()) return null
  const snapshot = root.getStateSnapshot()
  const current = snapshot.state.activeSession
  if (current?.kind !== 'disc' || current.id !== rendered.id || current.revision !== rendered.revision ||
      current.project !== rendered.project) return null
  return { current, expectedGeneration: snapshot.generation }
}

type Edit = Parameters<Root['commitDiscEditorDocumentEdit']>[0]
type Operation<T> = T extends unknown ? Omit<T, 'sessionId' | 'expectedGeneration'> : never
export type DiscEditorDocumentOperation = Operation<Edit>

/** Commit before updating React mirrors. Other legacy writes and PNG capture
 * remain fenced until the layout effect observes the full accepted projection. */
export function applyDiscEditorDocumentEdit(
  root: Root, basis: { current: DiscProjectSession; expectedGeneration: number },
  operation: DiscEditorDocumentOperation,
  batch: (apply: () => void) => void,
  project?: (accepted: DiscProjectSession) => void,
): boolean {
  let applied = false
  batch(() => {
    const result = root.commitDiscEditorDocumentEdit({
      ...operation, sessionId: basis.current.id, expectedGeneration: basis.expectedGeneration,
    })
    if (result !== 'committed' && result !== 'no-op') return
    const snapshot = root.getStateSnapshot()
    const current = snapshot.state.activeSession
    if (current?.kind !== 'disc' || current.id !== basis.current.id ||
        current.revision !== basis.current.revision + (result === 'committed' ? 1 : 0) ||
        (result === 'committed' && !snapshot.discHistoryProjectionPending &&
          ((operation.kind !== 'text-content' && operation.kind !== 'text-appearance' && operation.kind !== 'text-visibility' && operation.kind !== 'game-text-field' && operation.kind !== 'primary-rating' && operation.kind !== 'rating-appearance') || basis.current.project.editor !== current.project.editor))) return
    project?.(current)
    applied = true
  })
  return applied
}
