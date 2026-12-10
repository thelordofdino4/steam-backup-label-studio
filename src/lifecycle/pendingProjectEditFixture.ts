import { addAdditionalLogoAsset, normalizeProjectLogoAssets, updateAdditionalLogoAssetLabel } from '../project/projectLogoAssets.ts'
import { normalizeProjectMetadata } from '../project/projectMetadata.ts'
import type { SavedProject } from '../project/projectTypes.ts'

/** Simulate an editor projection already in flight when a modal or write starts. */
export function withPendingEditorChange(project: SavedProject, value: string): SavedProject {
  if (project.projectType === 'caseInsert') {
    return {
      ...project,
      title: value,
      game: { ...project.game, manualTitle: value },
      metadata: { ...normalizeProjectMetadata(project.metadata, project.title), title: value },
    }
  }
  const logos = normalizeProjectLogoAssets(project.logoAssets)
  const withSlot = logos.additionalDeveloperLogos.length ? logos : addAdditionalLogoAsset(logos, 'developer')
  const id = withSlot.additionalDeveloperLogos.at(-1)!.id
  return { ...project, logoAssets: updateAdditionalLogoAssetLabel(withSlot, 'developer', id, value) }
}

export function pendingEditorValue(project: Readonly<{
  projectType?: 'disc' | 'caseInsert'
  title: string
  logoAssets?: { additionalDeveloperLogos?: readonly { label?: string }[] }
}>) {
  return project.projectType === 'caseInsert' ? project.title : project.logoAssets?.additionalDeveloperLogos?.at(-1)?.label
}
