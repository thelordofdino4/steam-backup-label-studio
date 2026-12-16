import { useLayoutEffect } from 'react'
import { planDiscReadability, type FixDiscReadability } from '../discText/readability.ts'
import type { DiscTextKey } from '../discText/types.ts'
import type { DiscTextStyle } from '../discText/styles.ts'
import type { DiscRenderInput } from '../export/exportPng.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'

type Options = {
  session: DiscProjectSession | null
  selected: DiscTextKey | null
  capture: (session: DiscProjectSession) => DiscRenderInput
  commit: (key: DiscTextKey, style: DiscTextStyle) => boolean
  announce: (message: string) => void
}

export function useDiscReadability({ session, selected, capture, commit, announce }: Options): FixDiscReadability {
  const work = useProjectAsyncWork()
  // Selection is transient. Leaving a target (even A → B → A) must retire its sample.
  useLayoutEffect(() => () => work.invalidate('disc-text-readability'), [work, selected])

  return async (key, layout) => {
    if (!session || key !== selected) return
    const request = work.begin('disc-text-readability')
    if (request.sessionId !== session.id || request.contentRevision !== session.revision ||
        !work.isCurrent(request)) return

    const unavailable = 'Could not check the artwork under this text. Check the preview and try again.'
    try {
      const input = capture(session)
      const result = await planDiscReadability(input, key, layout)
      if (result.kind === 'unchanged' || result.kind === 'unavailable' || result.kind === 'manual') {
        work.publish(request, () => {
          announce(result.kind === 'unchanged' ? 'Text already has good contrast.'
            : result.kind === 'manual' ? 'Adjust individual text colors manually for better contrast.'
              : unavailable)
        })
        return
      }
      const { kind, ...patch } = result
      work.commit(request, () => {
        if (commit(key, { ...input.discTextStyles[key], ...patch })) {
          announce(kind === 'fill' ? 'Updated text color for contrast.'
            : kind === 'outline' ? 'Added a text outline for contrast.'
              : 'Adjusted the text background for contrast.')
        }
      })
    } catch {
      work.publish(request, () => { announce(unavailable) })
    }
  }
}
