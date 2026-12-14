import type { SavedDiscProject } from '../project/projectTypes.ts'
import type { DiscPresetRatingLayoutPatch } from './discLayoutFootprint.ts'

export const discPresetSiblingKeys = [
  'titleArtwork', 'logoAssets', 'ratingBadge', 'mediaMark',
  'platformMarks', 'technicalMarks', 'discText', 'additionalArtwork', 'discNumberArtwork', 'steamBackupLogo',
] as const

type DiscPresetTextFields = Pick<NonNullable<SavedDiscProject['discText']>, 'layout' | 'settings' | 'styles'>
type DiscPresetRatingFields = Readonly<{ layout: DiscPresetRatingLayoutPatch; uskLayout: DiscPresetRatingLayoutPatch }>
export type DiscPresetSiblingFields = Partial<Pick<SavedDiscProject,
  Exclude<typeof discPresetSiblingKeys[number], 'discText' | 'ratingBadge' | 'steamBackupLogo'>>> & {
    steamBackupLogo?: Pick<SavedDiscProject['steamBackupLogo'], 'placement' | 'bannerColors' | 'lockupLayout'>
    discText?: DiscPresetTextFields
    ratingBadge?: DiscPresetRatingFields
  }
