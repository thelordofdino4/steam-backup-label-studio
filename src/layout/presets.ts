import type { DiscTextAlignment, DiscTextArcSide, DiscTextKey, DiscTextLayout, DiscTextLayoutNumericField, DiscTextMode } from '../discText/types'
import { getDefaultDiscTextPointSize } from '../discText/pointSize.ts'

export type RatingBadgeLayoutPreset = {
  id: string
  label: string
  x: number
  y: number
  scale: number
}

export const RATING_BADGE_LAYOUT_PRESETS = [
  { id: 'middle-right', label: 'Middle right', x: 78, y: 50, scale: 1 },
  { id: 'middle-left', label: 'Middle left', x: 22, y: 50, scale: 1 },
  { id: 'lower-right', label: 'Lower right', x: 78, y: 76, scale: 1 },
  { id: 'lower-left', label: 'Lower left', x: 22, y: 76, scale: 1 },
  { id: 'top-right', label: 'Top right', x: 78, y: 24, scale: 1 },
  { id: 'top-left', label: 'Top left', x: 22, y: 24, scale: 1 },
] satisfies readonly RatingBadgeLayoutPreset[]

export type DiscTextLayoutPreset = {
  id: string
  label: string
  targetKeys: readonly DiscTextKey[]
  layout: Partial<Pick<DiscTextLayout, 'x' | 'y' | 'width' | 'scale' | 'fontSizePt' | 'arcDegrees'>> & {
    align?: DiscTextAlignment
    mode?: DiscTextMode
    arcSide?: DiscTextArcSide
  }
}

export const DISC_TEXT_LAYOUT_PRESETS: readonly DiscTextLayoutPreset[] = [
  {
    id: 'title-top',
    label: 'Title top',
    targetKeys: ['title'],
    layout: { x: 0, y: 19.5, width: 62, scale: 1.05, fontSizePt: getDefaultDiscTextPointSize('title', 1.05), align: 'center', mode: 'straight' },
  },
  {
    id: 'title-bottom',
    label: 'Title bottom',
    targetKeys: ['title'],
    layout: { x: 0, y: 81.5, width: 62, scale: 1.05, fontSizePt: getDefaultDiscTextPointSize('title', 1.05), align: 'center', mode: 'straight' },
  },
  {
    id: 'subtitle-under-title',
    label: 'Subtitle under title',
    targetKeys: ['subtitle'],
    layout: { x: 0, y: 24, width: 56, scale: 0.92, fontSizePt: getDefaultDiscTextPointSize('subtitle', 0.92), align: 'center', mode: 'straight' },
  },
  {
    id: 'subtitle-above-bottom-title',
    label: 'Subtitle above bottom title',
    targetKeys: ['subtitle'],
    layout: { x: 0, y: 76.5, width: 56, scale: 0.92, fontSizePt: getDefaultDiscTextPointSize('subtitle', 0.92), align: 'center', mode: 'straight' },
  },
  {
    id: 'left-block',
    label: 'Left block',
    targetKeys: ['customNote', 'installNotes', 'developer', 'publisher', 'discNumber', 'backupDate', 'appId'],
    layout: { x: -20, y: 52, width: 36, scale: 0.88, fontSizePt: getDefaultDiscTextPointSize('customNote', 0.88), align: 'left', mode: 'straight' },
  },
  {
    id: 'right-block',
    label: 'Right block',
    targetKeys: ['customNote', 'installNotes', 'developer', 'publisher', 'discNumber', 'backupDate', 'appId'],
    layout: { x: 20, y: 52, width: 36, scale: 0.88, fontSizePt: getDefaultDiscTextPointSize('customNote', 0.88), align: 'right', mode: 'straight' },
  },
  {
    id: 'small-lower-app-id',
    label: 'Small lower App ID',
    targetKeys: ['appId'],
    layout: { x: 0, y: 72, width: 44, scale: 0.82, fontSizePt: getDefaultDiscTextPointSize('appId', 0.82), align: 'center', mode: 'straight' },
  },
  {
    id: 'lower-notes-line',
    label: 'Lower notes line',
    targetKeys: ['installNotes', 'customNote'],
    layout: { x: 0, y: 76, width: 58, scale: 0.86, fontSizePt: getDefaultDiscTextPointSize('installNotes', 0.86), align: 'center', mode: 'straight' },
  },
  {
    id: 'lower-legal-line',
    label: 'Lower legal line',
    targetKeys: ['copyright'],
    layout: { x: 0, y: 86, width: 74, scale: 0.84, fontSizePt: getDefaultDiscTextPointSize('copyright', 0.84), align: 'center', mode: 'straight' },
  },
  {
    id: 'top-arc',
    label: 'Top arc',
    targetKeys: ['copyright'],
    layout: { x: 0, y: 8, scale: 1, fontSizePt: getDefaultDiscTextPointSize('copyright', 1, undefined, 'curved'), align: 'center', mode: 'curved', arcDegrees: 210, arcSide: 'top' },
  },
  {
    id: 'bottom-arc',
    label: 'Bottom arc',
    targetKeys: ['copyright'],
    layout: { x: 0, y: 8, scale: 1, fontSizePt: getDefaultDiscTextPointSize('copyright', 1, undefined, 'curved'), align: 'center', mode: 'curved', arcDegrees: 210, arcSide: 'bottom' },
  },
]

export function getDiscTextLayoutPresetsForKey(key: DiscTextKey) {
  return DISC_TEXT_LAYOUT_PRESETS.filter((preset) => preset.targetKeys.includes(key))
}

export function applyDiscTextLayoutPreset({
  key,
  layoutPreset,
  onDiscTextAlignmentChange,
  onDiscTextArcSideChange,
  onDiscTextLayoutChange,
}: {
  key: DiscTextKey
  layoutPreset: DiscTextLayoutPreset
  onDiscTextAlignmentChange: (
    key: DiscTextKey,
    alignment: DiscTextAlignment,
  ) => void
  onDiscTextArcSideChange?: (
    key: DiscTextKey,
    arcSide: DiscTextArcSide,
  ) => void
  onDiscTextLayoutChange: (
    key: DiscTextKey,
    field: DiscTextLayoutNumericField,
    value: number,
  ) => void
}) {
  if (typeof layoutPreset.layout.x === 'number') {
    onDiscTextLayoutChange(key, 'x', layoutPreset.layout.x)
  }
  if (typeof layoutPreset.layout.y === 'number') {
    onDiscTextLayoutChange(key, 'y', layoutPreset.layout.y)
  }
  if (typeof layoutPreset.layout.width === 'number') {
    onDiscTextLayoutChange(key, 'width', layoutPreset.layout.width)
  }
  if (typeof layoutPreset.layout.arcDegrees === 'number') {
    onDiscTextLayoutChange(key, 'arcDegrees', layoutPreset.layout.arcDegrees)
  }
  if (layoutPreset.layout.align) {
    onDiscTextAlignmentChange(key, layoutPreset.layout.align)
  }
  if (layoutPreset.layout.arcSide && onDiscTextArcSideChange) {
    onDiscTextArcSideChange(key, layoutPreset.layout.arcSide)
  }
}
