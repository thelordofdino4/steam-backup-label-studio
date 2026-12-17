import type { CaseInsertTemplatePaneId } from './templateSurfaces.ts'
import type { ProjectCaseInsertSurfaceState, ProjectJewelCaseState } from '../project/projectTypes.ts'

import type { CaseInsertPrimaryImageSlotKey } from './templateSurfaceTransitions.ts'

import type { JewelCaseSpineSide } from './types.ts'

export type EditCaseSpineArtwork = (
  side: JewelCaseSpineSide,
  update: (state: ProjectJewelCaseState) => ProjectJewelCaseState,
  target?: CaseInsertPrimaryImageSlotKey | 'logoSlots' | 'steamBanner' | 'markSlots',
) => boolean
export type CaseTemplateArtwork = Pick<ProjectCaseInsertSurfaceState, 'additionalArtworkEnabled' | 'artworkSlots'>
export type EditCaseTemplateArtwork = (
  pane: CaseInsertTemplatePaneId,
  update: (state: ProjectJewelCaseState) => ProjectJewelCaseState,
  target?: 'archiveCode' | CaseInsertPrimaryImageSlotKey | 'logoSlots' | 'steamBanner' | 'markSlots',
) => boolean
