import { previewNudgeDelta, type TextNudge } from '../../interaction/previewMovement'
import type {
  PointerEventHandler,
  Ref,
} from 'react'
import {
  stopInlineTextEditorClick,
} from './inlinePreviewTextRibbonControls'

const INLINE_TEXT_EDGE_MOVE_HITS = [
  'top',
  'right',
  'bottom',
  'left',
  'top-left',
  'top-right',
  'bottom-right',
  'bottom-left',
]

type InlinePreviewTextEditorMoveRingProps = {
  onNudge?: TextNudge
  isDragging: boolean
  moveEdgeRef: Ref<HTMLDivElement>
  moveHandleRef: Ref<HTMLButtonElement>
  onMoveEdgePointerRelease: PointerEventHandler<HTMLSpanElement>
}

export function InlinePreviewTextEditorMoveRing({
  onNudge,
  isDragging,
  moveEdgeRef,
  moveHandleRef,
  onMoveEdgePointerRelease,
}: InlinePreviewTextEditorMoveRingProps) {
  return (
    <div
      ref={moveEdgeRef}
      aria-hidden={onNudge ? undefined : true}
      className={[
        'inline-preview-text-edge-move-ring',
        isDragging ? 'is-dragging' : '',
      ].filter(Boolean).join(' ')}
      data-smoke-id="inline-text-edge-move-ring"
    >
      {INLINE_TEXT_EDGE_MOVE_HITS.map((edge) => (
        <span
          key={edge}
          className={[
            'inline-preview-text-edge-move-hit',
            `inline-preview-text-edge-move-hit--${edge}`,
          ].join(' ')}
          data-smoke-id={`inline-text-edge-move-${edge}`}
          onPointerUp={onMoveEdgePointerRelease}
          onPointerCancel={onMoveEdgePointerRelease}
          onLostPointerCapture={onMoveEdgePointerRelease}
          onClick={stopInlineTextEditorClick}
        />
      ))}
      <button
        ref={moveHandleRef}
        className={[
          'inline-preview-text-move-handle',
          isDragging ? 'is-dragging' : '',
        ].filter(Boolean).join(' ')}
        data-smoke-id="inline-text-move-handle"
        type="button"
        title={onNudge ? 'Move with arrows. Hold Shift for larger steps.' : undefined}
        onClick={stopInlineTextEditorClick}
        onKeyDown={event => {
          if (!onNudge || isDragging || event.defaultPrevented) return
          const delta = previewNudgeDelta(event.nativeEvent)
          if (!delta) return
          event.preventDefault()
          event.stopPropagation()
          onNudge(delta)
        }}
      >
        Move
      </button>
    </div>
  )
}
