import { getEnabledCaseInsertMarkSlotForKind } from '../caseInsert/brandingMarkPlacement.ts'
import type { ApplicationLifecycleCompositionRoot as Root } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { projectContentsAreSemanticallyEqual, type NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'
import type { CaseSteamImport } from '../lifecycle/caseSteamOperation.ts'

export function readCaseSteamDocumentBasis(root: Root, rendered: NormalizedCaseInsertProject | null) {
  const snapshot = root.getStateSnapshot()
  const current = snapshot.state.activeSession
  if (snapshot.state.visibleWorkspace !== 'caseInsert' || current?.kind !== 'caseInsert' ||
      snapshot.caseSteamProjectionPending) return null
  return rendered === current.project
    ? { current, expectedGeneration: snapshot.generation }
    : null
}

/** Publish presentation changes only after the document accepts the import. */
export function applyCaseSteamDocumentImport(
  root: Root,
  operation: CaseSteamImport & Readonly<{ expectedGeneration: number }>,
  batch: (run: () => void) => void,
  projected: (contentChanged: boolean) => void,
) {
  let applied = false
  batch(() => {
    const result = root.commitCaseSteamImport(operation)
    if (result !== 'committed' && result !== 'no-op') return
    const snapshot = root.getStateSnapshot()
    const current = snapshot.state.activeSession
    const changed = result === 'committed'
    if (current?.kind !== 'caseInsert' || current.id !== operation.sessionId ||
        current.revision !== operation.expectedRevision + (changed ? 1 : 0) ||
        (changed && !snapshot.caseSteamProjectionPending)) return
    projected(changed)
    applied = true
  })
  return applied
}

/** Presentation-only restoration. The target and cursor stay owned by the
 * lifecycle store, which binds a new Case assignment identity when required. */
export function stepProjectedCaseHistory(
  root: Root,
  direction: 'undo' | 'redo',
  rendered: NormalizedCaseInsertProject | null,
  batch: (run: () => void) => void,
  restoreRating: (target: NormalizedCaseInsertProject) => void,
) {
  const basis = readCaseSteamDocumentBasis(root, rendered)
  if (!basis) return 'unavailable'
  const history = root.getStateSnapshot().caseHistory
  const target = direction === 'undo' ? history?.past.at(-1) : history?.future[0]
  if (!target) return 'no-op'
  if (target.projectType !== 'caseInsert' || !target.metadata) return 'invalid'
  let status: ReturnType<Root['stepCaseDocumentHistory']> = 'unavailable'
  batch(() => {
    status = root.stepCaseDocumentHistory({
      direction, sessionId: basis.current.id, expectedGeneration: basis.expectedGeneration,
    })
    if (status !== 'committed') return
    const snapshot = root.getStateSnapshot()
    const accepted = snapshot.state.activeSession
    if (accepted?.kind !== 'caseInsert' || accepted.id !== basis.current.id ||
        accepted.revision !== basis.current.revision + (projectContentsAreSemanticallyEqual(basis.current.project, target) ? 0 : 1) || accepted.project !== target ||
        !snapshot.caseSteamProjectionPending) {
      status = 'stale'
      return
    }
    restoreRating(target)
  })
  return status
}

/** Case mark ownership, not any previous hidden Disc donor, controls the
 * restored primary rating toggle. */
export function shouldEnableCaseHistoryRating(project: NormalizedCaseInsertProject): boolean {
  const { templates, spine } = project.caseInsert
  return [templates.cover, templates.tray, spine.left, spine.right].some(
    surface => !!getEnabledCaseInsertMarkSlotForKind(surface.markSlots, 'rating'),
  )
}
