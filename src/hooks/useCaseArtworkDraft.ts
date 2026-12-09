import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import type { ApplicationCaseInsertContinuousEditFinishResult } from '../app/applicationCaseInsertContinuousEditPort.ts'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { ProjectCaseInsertImageSlot } from '../project/projectTypes.ts'

type Slot = ProjectCaseInsertImageSlot
type Pane = CaseInsertTemplatePaneId
type Primary = import('../caseInsert/templateSurfaceTransitions.ts').CaseInsertPrimaryImageSlotKey
export type CaseArtworkTarget = { primary: Primary } | { slotId: string }
type Draft = { key: string; sessionId: string; revision: number; pane: Pane; primary?: Primary; slot: Slot }

function createCaseArtworkDraft(root: ApplicationLifecycleCompositionRoot) {
  let draft: Draft | null = null
  const listeners = new Set<() => void>()
  const notify = () => { for (const listener of listeners) listener() }
  function current() {
    const state = root.getLifecycleState()
    return state.visibleWorkspace === 'caseInsert' && state.activeSession?.kind === 'caseInsert' ? state.activeSession : null
  }
  function live() {
    const session = current()
    return session && session.id === draft?.sessionId && session.revision === draft.revision ? draft : null
  }
  function cancel(key?: string) {
    if (!draft || (key !== undefined && key !== draft.key)) return
    draft = null
    notify()
  }
  function finish(key?: string): ApplicationCaseInsertContinuousEditFinishResult {
    if (!draft || (key !== undefined && key !== draft.key)) return { status: 'success', value: undefined }
    const edit = live(), session = current()
    if (!edit || !session) {
      cancel()
      return { status: 'success', value: undefined }
    }
    const surface = session.project.caseInsert.templates[edit.pane]
    const basis = { sessionId: session.id, expectedRevision: edit.revision, pane: edit.pane }
    const result = edit.primary
      ? root.commitCasePrimaryArtwork({ ...basis, key: edit.primary, slot: edit.slot })
      : root.commitCaseArtworkGroup({ ...basis, group: { additionalArtworkEnabled: surface.additionalArtworkEnabled,
        artworkSlots: surface.artworkSlots.map(slot => slot.id === edit.slot.id ? edit.slot : slot) } })
    if (result === 'committed' || result === 'no-op') {
      cancel()
      return { status: 'success', value: undefined }
    }
    const message = 'The current artwork edit could not be completed safely.'
    return { status: 'failure', error: { code: 'case.artwork-draft-not-committed', userMessage: message, recoverable: true },
      feedback: { kind: 'error', message } }
  }
  return {
    begin(key: string, pane: Pane, target: CaseArtworkTarget) {
      if (live()) return false
      const session = current()
      const surface = session?.project.caseInsert.templates[pane]
      const primary = 'primary' in target ? target.primary : undefined
      const slot = 'slotId' in target ? surface?.artworkSlots.find(slot => slot.id === target.slotId) : surface?.[target.primary]
      if (!session || !slot?.enabled || (!primary && !surface?.additionalArtworkEnabled)) return false
      draft = { key, sessionId: session.id, revision: session.revision, pane, primary, slot }
      return true
    },
    update(key: string, update: (slot: Slot) => Slot) {
      const active = live()
      if (!active || active.key !== key) return
      const slot = update(active.slot)
      if (slot === active.slot) return
      draft = { ...active, slot }
      notify()
    },
    finish, cancel, read: live,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    observe() { if (draft && !live()) cancel() },
  }
}

export type CaseArtworkDraft = ReturnType<typeof createCaseArtworkDraft>

export function useCaseArtworkDraft(root: ApplicationLifecycleCompositionRoot) {
  const controller = useMemo(() => createCaseArtworkDraft(root), [root])
  useLayoutEffect(() => {
    const unsubscribe = root.subscribe(controller.observe)
    return () => { unsubscribe(); controller.cancel() }
  }, [controller, root])
  const draft = useSyncExternalStore(controller.subscribe, controller.read, controller.read)
  return { controller, draft }
}
