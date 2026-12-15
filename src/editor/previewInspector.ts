import type { CaseInsertPreviewTextTarget } from '../caseInsert/previewTextSelection'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces'
import type { ProjectAdditionalArtwork, ProjectJewelCaseState, ProjectTitleArtwork } from '../project/projectTypes'
import { createDiscTextPreviewEditableElementId, createPreviewEditableElementId } from './previewEditableRegistry.ts'

export type InspectorResolver = (id: string) => string | null

// Resolve the complete registry ID against live items, including repeated
// artwork with identical labels or IDs containing separators.
export function discInspector(
  logo: ProjectTitleArtwork,
  group: ProjectAdditionalArtwork,
  badge: boolean,
): InspectorResolver {
  return id => {
    if (badge && id === createDiscTextPreviewEditableElementId('discNumber')) return 'Disc › Disc number badge'
    if (id === createPreviewEditableElementId('disc', 'title-artwork') && logo.imageDataUrl && logo.layout.enabled)
      return 'Disc › Game logo'
    if (!group.enabled) return null
    const index = group.elements.findIndex(item =>
      id === createPreviewEditableElementId('disc', 'additional-artwork', item.id))
    const item = group.elements[index]
    return item?.imageDataUrl && item.layout.enabled ? itemLabel('Disc', 'Artwork', index, item.label) : null
  }
}

function itemLabel(surface: string, role: string, index: number, label: string) {
  const name = role + ' ' + (index + 1)
  const suffix = label.trim() && label.trim() !== name ? ' · ' + label.trim() : ''
  return surface + ' › ' + name + suffix
}

const sheet = { cover: 'Front', tray: 'Back' }

export function caseInspector(pane: CaseInsertTemplatePaneId, state: ProjectJewelCaseState): InspectorResolver {
  return id => {
    const surface = state.templates[pane]
    if (id === createPreviewEditableElementId('case', pane, 'titleArtwork') &&
        surface.titleArtwork.imageDataUrl && surface.titleArtwork.enabled)
      return sheet[pane] + ' › Game logo'
    if (!surface.additionalArtworkEnabled) return null
    const index = surface.artworkSlots.findIndex(slot =>
      id === createPreviewEditableElementId('case', pane, 'artworkSlots', slot.id))
    const item = surface.artworkSlots[index]
    if (!item?.imageDataUrl || !item.enabled) return null
    return itemLabel(sheet[pane], pane === 'tray' ? 'Screenshot' : 'Artwork', index, item.label)
  }
}

export function caseTextBreadcrumb(state: ProjectJewelCaseState, target: CaseInsertPreviewTextTarget) {
  if (target.scope === 'templateTextBlock' || target.scope === 'templateTextList') {
    const surface = state.templates[target.paneId]
    const item = target.scope === 'templateTextBlock'
      ? surface.textBlocks.find(block => block.id === target.textBlockId)
      : surface.textLists.find(list => list.id === target.textListId)
    return item && sheet[target.paneId] + ' › ' + item.label
  }
  const spine = state.spine[target.side]
  const item = target.scope === 'spineTitle' ? spine.title : spine.textBlocks.find(block => block.id === target.textBlockId)
  return item && (target.side === 'left' ? 'Left spine' : 'Right spine') + ' › ' + item.label
}
