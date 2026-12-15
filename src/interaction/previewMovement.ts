import type { DragPoint, PercentDragState } from './dragGeometry.ts'

export type PreviewMovement = {
  snap: boolean
  setSnap(enabled: boolean): void
  supports(id: string): boolean
  nudge(id: string, delta: DragPoint): void
}

export type TextNudge = (delta: DragPoint) => void

type DirectionKey = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'isComposing' | 'defaultPrevented'>

/** Only the focused preview or an explicit Move handle calls this. Steps use
 * the same percentage coordinates as the drag and placement controls. */
export function previewNudgeDelta(event: DirectionKey): DragPoint | null {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return null
  const step = event.shiftKey ? 1 : 0.1
  switch (event.key) {
    case 'ArrowUp': return { x: 0, y: -step }
    case 'ArrowDown': return { x: 0, y: step }
    case 'ArrowLeft': return { x: -step, y: 0 }
    case 'ArrowRight': return { x: step, y: 0 }
    default: return null
  }
}

export function offsetPreviewPoint(point: DragPoint, delta: DragPoint): DragPoint {
  return { x: point.x + delta.x, y: point.y + delta.y }
}

type AxisRange = { min: number; max: number }
type MovementRanges = { x: AxisRange; y: AxisRange }

/** Snap only an axis actually dragged. Keyboard and numeric changes always
 * stay precise, even when the pointer magnet would capture a small step. */
export function snapPreviewDrag(
  point: DragPoint,
  start: Pick<PercentDragState, 'startX' | 'startY'>,
  ranges: MovementRanges,
  neighbor?: DragPoint,
  centerX = 50,
): DragPoint {
  function snap(value: number, origin: number, range: AxisRange, center: number, nearby?: number) {
    if (value === origin) return value
    let result = value
    let distance = 1
    for (const guide of [center, range.min, range.max, nearby]) {
      if (guide === undefined || guide < range.min || guide > range.max) continue
      const gap = Math.abs(guide - value)
      if (gap < distance) {
        result = guide
        distance = gap
      }
    }
    return result
  }
  return {
    x: snap(point.x, start.startX, ranges.x, centerX, neighbor?.x),
    y: snap(point.y, start.startY, ranges.y, 50, neighbor?.y),
  }
}
