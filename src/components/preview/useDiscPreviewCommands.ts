import type { DiscPreviewProps } from './DiscPreview'
import { useOptionalEditorRoleFocus } from '../editor/editorRoleFocusContext'
import { canQuickAddArtwork, discSettingsTarget, noteCommandLabel, type PreviewCommands, type PreviewCommand } from '../../editor/previewQuickActions'

export function useDiscPreviewCommands(
  { artwork, discText, editorAffordances }: Pick<DiscPreviewProps, 'artwork' | 'discText' | 'editorAffordances'>,
): PreviewCommands | undefined {
  const focus = useOptionalEditorRoleFocus()
  if (!editorAffordances || discText.selectedKey) return
  const { addArtwork, editNote, fitBackground } = editorAffordances
  const group = artwork.additionalArtwork
  return hit => {
    const commands: PreviewCommand[] = []
    const destination = discSettingsTarget(hit.id, group)
    if (destination && focus) commands.push({ label: 'Settings', run: () => {
      focus.requestRoleFocus({ surfaceId: 'disc-label', behavior: 'focus', destination })
    } })
    if (destination?.roleId === 'background-artwork' && fitBackground)
      commands.push(fitBackground)
    commands.push({
      label: noteCommandLabel(discText.settings.customNote, discText.values.customNote),
      run: editNote,
    })
    if (canQuickAddArtwork(group.enabled, group.elements.length)) {
      commands.push({ label: 'Add artwork', run: () => {
        const elementId = addArtwork()
        if (elementId) focus?.requestRoleFocus({
          surfaceId: 'disc-label', behavior: 'focus',
          destination: { roleId: 'additional-artwork', focusTarget: 'disc:additional-artwork:upload', elementId },
        })
      } })
    }
    return commands
  }
}
