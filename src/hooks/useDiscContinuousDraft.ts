import { useContext, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import type { ApplicationLifecycleRuntime } from '../app/applicationLifecycleRuntime.ts'
import type { ApplicationCaseInsertContinuousEditFinishResult } from '../app/applicationCaseInsertContinuousEditPort.ts'

type Draft<Value> = {
  key: string
  sessionId: string
  revision: number
  value: Value
  submit: (value: Value) => boolean
}

function createDiscDraft<Value>(runtime: ApplicationLifecycleRuntime | null, owner: 'artwork' | 'text') {
  let draft: Draft<Value> | undefined
  let changed = false
  const listeners = new Set<() => void>()
  function notify() { for (const listener of listeners) listener() }
  function current() {
    const state = runtime?.root.getLifecycleState()
    return state?.visibleWorkspace === 'disc' && state.activeSession?.kind === 'disc' ? state.activeSession : null
  }
  function live() {
    const session = current()
    return draft && session?.id === draft.sessionId && session.revision === draft.revision ? draft : undefined
  }
  function cancel(key?: string) {
    if (!draft || (key !== undefined && draft.key !== key)) return
    draft = undefined
    changed = false
    notify()
  }
  return {
    begin(key: string, before: Value, submit: Draft<Value>['submit']) {
      const session = current()
      if (!session || live() || !runtime?.root.canCommitDiscBackground()) return false
      draft = { key, sessionId: session.id, revision: session.revision, value: before, submit }
      return true
    },
    update(key: string, derive: (before: Value) => Value) {
      const active = live()
      if (!active || active.key !== key) return
      const value = derive(active.value)
      if (value === active.value) return
      active.value = value
      if (!changed) {
        changed = true
        runtime?.projectAsyncWork.invalidateAll()
      }
      notify()
    },
    finish(key?: string): ApplicationCaseInsertContinuousEditFinishResult {
      const active = live()
      if (active && (key === undefined || key === active.key) && !active.submit(active.value)) {
        const message = `The active Disc ${owner} edit could not be completed.`
        return { status: 'failure', error: { code: `disc.${owner}-draft-not-committed`, userMessage: message, recoverable: true },
          feedback: { kind: 'error', message } }
      }
      cancel(key)
      return { status: 'success', value: undefined }
    },
    read: () => live()?.value ?? null,
    hasPendingChanges: () => changed && !!live(),
    observe: () => { if (draft && !live()) cancel() },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    cancel,
  }
}

export function useDiscContinuousDraft<Value>(owner: 'artwork' | 'text') {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  const controller = useMemo(() => createDiscDraft<Value>(runtime, owner), [runtime, owner])
  const value = useSyncExternalStore(controller.subscribe, controller.read, controller.read)
  useLayoutEffect(() => {
    if (!runtime) return
    const unregister = runtime.registerDiscContinuousEdit(controller)
    const unsubscribe = runtime.root.subscribe(controller.observe)
    return () => { unregister(); unsubscribe(); controller.cancel() }
  }, [controller, runtime])
  return { controller, value }
}
