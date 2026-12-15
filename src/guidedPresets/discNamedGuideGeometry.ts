import type { DiscGuidedRectGeometry } from './discGuidedLayouts.ts'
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

function namedGuideGeometry(slot: NamedGuideSlot, layout: DiscUserPresetLayout) {
  const box = layout.guideBounds?.find(item => item.id === slot.id) ?? estimatedBox(slot)
  const visualGeometry = { kind: 'rect' as const, centerXPercent: box.x, centerYPercent: box.y,
    widthPercent: box.width, heightPercent: box.height }
  return visualGeometry
}

function overlaps(a: DiscGuidedRectGeometry, b: DiscGuidedRectGeometry) {
  return Math.abs(a.centerXPercent - b.centerXPercent) < (a.widthPercent + b.widthPercent) / 2 + 1 &&
    Math.abs(a.centerYPercent - b.centerYPercent) < (a.heightPercent + b.heightPercent) / 2 + 1
}

// Preserve the exact visual outline. A large object (often a background or
// rim text) needs a smaller click target inside it, clear of the hub and
// other setup buttons. Resolve smaller slots first without changing tab order.
export function namedGuideRegions(slots: NamedGuideSlot[], layout: DiscUserPresetLayout) {
  const regions = slots.map(slot => {
    const visualGeometry = namedGuideGeometry(slot, layout)
    return { slot, visualGeometry, actionGeometry: visualGeometry }
  })
  const occupied: DiscGuidedRectGeometry[] = []
  const area = (box: DiscGuidedRectGeometry) => box.widthPercent * box.heightPercent
  for (const region of [...regions].sort((a, b) => area(a.visualGeometry) - area(b.visualGeometry))) {
    const box = region.visualGeometry
    const widthPercent = Math.min(26, box.widthPercent)
    const heightPercent = Math.min(8, box.heightPercent)
    const dx = (box.widthPercent - widthPercent) / 2
    const dy = (box.heightPercent - heightPercent) / 2
    if (dx > 0 || dy > 0) {
      const candidates = []
      for (const y of [box.centerYPercent, 25, 36, 64, 75]) {
        for (const x of [box.centerXPercent, 50, 30, 70]) {
          const centerXPercent = Math.max(box.centerXPercent - dx, Math.min(box.centerXPercent + dx, x))
          const centerYPercent = Math.max(box.centerYPercent - dy, Math.min(box.centerYPercent + dy, y))
          const radius = Math.hypot(centerXPercent - 50, centerYPercent - 50)
          if (radius >= 13 && radius < 44) candidates.push({ ...box, centerXPercent, centerYPercent, widthPercent, heightPercent })
        }
      }
      region.actionGeometry = candidates.find(candidate => !occupied.some(other => overlaps(candidate, other)))
        ?? candidates[0] ?? box
    }
    occupied.push(region.actionGeometry)
  }
  return regions
}
