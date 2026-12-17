import { createContext } from 'react'
import { shouldRenderTitleArtwork } from '../../project/projectTitleArtwork.ts'
import type { ProjectJewelCaseState, ProjectTitleArtwork } from '../../project/projectTypes.ts'
import type { CaseInsertPreviewTextTarget } from '../../caseInsert/previewTextSelection.ts'

export type ArtworkColorSource = { label: string; url: string }
type Sources = { scope: string; images: ArtworkColorSource[] }
export const ArtworkColorSources = createContext<Sources>({ scope: '', images: [] })

export function discColorSources(
  session: string | undefined, selected: string | null, background: string | null,
  title: ProjectTitleArtwork,
): Sources {
  const images: ArtworkColorSource[] = []
  if (background) images.push({ label: 'Background', url: background })
  if (shouldRenderTitleArtwork(title) && title.imageDataUrl) {
    images.push({ label: 'Title art', url: title.imageDataUrl })
  }
  return { scope: JSON.stringify([session, selected]), images }
}

export function caseColorSources(
  session: string | undefined, selected: CaseInsertPreviewTextTarget | null,
  project: ProjectJewelCaseState, pane: keyof ProjectJewelCaseState['templates'],
): Sources {
  const images: ArtworkColorSource[] = []
  function add(surface: Pick<ProjectJewelCaseState['spine']['left'], 'background' | 'titleArtwork'>, prefix = '') {
    const { background, titleArtwork } = surface
    if (background.enabled && background.imageDataUrl) {
      images.push({ label: prefix + 'Background', url: background.imageDataUrl })
    }
    if (titleArtwork.enabled && titleArtwork.imageDataUrl) {
      images.push({ label: prefix + 'Title art', url: titleArtwork.imageDataUrl })
    }
  }
  add(project.templates[pane])
  if (pane === 'tray') {
    add(project.spine.left, 'Left ')
    add(project.spine.right, 'Right ')
  }
  return { scope: JSON.stringify([session, pane, selected]), images }
}
