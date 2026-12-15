import { getCaseInsertPrimaryLogoKey } from '../../caseInsert/brandingLogoSlots.ts'
import { getJewelCaseSpineSideScopedId } from '../../caseInsert/jewelCaseTransitions.ts'
import { createPreviewEditableElementId } from '../../editor/previewEditableRegistry.ts'
import type { CaseQuickSurface } from '../../editor/previewQuickActions.ts'
import type { ProjectJewelCaseState } from '../../project/projectTypes.ts'
import { caseArtworkUploadId } from './caseArtworkUploadId.ts'
import { caseSettingsId } from './caseSettingsId.ts'

export function isSpineFace(face: CaseQuickSurface) {
  return face === 'left' || face === 'right'
}

// Resolve the complete registry identity against today's owner. Slot IDs can
// contain colons. Indices only describe the currently mounted upload labels.
export function casePreviewSettings(
  state: ProjectJewelCaseState, face: CaseQuickSurface, hitId?: string,
): string | undefined {
  if (!hitId) return
  const { spine, templates } = state
  const side = isSpineFace(face)
  const source = side ? spine[face] : templates[face]
  const card = side && spine.mirrored ? 'left' : face
  const owner = isSpineFace(card) ? spine[card] : templates[card]
  const prefix = isSpineFace(card) ? card + '-spine' : card
  const matches = (role: string, item?: string) =>
    hitId === createPreviewEditableElementId('case', side ? 'spine' : null, face, role, item)
  const cardId = (id: string) => side && spine.mirrored ? getJewelCaseSpineSideScopedId('left', id) : id

  if (matches('titleArtwork') && owner.titleArtwork.enabled) return prefix + '-title-artwork-upload-enabled'
  if (matches('background') && owner.background.enabled) return prefix + '-background-upload-enabled'
  if (matches('title') && 'title' in owner && owner.title.enabled) return caseSettingsId(card, 'title')
  const block = source.textBlocks.find(item => item.enabled && matches('text-block', item.id))
  if (block && owner.textBlocks.some(item => item.enabled && item.id === cardId(block.id)))
    return caseSettingsId(card, 'text-block', cardId(block.id))
  if ('textLists' in source) {
    const list = source.textLists.find(item => item.enabled && matches('text-list', item.id))
    if (list) return caseSettingsId(card, 'text-list', list.id)
  }
  for (const group of ['artworkSlots', 'logoSlots', 'markSlots'] as const) {
    const slot = source[group].find(item => item.enabled && matches(group, item.id))
    if (!slot) continue
    const index = owner[group].findIndex(item => item.enabled && item.id === cardId(slot.id))
    if (index < 0) return
    const target = owner[group][index]
    if (group === 'artworkSlots') return owner.additionalArtworkEnabled
      ? caseArtworkUploadId(card, target.id, index) + '-label' : undefined
    const logo = group === 'logoSlots' && getCaseInsertPrimaryLogoKey(target)
    if (logo) return prefix + '-' + logo + '-logo-upload-enabled'
    return caseSettingsId(card, group, target.id)
  }
}
