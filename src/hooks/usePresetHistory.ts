import { useState } from 'react'
type HistoryHead = { id: string; revision: number }

type HistoryOffer = { id: string; revision: number; direction: 'undo' | 'redo' }

/** The button points to one history edge in the retained project. Visiting Home
 * keeps it. Editing or replacing the project retires it. */
export function usePresetHistory(rendered: HistoryHead | null) {
  const [offer, setOffer] = useState<HistoryOffer | null>(null)
  const currentOffer = offer && rendered?.id === offer.id && rendered.revision === offer.revision ? offer : null
  if (offer && !currentOffer) setOffer(null)
  return {
    direction: currentOffer?.direction,
    remember(session: HistoryHead) {
      setOffer({ id: session.id, revision: session.revision, direction: 'undo' })
    },
    step(read: () => HistoryHead | undefined, stepHistory: (direction: 'undo' | 'redo') => string) {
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
