import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeDiscTextStyle } from '../discText/styles.ts'
import type { DiscTextLayout } from '../discText/types.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { getProjectPlatformMarkAsset, PLATFORM_MARK_OPTIONS } from '../project/projectPlatformMarks.ts'
import { getProjectTechnicalMarkAsset, TECHNICAL_MARK_OPTIONS } from '../project/projectTechnicalMarks.ts'
import type { RestoredProjectState } from '../project/restoreProjectState.ts'
import type { DiscTemplate } from '../types/template.ts'

type DiscLayoutOwners = Pick<RestoredProjectState,
  | 'backgroundScale' | 'backgroundOffset' | 'projectTitleArtwork' | 'projectRatingBadge'
  | 'projectMediaMark' | 'projectLogoAssets' | 'projectPlatformMarks' | 'projectTechnicalMarks'
  | 'projectAdditionalArtwork' | 'discTextStyles' | 'discTextLayout' | 'projectDiscNumberArtwork'
  | 'steamLogoPlacement' | 'steamBannerColors' | 'steamBannerLockupLayout'
>

function placement({ x, y, scale }: { x: number; y: number; scale: number }) {
  return { x, y, scale }
}

function textPlacement(layout: DiscTextLayout): DiscTextLayout {
  const { x, y, width, scale, fontSizePt, align, mode, arcDegrees, arcSide, avoidVisualElements } = layout
  return { x, y, width, scale, fontSizePt, align, mode, arcDegrees, arcSide, avoidVisualElements }
}

/** Copy the fields owned by the layout controls. Artwork, markup, metadata and
 * project-specific object IDs never become part of a reusable slot. */
export function captureDiscUserPresetLayout(owners: DiscLayoutOwners, template: DiscTemplate) {
  const {
    projectLogoAssets: logos, projectRatingBadge: rating, projectMediaMark: media,
    projectPlatformMarks: platforms, projectTechnicalMarks: technical,
    steamBannerColors: colors, steamBannerLockupLayout: lockup, projectDiscNumberArtwork: discNumber,
  } = owners
  const { outerDiameterMm, printableDiameterMm, safeDiameterMm, innerHoleDiameterMm,
    physicalCenterHoleDiameterMm, bleedDiameterMm } = template
  return {
    geometry: { outerDiameterMm, printableDiameterMm, safeDiameterMm, innerHoleDiameterMm,
      physicalCenterHoleDiameterMm, bleedDiameterMm: bleedDiameterMm ?? outerDiameterMm },
    background: { scale: owners.backgroundScale, x: owners.backgroundOffset.x, y: owners.backgroundOffset.y },
    titleArtwork: placement(owners.projectTitleArtwork.layout),
    rating: placement(rating.layout),
    usk: placement(rating.uskBadge.layout),
    media: { layout: placement(media.layout), theme: media.theme },
    developerLogo: placement(logos.developerLogoLayout),
    publisherLogo: placement(logos.publisherLogoLayout),
    additionalDeveloperLogos: logos.additionalDeveloperLogos.map(asset => placement(asset.layout)),
    additionalPublisherLogos: logos.additionalPublisherLogos.map(asset => placement(asset.layout)),
    platformMarks: PLATFORM_MARK_OPTIONS.filter(({ value }) =>
      platforms.assets[value] || platforms.values.includes(value)
    ).map(({ value }) => {
      const asset = getProjectPlatformMarkAsset(platforms, value, template)
      return { role: value, layout: placement(asset.layout), theme: asset.theme }
    }),
    technicalMarks: TECHNICAL_MARK_OPTIONS.filter(({ value }) =>
      technical.assets[value] || technical.values.includes(value) || technical.additionalAssets?.[value]?.length
    ).map(({ value }) => ({
      role: value,
      primary: placement(getProjectTechnicalMarkAsset(technical, value, template).layout),
      additional: (technical.additionalAssets?.[value] ?? []).map(asset => placement(asset.layout)),
    })),
    additionalArtwork: owners.projectAdditionalArtwork.elements.map(asset => ({
      layout: placement(asset.layout), frame: normalizeAdditionalArtworkFrame(asset.frame),
    })),
    text: DISC_TEXT_KEYS.map(role => ({
      role, layout: textPlacement(owners.discTextLayout[role]),
      style: normalizeDiscTextStyle(role, owners.discTextStyles[role]),
    })),
    discNumber: { mode: discNumber.mode, badgeSet: discNumber.badgeSet },
    steamBanner: {
      placement: owners.steamLogoPlacement,
      colors: { gradientStart: colors.gradientStart, gradientEnd: colors.gradientEnd, accent: colors.accent },
      lockup: { scale: lockup.scale, offsetX: lockup.offsetX, offsetY: lockup.offsetY },
    },
  }
}

export type DiscUserPresetLayout = ReturnType<typeof captureDiscUserPresetLayout>
