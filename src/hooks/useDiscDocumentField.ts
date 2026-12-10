import { useCallback, useContext, useSyncExternalStore } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'

/** Subscribe only to the persisted field this control displays. An event from
 * a replaced editor cannot commit into the new session. */
export function useDiscDocumentField<Key extends 'editor' | 'export' | 'discNumberArtwork' | 'template' | 'steamBackupLogo' | 'game' | 'additionalArtwork' | 'titleArtwork' | 'discText' | 'metadata' | 'logoAssets' | 'platformMarks' | 'mediaMark' | 'technicalMarks' | 'ratingBadge'>(key: Key) {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  if (!runtime) throw new Error('ApplicationLifecycleBoundary is required.')
  const root = runtime.root
  const readSession = useCallback(() => {
    const session = root.getLifecycleState().activeSession
    return session?.kind === 'disc' ? session : null
  }, [root])
  const readField = useCallback(() => readSession()?.project[key], [readSession, key])
  const readId = () => readSession()?.id
  const value = useSyncExternalStore(root.subscribe, readField, readField)
  const sessionId = useSyncExternalStore(root.subscribe, readId, readId)

  function edit<Value>(write: (root: ApplicationLifecycleCompositionRoot, session: DiscProjectSession) => Value) {
    const session = readSession()
    if (session && session.id === sessionId) return write(root, session)
  }
  return { value, edit, readField, readSession }
}
