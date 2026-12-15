import type { CaseInsertPreviewTextTarget } from '../caseInsert/previewTextSelection'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces'
import type { ArtworkPanelProps } from '../components/sidebar/artwork/types'
import type { CaseInsertTemplateEditorActions } from '../hooks/useCaseInsertTemplateEditor'
import type { ProjectJewelCaseState } from '../project/projectTypes'
import { createDiscTextPreviewEditableElementId, createPreviewEditableElementId } from './previewEditableRegistry.ts'

export type InspectorTarget = {
  breadcrumb: string
  visible: boolean
  setVisible(visible: boolean): void
  reset?(): void
}

export type InspectorResolver = (id: string) => InspectorTarget | null

export type DiscInspectorOwner = Pick<ArtworkPanelProps,
  'projectTitleArtwork' | 'projectAdditionalArtwork' |
  'handleTitleArtworkLayoutChange' | 'handleResetTitleArtworkLayout' |
  'handleAdditionalArtworkLayoutChange' | 'handleResetAdditionalArtworkElementLayout'>

export type CaseInspectorOwner = Pick<CaseInsertTemplateEditorActions,
  'handleImageSlotEnabledChange' | 'handleResetImageSlotLayout' |
  'handleGroupedImageSlotEnabledChange' | 'handleResetGroupedImageSlotLayout'>

// Match the entire registry ID against live owners. A label, list position or
// a fragment of a user-defined slot ID must never determine which item changes.
export function discInspector(
  owner: DiscInspectorOwner,
  badge: Pick<InspectorTarget, 'visible' | 'setVisible'> | null,
): InspectorResolver {
  return id => {
    if (badge && id === createDiscTextPreviewEditableElementId('discNumber')) {
      return { breadcrumb: 'Disc › Disc number badge', ...badge }
    }
    const logo = owner.projectTitleArtwork
    if (id === createPreviewEditableElementId('disc', 'title-artwork') && logo.imageDataUrl) {
      return {
        breadcrumb: 'Disc › Game logo',
        visible: logo.layout.enabled,
        setVisible: value => owner.handleTitleArtworkLayoutChange('enabled', value),
        reset: owner.handleResetTitleArtworkLayout,
      }
    }
    const group = owner.projectAdditionalArtwork
    if (!group.enabled) return null
    const index = group.elements.findIndex(item =>
      id === createPreviewEditableElementId('disc', 'additional-artwork', item.id))
    const item = group.elements[index]
    if (!item?.imageDataUrl) return null
    return {
      breadcrumb: itemLabel('Disc', 'Artwork', index, item.label),
      visible: item.layout.enabled,
      setVisible: value => owner.handleAdditionalArtworkLayoutChange(item.id, 'enabled', value),
      reset: () => owner.handleResetAdditionalArtworkElementLayout(item.id),
    }
  }
}

function itemLabel(surface: string, role: string, index: number, label: string) {
  const name = role + ' ' + (index + 1)
  const suffix = label.trim() && label.trim() !== name ? ' · ' + label.trim() : ''
  return surface + ' › ' + name + suffix
}

const sheet = { cover: 'Front', tray: 'Back' }

export function caseInspector(
  pane: CaseInsertTemplatePaneId, state: ProjectJewelCaseState, owner: CaseInspectorOwner,
): InspectorResolver {
  return id => {
    const surface = state.templates[pane]
    if (id === createPreviewEditableElementId('case', pane, 'titleArtwork') && surface.titleArtwork.imageDataUrl) {
      return {
        breadcrumb: sheet[pane] + ' › Game logo',
        visible: surface.titleArtwork.enabled,
        setVisible: value => owner.handleImageSlotEnabledChange(pane, 'titleArtwork', value),
        reset: () => owner.handleResetImageSlotLayout(pane, 'titleArtwork'),
      }
    }
    if (!surface.additionalArtworkEnabled) return null
    const index = surface.artworkSlots.findIndex(slot =>
      id === createPreviewEditableElementId('case', pane, 'artworkSlots', slot.id))
    const item = surface.artworkSlots[index]
    if (!item?.imageDataUrl) return null
    return {
      breadcrumb: itemLabel(sheet[pane], pane === 'tray' ? 'Screenshot' : 'Artwork', index, item.label),
      visible: item.enabled,
      setVisible: value => owner.handleGroupedImageSlotEnabledChange(pane, 'artworkSlots', item.id, value),
      reset: () => owner.handleResetGroupedImageSlotLayout(pane, 'artworkSlots', item.id),
    }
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
