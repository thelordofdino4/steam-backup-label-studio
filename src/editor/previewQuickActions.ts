import type { CaseInsertPreviewLayout } from '../layout/caseInsertPreviewLayout.ts'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces.ts'
import type { JewelCaseSpineSide } from '../caseInsert/types.ts'
import type { DiscControlFocusDestination } from './editorRoleFocus.ts'
import type { ProjectAdditionalArtwork } from '../project/projectTypes.ts'
import { createDiscTextPreviewEditableElementId, createPreviewEditableElementId } from './previewEditableRegistry.ts'

export type PreviewHit = {
  id?: string
  x: number
  y: number
  keyboard: boolean
}

export type PreviewCommand = { settings?: true; label: string; run: () => void }
export type PreviewCommands = (hit: PreviewHit) => PreviewCommand[]

export function noteCommandLabel(enabled: boolean, value: string) {
  if (enabled) return 'Edit custom note'
  return value.trim() ? 'Show custom note' : 'Add text'
}

// Adding an item also enables its group. Never expose a hidden collection
// (or the other face of a mirrored spine) as a side effect of adding one.
export function canQuickAddArtwork(enabled: boolean, count: number) {
  return enabled || count === 0
}

export function discSettingsTarget(
  id: string | undefined,
  artwork: ProjectAdditionalArtwork,
): DiscControlFocusDestination | undefined {
  if (!id) return
  if (id === createPreviewEditableElementId('disc', 'title-artwork'))
    return { roleId: 'game-title', focusTarget: 'disc:game-title:artwork-enable' }
  if (id === createPreviewEditableElementId('disc', 'background'))
    return { roleId: 'background-artwork', focusTarget: 'disc:background-image:enable' }
  if (id === createDiscTextPreviewEditableElementId('title'))
    return { roleId: 'game-title', focusTarget: 'disc:game-title:text-fallback' }
  if (id === createPreviewEditableElementId('disc', 'media-mark'))
    return { roleId: 'game-info-logos', focusTarget: 'disc:media-format-mark:enable' }
  if (id === createPreviewEditableElementId('disc', 'rating-badge', 'primary'))
    return { roleId: 'game-info-logos', focusTarget: 'disc:rating:enable' }
  if (id === createPreviewEditableElementId('disc', 'logo', 'developer'))
    return { roleId: 'company-logos', focusTarget: 'disc:company-logo:developer-enable' }
  if (id === createPreviewEditableElementId('disc', 'logo', 'publisher'))
    return { roleId: 'company-logos', focusTarget: 'disc:company-logo:publisher-enable' }
  if (id === createDiscTextPreviewEditableElementId('customNote'))
    return { roleId: 'additional-text', focusTarget: 'disc:additional-text:custom-note' }
  if (id === createDiscTextPreviewEditableElementId('copyright'))
    return { roleId: 'legal-info', focusTarget: 'disc:legal-text:copyright' }
  const item = artwork.enabled && artwork.elements.find(element =>
    element.layout.enabled && id === createPreviewEditableElementId('disc', 'additional-artwork', element.id))
  if (item) return { roleId: 'additional-artwork', focusTarget: 'disc:additional-artwork:item-enable', elementId: item.id }
}

export type CaseQuickSurface = CaseInsertTemplatePaneId | JewelCaseSpineSide

// Hit coordinates are fractions of the transformed sheet, not viewport pixels.
// A visible item owns the hit even when its painted bounds cross a fold.
export function caseQuickSurfaces(
  hit: PreviewHit,
  pane: CaseInsertTemplatePaneId,
  layout: Pick<CaseInsertPreviewLayout, 'width' | 'height' | 'regions'>,
  spineTab: boolean,
  mirrored: boolean,
): CaseQuickSurface[] {
  if (pane === 'cover') return ['cover']
  if (hit.id?.startsWith('case:tray:')) return ['tray']
  const sides = (['left', 'right'] as const).filter(side =>
    layout.regions.some(region => region.regionId === side + 'Spine'))
  const targetSide = sides.find(side => hit.id?.startsWith('case:spine:' + side + ':'))
  if (targetSide) return [targetSide]
  for (const side of sides) {
    const bounds = layout.regions.find(region => region.regionId === side + 'Spine')?.bounds
    if (!hit.keyboard && bounds) {
      const x = hit.x * layout.width - bounds.x
      const y = hit.y * layout.height - bounds.y
      if (x >= 0 && x < bounds.width && y >= 0 && y < bounds.height) return [side]
    }
  }
  if (hit.keyboard && spineTab && sides.length) return mirrored ? sides.slice(0, 1) : sides
  return ['tray']
}
