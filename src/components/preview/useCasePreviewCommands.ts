import { useLayoutEffect, useRef } from 'react'
import { getCaseInsertDiscTextBlockId } from '../../caseInsert/textContent'
import { getJewelCaseSpineEditSides, getJewelCaseSpineSideScopedId } from '../../caseInsert/jewelCaseTransitions'
import type { CaseInsertPreviewTextTarget } from '../../caseInsert/previewTextSelection'
import type { CaseInsertPreviewLayout } from '../../layout/caseInsertPreviewLayout'
import type { CaseInsertNavigationSurfaceId } from '../../editor/editorNavigationShell'
import { createPreviewEditableElementId } from '../../editor/previewEditableRegistry'
import { canQuickAddArtwork, caseQuickSurfaces, noteCommandLabel,
  type CaseQuickSurface, type PreviewCommand, type PreviewCommands } from '../../editor/previewQuickActions'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import type { JewelCaseSpineEditorActions } from '../../hooks/useJewelCaseSpineEditor'
import type { ProjectJewelCaseState } from '../../project/projectTypes'
import type { CaseInsertTemplatePaneId } from '../../caseInsert/templateSurfaces'
import { caseArtworkUploadId } from '../caseInsert/caseArtworkUploadId'

export type CaseMenuOwners = {
  session: string | undefined
  surface: CaseInsertNavigationSurfaceId
  navigate: (surface: CaseInsertNavigationSurfaceId) => void
  addSlot: CaseInsertTemplateEditorActions['handleAddGroupedImageSlot']
  addSpineSlot: JewelCaseSpineEditorActions['handleAddSpineGroupedImageSlot']
}

function isSide(value: CaseQuickSurface) {
  return value === 'left' || value === 'right'
}

function focusCard(surface: CaseQuickSurface, id: string, index: number) {
  const input = document.getElementById(caseArtworkUploadId(surface, id, index) + '-label')
  if (!input) return
  for (let node = input.parentElement; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement) node.open = true
  }
  input.focus({ preventScroll: true })
  input.scrollIntoView({ block: 'center' })
}

export function useCasePreviewCommands(
  caseInsert: ProjectJewelCaseState,
  activeTemplatePane: CaseInsertTemplatePaneId,
  layout: CaseInsertPreviewLayout,
  onSelectedTextTargetChange: (target: CaseInsertPreviewTextTarget) => void,
  enableText: (target: CaseInsertPreviewTextTarget, enabled: boolean) => void,
  menuOwners?: CaseMenuOwners,
): PreviewCommands | undefined {
  const { spine, templates } = caseInsert
  const pending = useRef<{ surface: CaseQuickSurface; index: number; session?: string; id?: string } | null>(null)

  // Reveal the existing card after its owner has mounted it in the proper tab.
  // Mirrored spines share one sidebar card on the left.
  useLayoutEffect(() => {
    const request = pending.current
    pending.current = null
    if (!request || request.session !== menuOwners?.session) return
    const { surface, index } = request
    const slots = isSide(surface) ? spine[surface].artworkSlots : templates[surface].artworkSlots
    const slot = slots[index]
    if (slot && (!request.id || slot.id === request.id)) focusCard(surface, slot.id, index)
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
      function showCard(index: number, id?: string) {
        if (id && surface === tab) return focusCard(card, id, index)
        pending.current = { surface: card, index, session, id }
        if (surface !== tab) navigate(tab)
      }
      const clicked = owner.artworkSlots.find(slot => slot.enabled && hit.id === (side
        ? createPreviewEditableElementId('case', 'spine', face, 'artworkSlots', slot.id)
        : createPreviewEditableElementId('case', face, 'artworkSlots', slot.id)))
      if (clicked && artwork.additionalArtworkEnabled) {
        const id = isSide(card) ? getJewelCaseSpineSideScopedId(card, clicked.id) : clicked.id
        const index = artwork.artworkSlots.findIndex(slot => slot.enabled && slot.id === id)
        if (index >= 0) commands.push({ label: 'Settings', run: () => showCard(index, id) })
      }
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
          showCard(artwork.artworkSlots.length)
          if (side) addSpineSlot(face, 'artworkSlots')
          else addSlot(face, 'artworkSlots')
        } })
      }
      return commands
    })
  }
}
