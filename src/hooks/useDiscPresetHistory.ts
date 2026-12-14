import { useState } from 'react'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'

type HistoryOffer = { id: string; revision: number; direction: 'undo' | 'redo' }

/** The button points to one existing history edge. A later edit or workspace
 * change retires it instead of undoing whatever the new history head contains. */
export function useDiscPresetHistory(rendered: DiscProjectSession | null) {
  const [offer, setOffer] = useState<HistoryOffer | null>(null)
  const currentOffer = offer && rendered?.id === offer.id && rendered.revision === offer.revision ? offer : null
  if (offer && !currentOffer) setOffer(null)
  return {
    direction: currentOffer?.direction,
    remember(session: DiscProjectSession) {
      setOffer({ id: session.id, revision: session.revision, direction: 'undo' })
    },
    step(read: () => DiscProjectSession | undefined, stepHistory: (direction: 'undo' | 'redo') => string) {
      const before = read()
      if (!currentOffer || before?.id !== currentOffer.id || before.revision !== currentOffer.revision) return false
      if (stepHistory(currentOffer.direction) !== 'committed') return false
      const after = read()
      if (after?.id !== before.id || after.revision !== before.revision + 1) return false
      setOffer({ id: after.id, revision: after.revision, direction: currentOffer.direction === 'undo' ? 'redo' : 'undo' })
      return true
    },
  }
}
