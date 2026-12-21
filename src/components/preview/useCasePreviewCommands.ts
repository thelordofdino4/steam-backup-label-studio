import { caseDeleteCommand, type CaseDeleteOwners } from '../../caseInsert/deletePreviewItem'
import { useLayoutEffect, useRef } from 'react'
import { getCaseInsertDiscTextBlockId } from '../../caseInsert/textContent'
import { getJewelCaseSpineEditSides } from '../../caseInsert/jewelCaseTransitions'
import type { CaseInsertPreviewTextTarget } from '../../caseInsert/previewTextSelection'
import type { CaseInsertPreviewLayout } from '../../layout/caseInsertPreviewLayout'
import type { CaseInsertNavigationSurfaceId } from '../../editor/editorNavigationShell'
import { casePreviewSettings, isSpineFace as isSide } from '../caseInsert/casePreviewSettings'
import { revealSidebarControl } from '../editor/revealSidebarControl'
import { canQuickAddArtwork, caseQuickSurfaces, noteCommandLabel,
  type CaseQuickSurface, type PreviewCommand, type PreviewCommands } from '../../editor/previewQuickActions'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import type { JewelCaseSpineEditorActions } from '../../hooks/useJewelCaseSpineEditor'
import type { ProjectJewelCaseState } from '../../project/projectTypes'
import type { CaseInsertTemplatePaneId } from '../../caseInsert/templateSurfaces'
import { caseArtworkUploadId } from '../caseInsert/caseArtworkUploadId'

export type CaseMenuOwners = {
  guided?: boolean
  deleteOwners?: CaseDeleteOwners
  session: string | undefined
  surface: CaseInsertNavigationSurfaceId
  navigate: (surface: CaseInsertNavigationSurfaceId) => void
  addSlot: CaseInsertTemplateEditorActions['handleAddGroupedImageSlot']
  addSpineSlot: JewelCaseSpineEditorActions['handleAddSpineGroupedImageSlot']
}

type PendingFocus = { session?: string; tab: CaseInsertNavigationSurfaceId; surface: CaseQuickSurface } & (
  | { action: 'settings'; hitId: string; control: string }
  | { action: 'add'; index: number }
)

export function useCasePreviewCommands(
  caseInsert: ProjectJewelCaseState,
  activeTemplatePane: CaseInsertTemplatePaneId,
  layout: CaseInsertPreviewLayout,
  onSelectedTextTargetChange: (target: CaseInsertPreviewTextTarget) => void,
  enableText: (target: CaseInsertPreviewTextTarget, enabled: boolean) => void,
  menuOwners?: CaseMenuOwners,
): PreviewCommands | undefined {
  const { spine, templates } = caseInsert
  const pending = useRef<PendingFocus | null>(null)

  // A Tray and its spines share a sheet. Resolve again after the tab mounts
  // so a replaced item or project cannot redirect focus to a different card.
  useLayoutEffect(() => {
    const request = pending.current
    pending.current = null
    if (!request || request.session !== menuOwners?.session || request.tab !== menuOwners?.surface) return
    const { surface } = request
    if (request.action === 'settings') {
      if (request.control === casePreviewSettings(caseInsert, surface, request.hitId))
        revealSidebarControl(request.control)
      return
    }
    const slots = isSide(surface) ? spine[surface].artworkSlots : templates[surface].artworkSlots
    const slot = slots[request.index]
    if (slot) revealSidebarControl(caseArtworkUploadId(surface, slot.id, request.index) + '-label')
  })

  if (!menuOwners) return
  const { surface, navigate, addSlot, addSpineSlot, session } = menuOwners
  return hit => {
    const surfaces = caseQuickSurfaces(hit, activeTemplatePane, layout, surface === 'spine', spine.mirrored)
    return surfaces.flatMap(face => {
      const side = isSide(face)
      const owner = side ? spine[face] : templates[face]
      const name = side ? spine.mirrored ? 'both spines' : face + ' spine' : ''
      const label = (action: string) => name ? action + ' (' + name + ')' : action
      const commands: PreviewCommand[] = []
      const textBlockId = getCaseInsertDiscTextBlockId(side ? face + '-spine' : face, 'customNote')
      const note = owner.textBlocks.find(block => block.id === textBlockId)
      const card = side && spine.mirrored ? 'left' : face
      const artwork = isSide(card) ? spine[card] : templates[card]
      const tab = side ? 'spine' : face === 'cover' ? 'front' : 'back'
      const hitId = hit.id
      const control = casePreviewSettings(caseInsert, face, hitId)
      const remove = hitId && menuOwners.deleteOwners && caseDeleteCommand(menuOwners.deleteOwners, caseInsert, face, hitId)
      if (menuOwners.guided) return remove ? [{ label: 'Delete', run: remove }] : []
      if (hitId && control) commands.push({ label: 'Settings', settings: true, run: () => {
        if (surface === tab) return revealSidebarControl(control)
        pending.current = { action: 'settings', surface: face, tab, session, hitId, control }
        navigate(tab)
      } })
      if (note) commands.push({ label: label(noteCommandLabel(note.enabled, note.value)), run: () => {
        const target: CaseInsertPreviewTextTarget = side
          ? { scope: 'spineTextBlock', side: face, textBlockId }
          : { scope: 'templateTextBlock', paneId: face, textBlockId }
        if (!note.enabled) enableText(target, true)
        onSelectedTextTargetChange(target)
      } })
      const affected = side ? getJewelCaseSpineEditSides(spine, face).map(key => spine[key]) : [owner]
      if (affected.every(group => canQuickAddArtwork(group.additionalArtworkEnabled, group.artworkSlots.length))) {
        commands.push({ label: label(face === 'tray' ? 'Add screenshot' : 'Add artwork'), run: () => {
          pending.current = { action: 'add', index: artwork.artworkSlots.length, surface: card, session, tab }
          if (surface !== tab) navigate(tab)
          if (side) addSpineSlot(face, 'artworkSlots')
          else addSlot(face, 'artworkSlots')
        } })
      }
      if (remove) commands.push({ label: 'Delete', run: remove })
      return commands
    })
  }
}
