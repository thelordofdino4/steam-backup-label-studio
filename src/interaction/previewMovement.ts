import type { DragPoint, PercentDragState } from './dragGeometry.ts'

export type PreviewMovement = {
  snap: boolean
  guides?: SnapGuides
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

type SnapTarget = 'center' | 'min' | 'max' | 'neighbor'
type AxisSnap = { value: number; target?: SnapTarget }
type SnapResult = { point: DragPoint; x?: SnapTarget; y?: SnapTarget }
type SnapGuide = { percent: number; label: string }
export type SnapGuides = { x?: SnapGuide; y?: SnapGuide }

/** Keep the chosen target together with the position. An axis that didn't
 * move, a nudge or a manual value must never attract or light up a guide. */
export function snapPreviewDrag(
  point: DragPoint,
  start: Pick<PercentDragState, 'startX' | 'startY'>,
  ranges: MovementRanges,
  neighbor?: DragPoint,
  centerX = 50,
): SnapResult {
  function snap(value: number, origin: number, range: AxisRange, center: number, nearby?: number): AxisSnap {
    if (value === origin) return { value }
    let result: AxisSnap = { value }
    let distance = 1
    const targets = { center, min: range.min, max: range.max, neighbor: nearby }
    for (const target of ['center', 'min', 'max', 'neighbor'] as const) {
      const guide = targets[target]
      if (guide === undefined || guide < range.min || guide > range.max) continue
      const gap = Math.abs(guide - value)
      if (gap < distance) {
        result = { value: guide, target }
        distance = gap
      }
    }
    return result
  }
  const x = snap(point.x, start.startX, ranges.x, centerX, neighbor?.x)
  const y = snap(point.y, start.startY, ranges.y, 50, neighbor?.y)
  return { point: { x: x.value, y: y.value }, x: x.target, y: y.target }
}

/** Map only accepted alignments into the preview. In particular the Disc
 * safety clamp can move one axis after the other axis snaps. */
export function previewSnapGuides(
  result: SnapResult,
  placed: DragPoint,
  options: { neighbor?: string; offsetX?: number; region?: { x: number; y: number; width: number; height: number } } = {},
): SnapGuides | undefined {
  const { region, offsetX = 0, neighbor } = options
  function line(axis: 'x' | 'y'): SnapGuide | undefined {
    const target = result[axis]
    if (!target || Math.abs(placed[axis] - result.point[axis]) > 0.000001) return
    const labels = {
      center: 'Center',
      neighbor,
      min: axis === 'x' ? 'Left limit' : 'Top limit',
      max: axis === 'x' ? 'Right limit' : 'Bottom limit',
    }
    const label = labels[target]
    if (!label) return
    const value = placed[axis] + (axis === 'x' ? offsetX : 0)
    const percent = region ? region[axis] + value * (axis === 'x' ? region.width : region.height) / 100 : value
    return { percent, label }
  }
  const x = line('x')
  const y = line('y')
  return x || y ? { x, y } : undefined
}
