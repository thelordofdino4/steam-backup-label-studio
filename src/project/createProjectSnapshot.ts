import type {
  DiscTextLayoutSettings,
  DiscTextHtmlSources,
  DiscTextSettings,
  DiscTextValues,
  SteamLogoPlacement,
} from '../discText/types.ts'
import type { DiscTextStyleSettings } from '../discText/styles.ts'
import type { ExportGuideSelection } from '../export/exportGuides.ts'
import type { SteamImportedGame } from '../steam/steamApi.ts'
import type { DiscTemplate } from '../types/template.ts'
import type { DiscTextValueSources } from './metadataDiscTextTypes.ts'
import type { DiscGuidedWorkflowState } from '../guidedPresets/discGuidedWorkflow.ts'
import { normalizeSteamBannerFallbackText } from '../branding/steamBannerDefaults.ts'
import { createSavedDiscGuidedLayout } from './projectGuidedWorkflow.ts'
import { CURRENT_PROJECT_SCHEMA_VERSION } from './projectSchema.ts'
import type {
  BackgroundImageSize,
  BackgroundOffset,
  ProjectImageAssetProvenance,
  ProjectAdditionalArtwork,
  ProjectDiscNumberArtwork,
  ProjectLogoAssets,
  ProjectMediaMark,
  ProjectMetadata,
  ProjectPlatformMarks,
  ProjectRatingBadge,
  ProjectTechnicalMarks,
  ProjectTitleArtwork,
  SavedDiscProject,
  SelectedDiscTemplateId,
  SteamBannerColors,
  SteamBannerLockupLayout,
} from './projectTypes.ts'

export type CreateProjectSnapshotParams = {
  discGuidedWorkflow: DiscGuidedWorkflowState
  manualGameTitle: string
  selectedSteamGame: SteamImportedGame | null
  projectMetadata: ProjectMetadata
  projectLogoAssets: ProjectLogoAssets
  projectTitleArtwork: ProjectTitleArtwork
  projectDiscNumberArtwork: ProjectDiscNumberArtwork
  projectAdditionalArtwork: ProjectAdditionalArtwork
  projectRatingBadge: ProjectRatingBadge
  projectMediaMark: ProjectMediaMark
  projectPlatformMarks: ProjectPlatformMarks
  projectTechnicalMarks: ProjectTechnicalMarks
  selectedDiscTemplateId: SelectedDiscTemplateId
  customDiscTemplate: DiscTemplate
  steamLogoPlacement: SteamLogoPlacement
  steamBannerColors: SteamBannerColors
  steamBannerLockupImageUrl: string | null
  steamBannerLockupImageSource: ProjectImageAssetProvenance | null
  steamBannerLockupImageSize: BackgroundImageSize | null
  steamBannerLockupLayout: SteamBannerLockupLayout
  steamBannerUseTextFallback: boolean
  steamBannerFallbackText: string
  exportGuides: ExportGuideSelection
  backgroundScale: number
  backgroundOffset: BackgroundOffset
  backgroundImageUrl: string | null
  backgroundImageSource: ProjectImageAssetProvenance | null
  backgroundImageSize: BackgroundImageSize | null
  isBackgroundArtworkEnabled: boolean
  discTextSettings: DiscTextSettings
  discTextValues: DiscTextValues
  discTextValueSources: DiscTextValueSources
  discTextTitleValue: string
  discTextHtmlSources?: DiscTextHtmlSources
  discTextLayout: DiscTextLayoutSettings
  discTextStyles: DiscTextStyleSettings
}

function shouldPersistSteamBannerLockupImage(
  imageUrl: string | null,
  imageSource: ProjectImageAssetProvenance | null,
) {
  return Boolean(imageUrl) && imageSource?.source !== 'built-in'
}

type DiscBackgroundProjectionParam =
  | 'backgroundScale' | 'backgroundOffset' | 'backgroundImageUrl'
  | 'backgroundImageSource' | 'backgroundImageSize' | 'isBackgroundArtworkEnabled'

type DiscBannerInput = Pick<CreateProjectSnapshotParams, 'steamLogoPlacement' | 'steamBannerFallbackText' |
  'steamBannerLockupImageUrl' | 'steamBannerLockupImageSource' | 'steamBannerLockupImageSize' |
  'steamBannerLockupLayout' | 'steamBannerUseTextFallback'> & Partial<Pick<CreateProjectSnapshotParams, 'steamBannerColors'>>

type DiscGameInput = 'manualGameTitle' | 'selectedSteamGame' | 'projectMetadata'
type DiscContentInput = 'discTextLayout' | 'discTextSettings' | 'discTextValueSources' | 'discTextValues' | 'discTextTitleValue' | 'discTextHtmlSources' | 'discTextStyles'
export type DiscLegacyProjectProjectionParams = Omit<CreateProjectSnapshotParams, DiscBackgroundProjectionParam |
  DiscGameInput | DiscContentInput | 'projectLogoAssets' | 'projectPlatformMarks' | 'projectMediaMark' | 'projectRatingBadge' | 'projectTechnicalMarks' | 'projectTitleArtwork' | 'projectAdditionalArtwork' | 'exportGuides' | 'projectDiscNumberArtwork' | 'selectedDiscTemplateId' | 'customDiscTemplate' | keyof DiscBannerInput>
export type DiscLegacyProjectProjection = Omit<SavedDiscProject, 'background' | 'export' | 'titleArtwork' |
  'additionalArtwork' | 'discNumberArtwork' | 'template' | 'steamBackupLogo' | 'discText' | 'title' | 'game' | 'metadata'> & Partial<Pick<SavedDiscProject, 'title' | 'game' | 'metadata'>> & {
  /** Supplied by older callers only. */
  discText?: SavedDiscProject['discText']
}

type DocumentProjectionFields = DiscBannerInput & Pick<CreateProjectSnapshotParams, DiscGameInput | DiscContentInput | 'projectLogoAssets' | 'projectPlatformMarks' | 'projectMediaMark' | 'projectRatingBadge' | 'projectTechnicalMarks' | 'projectTitleArtwork' | 'projectAdditionalArtwork' | 'projectDiscNumberArtwork' | 'exportGuides' | 'selectedDiscTemplateId' | 'customDiscTemplate'>

function saveDiscBanner({
  steamLogoPlacement,
  steamBannerColors,
  steamBannerLockupImageUrl,
  steamBannerLockupImageSource,
  steamBannerLockupImageSize,
  steamBannerLockupLayout,
  steamBannerUseTextFallback,
  steamBannerFallbackText,
}: DiscBannerInput): SavedDiscProject['steamBackupLogo'] {
  const shouldPersistLockupImage = shouldPersistSteamBannerLockupImage(
    steamBannerLockupImageUrl,
    steamBannerLockupImageSource,
  )

  return {
    placement: steamLogoPlacement,
    ...(steamBannerColors && { bannerColors: steamBannerColors }),
    lockupImageDataUrl: shouldPersistLockupImage ? steamBannerLockupImageUrl : null,
    lockupImageSource: steamBannerLockupImageSource,
    lockupImageSize: shouldPersistLockupImage ? steamBannerLockupImageSize : null,
    lockupLayout: steamBannerLockupLayout,
    useTextFallback: steamBannerUseTextFallback,
    fallbackText: normalizeSteamBannerFallbackText(steamBannerFallbackText),
  }
}

function projectDiscEditorFields(params: DiscLegacyProjectProjectionParams): DiscLegacyProjectProjection
function projectDiscEditorFields(params: DiscLegacyProjectProjectionParams, owned: DocumentProjectionFields): Omit<SavedDiscProject, 'background'>
function projectDiscEditorFields(params: DiscLegacyProjectProjectionParams, owned?: DocumentProjectionFields): DiscLegacyProjectProjection & Partial<Pick<SavedDiscProject, 'template' | 'export' | 'titleArtwork' | 'additionalArtwork' | 'discNumberArtwork' | 'steamBackupLogo'>> {
  const {
    discGuidedWorkflow,
  } = params
  const guidedLayout = createSavedDiscGuidedLayout(discGuidedWorkflow)
  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectType: 'disc' as const,
    ...(guidedLayout ? { editor: { guidedLayout } } : {}),
    ...(owned && { title: owned.manualGameTitle }),
    savedAt: new Date().toISOString(),
    ...(owned && { game: { manualTitle: owned.manualGameTitle, selectedSteamGame: owned.selectedSteamGame },
      metadata: owned.projectMetadata }),
    ...(owned && { logoAssets: owned.projectLogoAssets }),
    ...(owned && { titleArtwork: owned.projectTitleArtwork }),
    ...(owned && { discNumberArtwork: owned.projectDiscNumberArtwork }),
    ...(owned && { additionalArtwork: owned.projectAdditionalArtwork }),
    ...(owned && { ratingBadge: owned.projectRatingBadge }),
    ...(owned && { mediaMark: owned.projectMediaMark }),
    ...(owned && { platformMarks: owned.projectPlatformMarks }),
    ...(owned && { technicalMarks: owned.projectTechnicalMarks }),
    ...(owned && { template: {
      type: 'disc' as const,
      variant: owned.selectedDiscTemplateId,
      customDimensions: owned.selectedDiscTemplateId === 'custom' ? owned.customDiscTemplate : null,
    } }),
    ...(owned && { steamBackupLogo: saveDiscBanner(owned) }),
    ...(owned && { export: { guides: owned.exportGuides } }),
    ...(owned && { discText: {
      settings: owned.discTextSettings, values: owned.discTextValues, valueSources: owned.discTextValueSources,
      titleValue: owned.discTextTitleValue, htmlSources: owned.discTextHtmlSources ?? {},
      layout: owned.discTextLayout, styles: owned.discTextStyles,
    } }),
  }
}

export function createDiscLegacyProjectProjection(input: DiscLegacyProjectProjectionParams): DiscLegacyProjectProjection {
  return projectDiscEditorFields(input)
}

/** Full transport projection is used for New/Open staging, not legacy edits. */
export function createProjectSnapshot(params: CreateProjectSnapshotParams): SavedDiscProject {
  const {
    backgroundScale, backgroundOffset, backgroundImageUrl, backgroundImageSource,
    backgroundImageSize, isBackgroundArtworkEnabled, ...legacy
  } = params
  return {
    ...projectDiscEditorFields(legacy, params),
    background: {
      enabled: isBackgroundArtworkEnabled,
      scale: backgroundScale,
      offset: backgroundOffset,
      imageDataUrl: backgroundImageUrl,
      imageSource: backgroundImageSource,
      imageSize: backgroundImageSize,
      note:
        'MVP save state embeds the background image as a data URL. A more efficient .sbls package format can replace this later.',
    },
  }
}
