import { readDiscBannerSettings } from '../branding/discBannerAppearance.ts'
import { normalizeProjectDiscNumberArtwork } from '../discText/discNumberArtwork.ts'
import { createDiscTextContentSelector, readCommittedDiscTextLayout } from '../discText/committedContent.ts'
import { isDiscGuidedTextOwnerSatisfied } from '../guidedPresets/discGuidedCompletion.ts'
import { readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import type { CommittedDiscProject } from '../lifecycle/canonicalProject.ts'
import type { DiscLayoutOwners } from '../presets/discUserPresetLayout.ts'
import { normalizeProjectAdditionalArtwork } from '../project/projectAdditionalArtwork.ts'
import { readCommittedLogoAssets } from '../project/projectLogoAssets.ts'
import { readCommittedMediaMark } from '../project/projectMediaMark.ts'
import { createDefaultProjectMetadata } from '../project/projectMetadata.ts'
import { readCommittedPlatformMarks } from '../project/projectPlatformMarks.ts'
import { readCommittedRatingBadge } from '../project/projectRatingBadge.ts'
import { readCommittedTechnicalMarks } from '../project/projectTechnicalMarks.ts'
import { normalizeProjectTitleArtwork } from '../project/projectTitleArtwork.ts'
import type { DiscTemplate } from '../types/template.ts'

/** Read one committed revision; saving a preset never flushes or edits the document. */
export function readDiscUserPresetOwners(project: CommittedDiscProject, template: DiscTemplate): DiscLayoutOwners {
  const banner = project.steamBackupLogo
  const metadata = project.metadata ?? createDefaultProjectMetadata()
  const text = createDiscTextContentSelector()(project.discText, project.game.selectedSteamGame?.appId, metadata)
  return {
    hasPrintedText: key => isDiscGuidedTextOwnerSatisfied({ metadata, discText: text }, key),
    isBackgroundArtworkEnabled: project.background.enabled ?? true,
    backgroundImageUrl: readDiscBackgroundAsset(project.background.asset),
    backgroundScale: project.background.scale, backgroundOffset: project.background.offset,
    projectMetadata: metadata, projectTitleArtwork: normalizeProjectTitleArtwork(project.titleArtwork, template, banner.placement),
    projectRatingBadge: readCommittedRatingBadge(project.ratingBadge, template, metadata),
    projectMediaMark: readCommittedMediaMark(project.mediaMark, template),
    projectLogoAssets: readCommittedLogoAssets(project.logoAssets, template),
    projectPlatformMarks: readCommittedPlatformMarks(project.platformMarks, template),
    projectTechnicalMarks: readCommittedTechnicalMarks(project.technicalMarks, template),
    projectAdditionalArtwork: normalizeProjectAdditionalArtwork(project.additionalArtwork, template),
    discTextLayout: readCommittedDiscTextLayout(project.discText?.layout, banner.placement, template),
    discTextStyles: text.styles,
    discTextSettings: text.settings,
    projectDiscNumberArtwork: normalizeProjectDiscNumberArtwork(project.discNumberArtwork),
    steamLogoPlacement: banner.placement, ...readDiscBannerSettings(banner),
  }
}
