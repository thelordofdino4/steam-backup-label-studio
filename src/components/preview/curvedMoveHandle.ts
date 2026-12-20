type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>
type Obstacle = Pick<Box, 'top' | 'bottom' | 'left' | 'right'>

// textPath bounds can span the whole disc, including the path origin.
// Measure the actual baseline in the preview's screen coordinate system.
function lettering(disc: HTMLElement) {
  const blocked: Obstacle[] = []
  for (const text of disc.querySelectorAll<SVGTextElement>('.disc-text-layer-hit-target text')) {
    const matrix = text.getScreenCTM()
    if (!matrix) continue
    if (!text.querySelector('textPath')) {
      blocked.push(text.getBoundingClientRect())
      continue
    }
    const em = parseFloat(getComputedStyle(text).fontSize) * Math.hypot(matrix.a, matrix.b)
    const count = text.getNumberOfChars()
    for (let i = 0; i < count; i++) {
      const start = text.getStartPositionOfChar(i).matrixTransform(matrix)
      const end = text.getEndPositionOfChar(i).matrixTransform(matrix)
      blocked.push({
        left: Math.min(start.x, end.x) - em, right: Math.max(start.x, end.x) + em,
        top: Math.min(start.y, end.y) - em, bottom: Math.max(start.y, end.y) + em,
      })
    }
  }
  return blocked.sort((a, b) => a.top - b.top)
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

// Try the existing center line first. Fit the entire handle between the
// circular edge, the viewport and the occupied bands of lettering.
function handleCenter(sheet: Box, frame: Box, button: Box, blocked: Obstacle[]) {
  const radius = sheet.width / 2
  const cx = sheet.left + radius
  const cy = sheet.top + sheet.height / 2
  const w = button.width / 2 + 5
  const h = button.height / 2 + 5
  const wantedY = button.top + button.height / 2
  const left = Math.max(frame.left, sheet.left) + w
  const right = Math.min(frame.right, sheet.right) - w
  const center = clamp(cx, left, right)
  let nearest: { x: number; y: number; distance: number } | undefined
  function tryColumn(x: number) {
    const span = Math.sqrt(Math.max(0, radius ** 2 - (Math.abs(cx - x) + w) ** 2))
    let min = Math.max(frame.top, cy - span) + h
    const max = Math.min(frame.bottom, cy + span) - h
    function gap(limit: number) {
      if (min > limit) return
      const y = clamp(wantedY, min, limit)
      const distance = Math.hypot(x - center, y - wantedY)
      if (!nearest || distance < nearest.distance) nearest = { x, y, distance }
    }
    for (const item of blocked) {
      if (item.top - h > max) break
      if (item.left >= x + w || item.right <= x - w || item.bottom + h <= min) continue
      gap(item.top - h)
      min = item.bottom + h
      if (min > max) return
    }
    gap(max)
  }
  tryColumn(center)
  for (let offset = 8; offset <= right - left && (!nearest || offset < nearest.distance); offset += 8) {
    if (center - offset >= left) tryColumn(center - offset)
    if (center + offset <= right) tryColumn(center + offset)
  }
  // A fully occupied view still needs a reachable drag target.
  return nearest ?? { x: center, y: clamp(cy, frame.top + h, frame.bottom - h) }
}

export function placeCurvedMoveHandle(disc: HTMLElement, viewport: HTMLElement, handle: HTMLButtonElement) {
  const sheet = disc.getBoundingClientRect()
  const scale = sheet.width / disc.offsetWidth
  if (!scale) return
  handle.style.translate = ''
  const rect = handle.getBoundingClientRect()
  const point = handleCenter(sheet, viewport.getBoundingClientRect(), rect, lettering(disc))
  handle.style.translate = `${(point.x - rect.left - rect.width / 2) / scale}px ${(point.y - rect.top - rect.height / 2) / scale}px`
}
