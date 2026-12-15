import { DISC_TEXT_KEYS } from '../../discText/constants'
import { createDiscTextPreviewEditableElementId, createPreviewEditableElementId } from '../../editor/previewEditableRegistry'
import { getProjectTechnicalMarkAssetEntries } from '../../project/projectTechnicalMarks'
import type { ProjectAdditionalArtwork, ProjectLogoAssets, ProjectPlatformMarks, ProjectTechnicalMarks } from '../../project/projectTypes'
import { revealSidebarControl } from '../editor/revealSidebarControl'
import { useOptionalEditorRoleFocus } from '../editor/editorRoleFocusContext'
import { canQuickAddArtwork, discSettingsTarget, noteCommandLabel, type PreviewCommands, type PreviewCommand } from '../../editor/previewQuickActions'

export type DiscMenuOwners = {
  editNote: () => void
  addArtwork: () => string | undefined
  fitBackground?: PreviewCommand
}

type DiscMarks = { technicalMarks: ProjectTechnicalMarks; platformMarks: ProjectPlatformMarks }

// The remaining controls have stable native IDs outside the guided role registry.
// Compare full item identities before resolving the current card index.
function extraDiscControl(id: string, logos: ProjectLogoAssets, marks: DiscMarks) {
  const text = DISC_TEXT_KEYS.find(key => createDiscTextPreviewEditableElementId(key) === id)
  if (text) return 'disc-text-enable-' + text
  if (id === createPreviewEditableElementId('disc', 'rating-badge', 'usk')) return 'branding-usk-rating-value'
  for (const value of marks.platformMarks.values) {
    if (id === createPreviewEditableElementId('disc', 'platform-mark', value)) return 'platform-mark-source-' + value
  }
  for (const value of marks.technicalMarks.values) {
    for (const { assetId } of getProjectTechnicalMarkAssetEntries(marks.technicalMarks, value)) {
      const key = assetId ?? value
      if (id === createPreviewEditableElementId('disc', 'technical-mark', key)) return 'technical-mark-label-' + key
    }
  }
  for (const kind of ['developer', 'publisher'] as const) {
    const items = kind === 'developer' ? logos.additionalDeveloperLogos : logos.additionalPublisherLogos
    const index = items.findIndex(item => id === createPreviewEditableElementId('disc', 'logo', kind, item.id))
    if (index >= 0) return kind + '-additional-logo-' + (index + 1) + '-label'
  }
}

export function useDiscPreviewCommands(
  group: ProjectAdditionalArtwork,
  logos: ProjectLogoAssets,
  marks: DiscMarks,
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
    const control = hit.id && !destination ? extraDiscControl(hit.id, logos, marks) : undefined
    if (control && document.getElementById(control)) commands.push({
      label: 'Settings', settings: true, run: () => revealSidebarControl(control),
    })
    if (destination && focus) commands.push({ label: 'Settings', settings: true, run: () => {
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
