/** Opaque artwork samples, grouped by line or explicitly colored run. */
export type RGB = readonly [number, number, number]
export type TextBackdrop = { pixels: RGB[]; fixedColor?: string }
type Paint = {
  color: string
  backgroundEnabled: boolean
  backgroundColor: string
  backgroundOpacity: number
}

function rgb(hex: string): RGB | undefined {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return
  const n = Number.parseInt(hex.slice(1), 16)
  return [n >> 16, n >> 8 & 255, n & 255]
}

function linear(channel: number) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export function luminance([r, g, b]: RGB) {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

// A practical lower-tail check for each span. Blend the existing plate
// in sRGB before testing contrast. Shadows and thin strokes are not solid fills.
function readable(spans: TextBackdrop[], paint: Paint, blackStroke = 0) {
  const plate = rgb(paint.backgroundColor)
  const alpha = paint.backgroundEnabled ? paint.backgroundOpacity : 0
  if (!plate) return false
  return spans.every(({ fixedColor, pixels }) => {
    const ink = rgb(fixedColor ?? paint.color)
    if (!ink) return false
    const foreground = luminance(ink)
    let misses = 0
    for (const [r, g, b] of pixels) {
      const background = luminance([
        plate[0] * alpha + r * (1 - alpha),
        plate[1] * alpha + g * (1 - alpha),
        plate[2] * alpha + b * (1 - alpha),
      ])
      const ratio = (Math.max(foreground, background) + 0.05) /
        (Math.min(foreground, background) + 0.05)
      if (ratio >= 4.5) continue
      // A thin dark edge can help light ink over isolated highlights.
      // Only count it if even the brightest underlying pixel would work.
      const edge = linear(255 * (1 - blackStroke))
      const edgeHelps = blackStroke > 0 && (foreground + 0.05) / (edge + 0.05) >= 4.5
      if (++misses > pixels.length * (edgeHelps ? 0.3 : 0.1)) return false
    }
    return true
  })
}

export function chooseReadablePaint(
  current: Paint, spans: TextBackdrop[], outline?: { opacity: number; enabled: boolean },
) {
  if (!spans.length || spans.some(span => !span.pixels.length ||
    (span.fixedColor !== undefined && !rgb(span.fixedColor)))) {
    return { kind: 'unavailable' } as const
  }
  if (readable(spans, current)) return { kind: 'unchanged' } as const

  if (outline?.enabled && readable(spans, current, outline.opacity)) return { kind: 'unchanged' } as const

  const extremes = ['#000000', '#ffffff']
  const colors = spans.some(span => !span.fixedColor)
    ? [...new Set([current.color, ...extremes])]
    : [current.color]
  for (const color of colors.slice(1)) {
    if (readable(spans, { ...current, color })) return { kind: 'fill', color } as const
  }

  if (outline && !outline.enabled && readable(spans, current, outline.opacity)) {
    return { kind: 'outline' } as const
  }

  // Preserve the user's ink first. Prefer the current background color and
  // use the lightest useful opacity. Never rewrite an individual word.
  for (const color of colors) {
    for (const backgroundOpacity of [0.4, 0.6, 0.8, 1]) {
      for (const backgroundColor of new Set([current.backgroundColor, ...extremes])) {
        const paint = { color, backgroundEnabled: true, backgroundColor, backgroundOpacity }
        if (readable(spans, paint)) return { kind: 'plate', ...paint } as const
      }
    }
  }
  return { kind: 'manual' } as const
}
