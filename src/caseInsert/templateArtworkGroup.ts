import type { CaseInsertTemplatePaneId } from './templateSurfaces.ts'
import type { ProjectCaseInsertSurfaceState, ProjectJewelCaseState } from '../project/projectTypes.ts'

export type CaseTemplateArtwork = Pick<ProjectCaseInsertSurfaceState, 'additionalArtworkEnabled' | 'artworkSlots'>
export type EditCaseTemplateArtwork = (
  pane: CaseInsertTemplatePaneId,
  update: (state: ProjectJewelCaseState) => ProjectJewelCaseState,
) => boolean
