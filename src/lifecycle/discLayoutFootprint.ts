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
