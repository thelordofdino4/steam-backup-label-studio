import { useLayoutEffect, useState, type RefObject } from 'react'
import type { EditorWorkspace } from '../editor/editorTypes'
import { getDiscPreviewCoordinateSize } from '../interaction/discPreviewCoordinates'

const DEFAULT_DISC_PREVIEW_SIZE = 640

export function useDiscPreviewSize({
  sessionId,
  activeWorkspace,
  discPreviewRef,
}: {
  sessionId?: string
  activeWorkspace: EditorWorkspace
  discPreviewRef: RefObject<HTMLDivElement | null>
}) {
  const [sizes, setSizes] = useState({
    live: DEFAULT_DISC_PREVIEW_SIZE,
    opening: DEFAULT_DISC_PREVIEW_SIZE,
  })

  useLayoutEffect(() => {
    if (activeWorkspace !== 'disc') {
      return
    }

    const previewElement = discPreviewRef.current

    if (!previewElement) {
      return
    }

    let opening = 0
    const updatePreviewSize = () => {
      // CSS transforms belong to PreviewViewport, not the saved offset basis.
      const nextSize = getDiscPreviewCoordinateSize(previewElement, 0)

      if (Number.isFinite(nextSize) && nextSize > 0) {
        opening ||= nextSize
        setSizes(previous => previous.live === nextSize && previous.opening === opening
          ? previous : { live: nextSize, opening })
      }
    }

    updatePreviewSize()

    if (typeof ResizeObserver === 'undefined') {
      return
    }

    const resizeObserver = new ResizeObserver(updatePreviewSize)
    resizeObserver.observe(previewElement)

    return () => resizeObserver.disconnect()
  }, [activeWorkspace, discPreviewRef, sessionId])

  return sizes
}
