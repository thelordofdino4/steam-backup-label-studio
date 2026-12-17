import { luminance } from '../text/readability.ts'
import { loadImage } from '../export/canvasImage.ts'
import { isSupportedImportedImageMime } from './importedImagePolicy.ts'

type Tone = 'Dark' | 'Light' | 'Neutral' | 'Vivid' | 'Accent'
export type ArtworkSwatch = { tone: Tone; hex: string; ink: 'black' | 'white' }

// Keep an actual source pixel from each 4-bit RGB bucket. Alpha weights
// prominence, so transparent padding and antialiased edges cannot dominate.
export function artworkSwatches(data: Uint8ClampedArray): ArtworkSwatch[] {
  const bins = new Map<number, { weight: number; pixel: number }>()
  let total = 0
  for (let i = 0; i + 3 < data.length; i += 4) {
    const alpha = data[i + 3]
    if (alpha < 32) continue
    const key = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4)
    const bin = bins.get(key) ?? { weight: 0, pixel: i }
    bin.weight += alpha
    if (alpha > data[bin.pixel + 3]) bin.pixel = i
    bins.set(key, bin)
    total += alpha
  }

  const colors = Array.from(bins.values(), ({ weight, pixel }) => {
    const [r, g, b] = data.subarray(pixel, pixel + 3)
    const light = luminance([r, g, b])
    const chroma = Math.max(r, g, b) - Math.min(r, g, b)
    const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
    return { r, g, b, hex, light, chroma, weight }
  }).sort((a, b) => b.weight - a.weight)
  // Ignore tiny outliers relative to the dominant bucket, including JPEG noise.
  const prominent = colors.filter(c => c.weight >= Math.min(total * 0.005, colors[0].weight * 0.1))
  const swatches: ArtworkSwatch[] = []
  const used: typeof colors = []
  type Color = typeof colors[number]
  function choose(tone: Tone, candidates: Color[], score: (c: Color) => number) {
    let best: Color | undefined
    for (const c of candidates) {
      if (used.some(u => Math.hypot(c.r - u.r, c.g - u.g, c.b - u.b) < 42)) continue
      if (!best || score(c) > score(best)) best = c
    }
    if (!best) return
    used.push(best)
    swatches.push({ tone, hex: best.hex, ink: best.light > 0.179 ? 'black' : 'white' })
  }
  choose('Vivid', prominent.filter(c => c.chroma >= 48), c => c.chroma * Math.pow(c.weight, 0.2))
  choose('Dark', prominent.filter(c => c.light < 0.22), c => -c.light)
  choose('Light', prominent.filter(c => c.light >= 0.45), c => c.light)
  choose('Neutral', prominent.filter(c => c.chroma < 48), c => c.weight)
  // Two mid-tone hues can be distinct without either being light or dark.
  if (swatches.length < 4) choose('Accent', prominent, c => c.weight)
  return swatches
}

// Only sample project-owned rasters. No network retries, proxying or CORS
// changes. The decoded image and thumbnail belong to this one request.
export async function sampleArtwork(source: string): Promise<ArtworkSwatch[]> {
  const mime = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(source)?.[1]
  if (!source.startsWith('blob:') && (!mime || !isSupportedImportedImageMime(mime))) return []
  try {
    const image = await loadImage(source, 'palette artwork')
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 96 / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) return []
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return artworkSwatches(ctx.getImageData(0, 0, canvas.width, canvas.height).data)
  } catch {
    return []
  }
}
