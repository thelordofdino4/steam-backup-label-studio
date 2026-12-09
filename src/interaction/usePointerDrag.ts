import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react'
import type { PointerDragStart } from './dragGeometry'

export type PointerDragActivationOptions = {
  activationDelayMs?: number
  movementTolerancePx?: number
}

type PointerDragOptions<TDragState extends PointerDragStart, TElement extends Element> = {
  applyReleasePoint?: boolean
  onDragEnd?: (dragState: TDragState, commit: boolean) => void
  onDragMove: (dragState: TDragState, event: PointerEvent<TElement>) => void
  stopPropagation?: boolean
}

type ActivePointerDrag<TDragState extends PointerDragStart, TElement extends Element> = {
  activationTimeoutId: number | null
  removeCancelListeners?: () => void
  activated: boolean
  currentTarget: TElement
  dragState: TDragState
  lastClientX: number
  lastClientY: number
  movementTolerancePx: number
  pointerId: number
}

const DEFAULT_POINTER_DRAG_MOVEMENT_TOLERANCE_PX = 6

function getPointerTravelDistance(
  dragState: PointerDragStart,
  clientX: number,
  clientY: number,
) {
  const deltaX = clientX - dragState.startClientX
  const deltaY = clientY - dragState.startClientY

  return Math.sqrt(deltaX * deltaX + deltaY * deltaY)
}

export function usePointerDrag<
  TDragState extends PointerDragStart,
  TElement extends Element = Element,
>({
  applyReleasePoint = false,
  onDragEnd,
  onDragMove,
  stopPropagation = false,
}: PointerDragOptions<TDragState, TElement>) {
  const activeDragRef =
    useRef<ActivePointerDrag<TDragState, TElement> | null>(null)

  const finishRef = useRef(onDragEnd)
  useLayoutEffect(() => { finishRef.current = onDragEnd }, [onDragEnd])

  const clearActiveDrag = useCallback((ending = false) => {
    const activeDrag = activeDragRef.current

    if (!activeDrag) {
      return
    }

    // Retire before releasing capture so a follow-up event cannot reuse this gesture.
    activeDragRef.current = null
    activeDrag.removeCancelListeners?.()
    if (!ending) finishRef.current?.(activeDrag.dragState, false)
    if (activeDrag.activationTimeoutId !== null) {
      window.clearTimeout(activeDrag.activationTimeoutId)
    }

    if (activeDrag.currentTarget.hasPointerCapture(activeDrag.pointerId)) {
      activeDrag.currentTarget.releasePointerCapture(activeDrag.pointerId)
    }
  }, [])

  const beginPointerDrag = useCallback(
    (
      event: PointerEvent<TElement>,
      dragState: TDragState,
      activationOptions: PointerDragActivationOptions = {},
    ) => {
      if (stopPropagation) {
        event.stopPropagation()
      }

      clearActiveDrag()
      event.currentTarget.setPointerCapture(event.pointerId)

      const activationDelayMs = activationOptions.activationDelayMs ?? 0
      const activeDrag: ActivePointerDrag<TDragState, TElement> = {
        activationTimeoutId: null,
        activated: activationDelayMs <= 0,
        currentTarget: event.currentTarget,
        dragState,
        lastClientX: dragState.startClientX,
        lastClientY: dragState.startClientY,
        movementTolerancePx: activationOptions.movementTolerancePx ??
          DEFAULT_POINTER_DRAG_MOVEMENT_TOLERANCE_PX,
        pointerId: event.pointerId,
      }

      if (activationDelayMs > 0) {
        activeDrag.activationTimeoutId = window.setTimeout(() => {
          const currentDrag = activeDragRef.current
          if (currentDrag?.pointerId === event.pointerId) {
            currentDrag.activated = true
            currentDrag.activationTimeoutId = null
          }
        }, activationDelayMs)
      }

      if (finishRef.current) {
        const target = event.currentTarget
        const cancel = (lost: Event) => {
          if ((lost as globalThis.PointerEvent).pointerId === activeDrag.pointerId && activeDragRef.current === activeDrag) clearActiveDrag()
        }
        target.addEventListener('lostpointercapture', cancel)
        target.addEventListener('pointercancel', cancel)
        activeDrag.removeCancelListeners = () => {
          target.removeEventListener('lostpointercapture', cancel)
          target.removeEventListener('pointercancel', cancel)
        }
      }
      activeDragRef.current = activeDrag
    },
    [clearActiveDrag, stopPropagation],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<TElement>) => {
      const activeDrag = activeDragRef.current

      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return
      }

      if (stopPropagation) {
        event.stopPropagation()
      }

      if (!activeDrag.activated) {
        if (
          getPointerTravelDistance(
            activeDrag.dragState,
            event.clientX,
            event.clientY,
          ) > activeDrag.movementTolerancePx
        ) {
          clearActiveDrag()
        }

        return
      }

      activeDrag.lastClientX = event.clientX
      activeDrag.lastClientY = event.clientY
      onDragMove(activeDrag.dragState, event)
    },
    [clearActiveDrag, onDragMove, stopPropagation],
  )

  const endPointerDrag = useCallback(
    (event: PointerEvent<TElement>) => {
      const activeDrag = activeDragRef.current

      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return
      }

      if (stopPropagation) {
        event.stopPropagation()
      }

      const shouldApplyRelease = applyReleasePoint &&
        event.type === 'pointerup' &&
        activeDrag.activated &&
        event.currentTarget === activeDrag.currentTarget &&
        activeDrag.currentTarget.isConnected &&
        (event.clientX !== activeDrag.lastClientX || event.clientY !== activeDrag.lastClientY)

      clearActiveDrag(true)
      if (shouldApplyRelease) {
        onDragMove(activeDrag.dragState, event)
      }
      finishRef.current?.(activeDrag.dragState, event.type === 'pointerup' && activeDrag.activated)
    },
    [applyReleasePoint, clearActiveDrag, onDragMove, stopPropagation],
  )

  const cancelPointerDrag = useCallback(() => {
    clearActiveDrag()
  }, [clearActiveDrag])

  useEffect(() => cancelPointerDrag, [cancelPointerDrag])

  return {
    beginPointerDrag,
    handlePointerMove,
    endPointerDrag,
    cancelPointerDrag,
  }
}
