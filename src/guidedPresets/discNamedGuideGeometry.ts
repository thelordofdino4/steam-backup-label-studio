import {
  getAdditionalArtworkBoundsPercent, getLogoAssetBoundsPercent, getMediaMarkPlaceholderBoundsPercent,
  getPlatformMarkPlaceholderBoundsPercent, getRatingBadgePlaceholderBoundsPercent,
  getStraightDiscTextBoundsPercent, getTechnicalMarkPlaceholderBoundsPercent, getTitleArtworkBoundsPercent,
} from '../disc/assetBounds.ts'
import type { NamedGuideSlot } from '../presets/discNamedGuideSlots.ts'
import type { DiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'

// Older presets have placement and scale but no source image proportions or
// text line breaks. Use the existing render envelopes for those entries.
function estimatedBox({ kind, center, layout }: NamedGuideSlot) {
  const { x, y, scale } = center
  if (kind === 'background') return { x: 50, y: 50, width: 100, height: 100 }
  if (kind === 'steamBanner') return { x, y, width: 60, height: 14 }
  const text = layout.text[0]
  if (text?.layout.mode === 'curved') {
    return { x: 50, y: text.layout.arcSide === 'top' ? 10 : 90, width: 42, height: 7 }
  }
  const size = kind === 'text' ? getStraightDiscTextBoundsPercent(text.role, text.layout)
    : kind === 'titleArtwork' ? getTitleArtworkBoundsPercent(null, scale)
    : kind === 'rating' || kind === 'usk' ? getRatingBadgePlaceholderBoundsPercent(scale)
    : kind === 'media' ? getMediaMarkPlaceholderBoundsPercent(scale)
    : kind === 'platform' ? getPlatformMarkPlaceholderBoundsPercent(scale)
    : kind === 'technical' || kind === 'technicalExtra' ? getTechnicalMarkPlaceholderBoundsPercent(scale)
    : kind === 'additionalArtwork' ? getAdditionalArtworkBoundsPercent(null, scale)
    : getLogoAssetBoundsPercent(null, scale)
  return { x, y, width: size.halfWidth * 2, height: size.halfHeight * 2 }
}

export function namedGuideGeometry(slot: NamedGuideSlot, layout: DiscUserPresetLayout) {
  const box = layout.guideBounds?.find(item => item.id === slot.id) ?? estimatedBox(slot)
  const visualGeometry = { kind: 'rect' as const, centerXPercent: box.x, centerYPercent: box.y,
    widthPercent: box.width, heightPercent: box.height }
  // Large artwork and curved text can span the hub. Keep the clickable label
  // on the printable annulus without swallowing clicks across the entire disc.
  const width = Math.min(32, box.width)
  const height = Math.min(12, box.height)
  const insetX = (box.width - width) / 2
  const insetY = (box.height - height) / 2
  const x = Math.max(box.x - insetX, Math.min(box.x + insetX, 50))
  const y = Math.max(box.y - insetY, Math.min(box.y + insetY, box.y < 50 ? 25 : 75))
  const actionGeometry = box.width > 50 || box.height > 35 || Math.hypot(box.x - 50, box.y - 50) < 12
    ? { ...visualGeometry, centerXPercent: x, centerYPercent: y, widthPercent: width, heightPercent: height }
    : visualGeometry
  return { visualGeometry, actionGeometry }
}
