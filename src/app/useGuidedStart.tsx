import { useContext, useEffect, useRef, useState } from 'react'
import type { EditorProjectType } from '../editor/editorTypes'
import type { ActiveDiscPresetState } from '../presets/discPresetTargetedApplication'
import { ApplicationLifecycleRuntimeContext } from './applicationLifecycleRuntimeContext'
import { createGuidedDraft, type GuidedDraft, type GuidedStartSeed } from './guidedStartSession'

export type GuidedWorkspace = {
  kind: EditorProjectType
  cancel: () => void
  finish: (preset: ActiveDiscPresetState | null) => Promise<void>
  pending: boolean
  message: string
}

export function useGuidedStart() {
  const host = useContext(ApplicationLifecycleRuntimeContext)!
  const [draft, setDraft] = useState<GuidedDraft | null>(null)
  const active = useRef<GuidedDraft | null>(null)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const seed = useRef<GuidedStartSeed | null>(null)
  const returnFocus = useRef(false)
  useEffect(() => () => { active.current?.dispose() }, [])
  useEffect(() => {
    if (!draft && returnFocus.current) {
      returnFocus.current = false
      document.getElementById('home-guided-start')?.focus()
    }
  }, [draft])

  function start(kind: EditorProjectType) {
    if (active.current || host.root.getBusyState().occupiedScopes.length) return
    const next = createGuidedDraft(kind)
    active.current = next
    host.setGuidedStartActive(true)
    setMessage('')
    setDraft(next)
  }

  function leave(cancelled: boolean) {
    active.current?.dispose()
    active.current = null
    host.setGuidedStartActive(false)
    returnFocus.current = cancelled
    setDraft(null)
  }

  async function finish(preset: ActiveDiscPresetState | null) {
    if (!draft || active.current !== draft || seed.current) return
    let request: GuidedStartSeed | null
    try {
      request = draft.capture(preset)
    } catch {
      setMessage('The design could not be prepared. Check the artwork and try again.')
      return
    }
    if (!request) {
      setMessage('Finish the current change before opening the editor.')
      return
    }
    setMessage('')
    setPending(true)
    seed.current = request
    host.setGuidedStartActive(false)
    try {
      const result = await host.root.dispatch(draft.kind === 'disc' ? 'project.new-disc' : 'project.new-case')
      if (active.current !== draft) return
      if (result.disposition === 'executed' && result.result.status === 'success') {
        leave(false)
      } else {
        setMessage(result.disposition === 'executed' && result.result.status === 'failure'
          ? result.result.error.userMessage
          : 'Your draft is still here. Review it or try opening the editor again.')
      }
    } finally {
      seed.current = null
      if (active.current === draft) host.setGuidedStartActive(true)
      setPending(false)
    }
  }

  return {
    start, readSeed: () => seed.current, draft,
    workspace: draft ? {
      kind: draft.kind, pending, message, finish,
      cancel: () => { if (!seed.current && active.current === draft) leave(true) },
    } : undefined,
  }
}
