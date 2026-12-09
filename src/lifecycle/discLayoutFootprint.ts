import type { RatingBadgeLayout } from '../project/projectTypes.ts'
import { readClosedDataFootprint } from './closedDocumentFootprint.ts'

const discLayoutFields = new Set(['x', 'y', 'width', 'scale', 'fontSizePt', 'align', 'mode',
  'arcDegrees', 'arcSide', 'avoidVisualElements'])

export function validDiscLayoutFields(record: Record<string, unknown>, kind: 'text' | 'badge'): boolean {
  return Object.entries(record).every(([key, value]) => {
    if (key === 'enabled' || key === 'avoidVisualElements') return typeof value === 'boolean'
    if (key === 'mode') return value === 'straight' || value === 'curved'
    if (key === 'align') return value === 'left' || value === 'center' || value === 'right'
    if (key === 'arcSide') return value === 'top' || value === 'bottom'
    return typeof value === 'number' && Number.isFinite(value) &&
      (kind === 'badge' ? key !== 'scale' || value > 0 :
        !['scale', 'width', 'fontSizePt'].includes(key) || value > 0)
  })
}

export function readDiscTextLayoutPatch(candidate: unknown) {
  const fields = readClosedDataFootprint(candidate, discLayoutFields)
  return fields && validDiscLayoutFields(fields, 'text') ? fields : null
}

export type DiscPresetRatingLayoutPatch = Omit<RatingBadgeLayout, 'enabled'> & Partial<Pick<RatingBadgeLayout, 'enabled'>>
const discPointLayoutFootprint = new Set(['enabled', 'scale', 'x', 'y'])

export function readDiscPointLayout(input: unknown): DiscPresetRatingLayoutPatch | null {
  const layout = readClosedDataFootprint(input, discPointLayoutFootprint)
  if (!layout || (Object.hasOwn(layout, 'enabled') && typeof layout.enabled !== 'boolean') ||
      typeof layout.scale !== 'number' || !Number.isFinite(layout.scale) || layout.scale <= 0 ||
      typeof layout.x !== 'number' || !Number.isFinite(layout.x) ||
      typeof layout.y !== 'number' || !Number.isFinite(layout.y)) return null
  return {
    scale: layout.scale, x: layout.x, y: layout.y,
    ...(typeof layout.enabled === 'boolean' ? { enabled: layout.enabled } : {}),
  }
}
