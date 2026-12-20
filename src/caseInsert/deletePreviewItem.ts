import type { EditCaseSpineArtwork, EditCaseTemplateArtwork } from './templateArtworkGroup.ts'
import type { EditCaseTemplateTextContent, EditSpineTextContent } from './templateTextContent.ts'
import { getJewelCaseSpineEditSides, getJewelCaseSpineSideScopedId } from './jewelCaseTransitions.ts'
import { getCaseInsertPrimaryLogoKey } from './brandingLogoSlots.ts'
import { clearCaseInsertImageSlotImage } from './imageSlotTransitions.ts'
import { createPreviewEditableElementId } from '../editor/previewEditableRegistry.ts'
import type { CaseQuickSurface } from '../editor/previewQuickActions.ts'
import type { ProjectCaseInsertTextBlock, ProjectCaseInsertImageSlot, ProjectJewelCaseState } from '../project/projectTypes.ts'

export type CaseDeleteOwners = {
  editTemplateArtwork: EditCaseTemplateArtwork
  editSpineArtwork: EditCaseSpineArtwork
  editTemplateTextContent: EditCaseTemplateTextContent
  editSpineText: EditSpineTextContent
}

function empty<T extends Pick<ProjectCaseInsertTextBlock, 'enabled' | 'source' | 'contentMode' | 'htmlSource' | 'markdownSource'>>(block: T) {
  const next = { ...block, enabled: false, source: 'manual' as const }
  delete next.htmlSource
  delete next.markdownSource
  delete next.contentMode
  return next
}

// Each command uses exactly one existing surface owner. Never update a second
// surface unless it is the paired side of a mirrored spine.
export function caseDeleteCommand(owners: CaseDeleteOwners, state: ProjectJewelCaseState, face: CaseQuickSurface, id: string) {
  const side = face === 'left' || face === 'right'
  const current = side ? state.spine[face] : state.templates[face]
  const matches = (kind: string, item?: string) => id === createPreviewEditableElementId('case', side ? 'spine' : null, face, kind, item)
  const cleared = (block: ProjectCaseInsertTextBlock) => ({ ...empty(block), value: '' })
  const text = current.textBlocks.find(item => matches('text-block', item.id) && item.enabled)
  if (side && (text || matches('title') && state.spine[face].title.enabled)) {
    return () => owners.editSpineText(text ? { scope: 'spineTextBlock', side: face, textBlockId: text.id }
      : { scope: 'spineTitle', side: face }, before => {
      const spine = { ...before.spine }
      for (const key of getJewelCaseSpineEditSides(spine, face)) {
        const source = spine[key]
        spine[key] = text ? { ...source, textBlocks: source.textBlocks.map(block =>
          block.id === getJewelCaseSpineSideScopedId(key, text.id) ? cleared(block) : block) }
          : { ...source, title: cleared(source.title) }
      }
      return { ...before, spine }
    })
  }
  if (!side) {
    const list = state.templates[face].textLists.find(item => matches('text-list', item.id) && item.enabled)
    const target = text ?? list
    if (target) return () => owners.editTemplateTextContent(face, text ? 'textBlocks' : 'textLists', target.id, before => {
      const surface = before.templates[face]
      const next = text ? { ...surface, textBlocks: surface.textBlocks.map(item => item.id === text.id ? cleared(item) : item) }
        : { ...surface, textLists: surface.textLists.map(item => item.id === target.id ? { ...empty(item), items: [] } : item) }
      return { ...before, templates: { ...before.templates, [face]: next } }
    })
  }

  function image(update: (before: ProjectJewelCaseState['templates']['cover'] | ProjectJewelCaseState['spine']['left'],
    scopedId: (id: string) => string) => Partial<Pick<typeof current, 'logoSlots' | 'markSlots' | 'artworkSlots' | 'titleArtwork' | 'background' | 'additionalArtworkEnabled'>>,
    key?: 'logoSlots' | 'markSlots' | 'titleArtwork' | 'background') {
    if (!side) return () => owners.editTemplateArtwork(face, before => {
      const surface = before.templates[face]
      return { ...before, templates: { ...before.templates, [face]: { ...surface, ...update(surface, id => id) } } }
    }, key)
    return () => owners.editSpineArtwork(face, before => {
      const spine = { ...before.spine }
      for (const affected of getJewelCaseSpineEditSides(spine, face)) {
        const surface = spine[affected]
        spine[affected] = { ...surface, ...update(surface, id => getJewelCaseSpineSideScopedId(affected, id)) }
      }
      return { ...before, spine }
    }, key)
  }
  for (const key of ['titleArtwork', 'background'] as const) {
    if (matches(key) && current[key].enabled)
      return image(owner => ({ [key]: clearCaseInsertImageSlotImage(owner[key]) }), key)
  }
  for (const group of ['artworkSlots', 'logoSlots', 'markSlots'] as const) {
    const slot = current[group].find(item => matches(group, item.id) && item.enabled)
    if (!slot) continue
    return image((owner, scope) => {
      const slots = owner[group].flatMap((item): ProjectCaseInsertImageSlot[] => {
        if (item.id !== scope(slot.id)) return [item]
        if (group === 'markSlots' || (group === 'logoSlots' && !getCaseInsertPrimaryLogoKey(item)) ||
            (group === 'artworkSlots' && !item.reservedArtworkViewport)) return []
        return [clearCaseInsertImageSlotImage(item)]
      })
      return { [group]: slots, ...(group === 'artworkSlots' && !slots.some(item => item.enabled) && { additionalArtworkEnabled: false }) }
    }, group === 'artworkSlots' ? undefined : group)
  }
}
