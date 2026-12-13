import { getRenderableLogoSlot } from '../caseInsert/brandingLogoSlots.ts'
import { getCenteredRectLayoutSliderRanges, type CaseInsertLayoutSliderRanges } from '../layout/caseInsertElementSafeZone.ts'
import type { CaseInsertPreviewLayout } from '../layout/caseInsertPreviewLayout.ts'
import type { JewelCasePixelRect, JewelCaseSpineSideId } from '../layout/jewelCaseLayout.ts'
import {
  getJewelCaseSpineImageSlotPreviewLayout,
  getJewelCaseSpineSafeBounds,
  type JewelCaseSpineOverlayRole,
} from '../layout/jewelCaseSpineLayout.ts'
import type { ProjectCaseInsertImageSlot } from '../project/projectTypes.ts'

export function toDragPointRange(ranges: CaseInsertLayoutSliderRanges) {
  return { minX: ranges.x.min, maxX: ranges.x.max, minY: ranges.y.min, maxY: ranges.y.max }
}

export function getCaseInsertBoxDragPlacement(
  region: JewelCasePixelRect,
  bounds: JewelCasePixelRect,
  center: { x: number; y: number },
) {
  if (region.width <= 0 || region.height <= 0) return null

  return {
    region,
    pointRange: toDragPointRange(getCenteredRectLayoutSliderRanges(region, bounds)),
    start: {
      x: 100 * (center.x - region.x) / region.width,
      y: 100 * (center.y - region.y) / region.height,
    },
  }
}

export function getLegacySpineImageDragPlacement(
  side: JewelCaseSpineSideId,
  slot: ProjectCaseInsertImageSlot,
  layout: CaseInsertPreviewLayout,
  role: JewelCaseSpineOverlayRole,
) {
  const region = getJewelCaseSpineSafeBounds(side, layout)
  const renderSlot = role === 'logo' ? getRenderableLogoSlot(slot) : slot
  const box = getJewelCaseSpineImageSlotPreviewLayout(side, renderSlot, layout, role)
  return region && box ? getCaseInsertBoxDragPlacement(region, box.boundingRect, box.center) : null
}
