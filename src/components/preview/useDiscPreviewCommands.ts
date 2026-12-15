import type { ProjectAdditionalArtwork } from '../../project/projectTypes'
import { useOptionalEditorRoleFocus } from '../editor/editorRoleFocusContext'
import { canQuickAddArtwork, discSettingsTarget, noteCommandLabel, type PreviewCommands, type PreviewCommand } from '../../editor/previewQuickActions'

export type DiscMenuOwners = {
  editNote: () => void
  addArtwork: () => string | undefined
  fitBackground?: PreviewCommand
}

export function useDiscPreviewCommands(
  group: ProjectAdditionalArtwork,
  noteEnabled: boolean,
  noteValue: string,
  owners?: DiscMenuOwners,
): PreviewCommands | undefined {
  const focus = useOptionalEditorRoleFocus()
  if (!owners) return
  const { addArtwork, editNote, fitBackground } = owners
  return hit => {
    const commands: PreviewCommand[] = []
    const destination = discSettingsTarget(hit.id, group)
    if (destination && focus) commands.push({ label: 'Settings', run: () => {
      focus.requestRoleFocus({ surfaceId: 'disc-label', behavior: 'focus', destination })
    } })
    if (destination?.roleId === 'background-artwork' && fitBackground)
      commands.push(fitBackground)
    commands.push({
      label: noteCommandLabel(noteEnabled, noteValue),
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
