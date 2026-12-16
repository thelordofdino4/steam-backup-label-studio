import { getStraightDiscTextLineVisualBounds, type StraightDiscTextRenderLayout } from './renderLayout.ts'
import { measureDiscTextWithBrowserCanvas } from './svgLayer.ts'
import { renderDiscArtwork, type DiscRenderInput } from '../export/exportPng.ts'
import { chooseReadablePaint, type TextBackdrop } from '../text/readability.ts'
import { DISC_TEXT_STRAIGHT_STROKE_OPACITY, hasStraightDiscTextStroke } from './straightTextPaintGeometry.ts'
import type { DiscTextKey } from './types.ts'

export type FixDiscReadability = (key: DiscTextKey, layout: StraightDiscTextRenderLayout) => void

// Line positions already include rich wrapping, alignment and visual avoidance.
// Map their 0-100 SVG coordinates to the undecorated artwork, never the viewport.
export function sampleDiscBackdrop(
  layout: StraightDiscTextRenderLayout,
  { context, discContentSize: size, discOrigin, physicalCenterHoleRadius: hole }:
    Awaited<ReturnType<typeof renderDiscArtwork>>,
) {
  const spans: TextBackdrop[] = []
  const center = discOrigin + size / 2
  const scale = size / 100
  for (const line of layout.lines) {
    if (!line.text.trim()) continue
    const bounds = getStraightDiscTextLineVisualBounds(line, layout, measureDiscTextWithBrowserCanvas)
    const x = Math.max(discOrigin, discOrigin + Math.floor(bounds.left * scale))
    const y = Math.max(discOrigin, discOrigin + Math.floor(bounds.top * scale))
    const width = Math.min(discOrigin + size, discOrigin + Math.ceil(bounds.right * scale)) - x
    const height = Math.min(discOrigin + size, discOrigin + Math.ceil(bounds.bottom * scale)) - y
    if (!(width > 0 && height > 0)) return []
    const { data } = context.getImageData(x, y, width, height)
    let start = bounds.left
    for (const run of line.runs?.length ? line.runs : [{ text: line.text, width: line.width }]) {
      const left = discOrigin + start * scale
      start += run.width
      if (!run.text.trim()) continue
      const span: TextBackdrop = { fixedColor: 'color' in run ? run.color : undefined, pixels: [] }
      spans.push(span)
      const columns = Math.min(64, Math.ceil(run.width * scale))
      for (let i = 0; i < columns; i++) {
        const px = Math.floor(left + (i + 0.5) * run.width * scale / columns)
        if (px < x || px >= x + width) continue
        for (let j = 0; j < 7; j++) {
          const py = y + Math.floor((j + 0.5) * height / 7)
          const radius = Math.hypot(px + 0.5 - center, py + 0.5 - center)
          if (radius <= hole || radius >= size / 2) continue
          const index = ((py - y) * width + px - x) * 4
          if (data[index + 3] !== 255) continue
          span.pixels.push([data[index], data[index + 1], data[index + 2]])
        }
      }
    }
  }
  return spans
}

export async function planDiscReadability(
  input: DiscRenderInput,
  key: DiscTextKey,
  layout: StraightDiscTextRenderLayout,
) {
  const artwork = await renderDiscArtwork(input)
  try {
    const style = input.discTextStyles[key]
    const result = chooseReadablePaint(style, sampleDiscBackdrop(layout, artwork), {
      opacity: DISC_TEXT_STRAIGHT_STROKE_OPACITY, enabled: hasStraightDiscTextStroke(style),
    })
    if (result.kind === 'outline') {
      return { kind: 'outline', contrast: style.contrast === 'shadow' ? 'strokeShadow' : 'stroke' } as const
    }
    return result
  } finally {
    artwork.canvas.width = artwork.canvas.height = 0
  }
}
