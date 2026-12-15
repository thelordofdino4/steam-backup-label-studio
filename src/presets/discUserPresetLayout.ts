import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeDiscTextStyle } from '../discText/styles.ts'
import type { DiscTextLayout } from '../discText/types.ts'
import { shouldRenderAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import { shouldRenderRatingBadge, shouldRenderSupplementalUskRatingBadge } from '../project/projectRatingBadge.ts'
import { shouldRenderTitleArtwork } from '../project/projectTitleArtwork.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { getProjectPlatformMarkAsset, PLATFORM_MARK_OPTIONS } from '../project/projectPlatformMarks.ts'
import { getProjectTechnicalMarkAsset, TECHNICAL_MARK_OPTIONS } from '../project/projectTechnicalMarks.ts'
import type { ProjectMetadata, ProjectTitleArtwork, ProjectRatingBadge, ProjectMediaMark, ProjectLogoAssets,
  ProjectAdditionalArtwork, ProjectPlatformMarks, ProjectTechnicalMarks, ProjectDiscNumberArtwork,
  BackgroundOffset, SteamBannerColors, SteamBannerLockupLayout } from '../project/projectTypes.ts'
import type { DiscTextKey, DiscTextLayoutSettings, DiscTextSettings, SteamLogoPlacement } from '../discText/types.ts'
import type { DiscTextStyleSettings } from '../discText/styles.ts'
import type { DiscTemplate } from '../types/template.ts'

export type DiscLayoutOwners = {
  projectMetadata: ProjectMetadata
  projectTitleArtwork: ProjectTitleArtwork
  projectRatingBadge: ProjectRatingBadge
  projectMediaMark: ProjectMediaMark
  projectLogoAssets: ProjectLogoAssets
  projectPlatformMarks: ProjectPlatformMarks
  projectTechnicalMarks: ProjectTechnicalMarks
  projectAdditionalArtwork: ProjectAdditionalArtwork
  projectDiscNumberArtwork: ProjectDiscNumberArtwork
  discTextStyles: DiscTextStyleSettings
  discTextLayout: DiscTextLayoutSettings
  discTextSettings: DiscTextSettings
  hasPrintedText(role: DiscTextKey): boolean
  backgroundScale: number
  backgroundOffset: BackgroundOffset
  backgroundImageUrl: string | null
  isBackgroundArtworkEnabled: boolean
  steamLogoPlacement: SteamLogoPlacement
  steamBannerColors: SteamBannerColors
  steamBannerLockupLayout: SteamBannerLockupLayout
}

export function placement({ x, y, scale }: { x: number; y: number; scale: number }) {
  return { x, y, scale }
}

export function textPlacement(layout: DiscTextLayout): DiscTextLayout {
  const { x, y, width, scale, fontSizePt, align, mode, arcDegrees, arcSide, avoidVisualElements } = layout
  return { x, y, width, scale, fontSizePt, align, mode, arcDegrees, arcSide, avoidVisualElements }
}

export function discPresetGeometry(template: DiscTemplate) {
  const { outerDiameterMm, printableDiameterMm, safeDiameterMm, innerHoleDiameterMm,
    physicalCenterHoleDiameterMm, bleedDiameterMm } = template
  return { outerDiameterMm, printableDiameterMm, safeDiameterMm, innerHoleDiameterMm,
    physicalCenterHoleDiameterMm, bleedDiameterMm: bleedDiameterMm ?? outerDiameterMm }
}

/** Copy the fields owned by the layout controls. Artwork, markup, metadata and
 * project-specific object IDs never become part of a reusable slot. */
export function captureDiscUserPresetLayout(owners: DiscLayoutOwners, template: DiscTemplate) {
  const {
    projectLogoAssets: logos, projectRatingBadge: rating, projectMediaMark: media,
    projectPlatformMarks: platforms, projectTechnicalMarks: technical,
    steamBannerColors: colors, steamBannerLockupLayout: lockup, projectDiscNumberArtwork: discNumber,
  } = owners
  return {
    geometry: discPresetGeometry(template),
    background: owners.isBackgroundArtworkEnabled && owners.backgroundImageUrl
      ? { scale: owners.backgroundScale, x: owners.backgroundOffset.x, y: owners.backgroundOffset.y } : null,
    titleArtwork: shouldRenderTitleArtwork(owners.projectTitleArtwork) ? placement(owners.projectTitleArtwork.layout) : null,
    rating: shouldRenderRatingBadge(owners.projectMetadata, rating) ? placement(rating.layout) : null,
    usk: shouldRenderSupplementalUskRatingBadge(owners.projectMetadata, rating) ? placement(rating.uskBadge.layout) : null,
    media: media.layout.enabled ? { layout: placement(media.layout), theme: media.theme } : null,
    developerLogo: logos.developerLogoDataUrl && logos.developerLogoLayout.enabled ? placement(logos.developerLogoLayout) : null,
    publisherLogo: logos.publisherLogoDataUrl && logos.publisherLogoLayout.enabled ? placement(logos.publisherLogoLayout) : null,
    additionalDeveloperLogos: logos.additionalDeveloperLogos.filter(asset => asset.layout.enabled && asset.imageDataUrl).map(asset => placement(asset.layout)),
    additionalPublisherLogos: logos.additionalPublisherLogos.filter(asset => asset.layout.enabled && asset.imageDataUrl).map(asset => placement(asset.layout)),
    platformMarks: PLATFORM_MARK_OPTIONS.filter(({ value }) =>
      platforms.values.includes(value) && getProjectPlatformMarkAsset(platforms, value, template).layout.enabled
    ).map(({ value }) => {
      const asset = getProjectPlatformMarkAsset(platforms, value, template)
      return { role: value, layout: placement(asset.layout), theme: asset.theme }
    }),
    technicalMarks: technical.groupEnabled === false ? [] : TECHNICAL_MARK_OPTIONS.filter(({ value }) => technical.values.includes(value)).flatMap(({ value }) => {
      const asset = getProjectTechnicalMarkAsset(technical, value, template)
      const primary = asset.layout.enabled ? placement(asset.layout) : null
      const additional = (technical.additionalAssets?.[value] ?? []).filter(item => item.layout.enabled).map(item => placement(item.layout))
      return primary || additional.length ? [{ role: value, primary, additional }] : []
    }),
    additionalArtwork: owners.projectAdditionalArtwork.elements.filter(asset => shouldRenderAdditionalArtworkElement(owners.projectAdditionalArtwork, asset)).map(asset => ({
      layout: placement(asset.layout), frame: normalizeAdditionalArtworkFrame(asset.frame),
    })),
    text: DISC_TEXT_KEYS.filter(role => owners.discTextSettings[role]).map(role => ({
      role, layout: textPlacement(owners.discTextLayout[role]),
      style: normalizeDiscTextStyle(role, owners.discTextStyles[role]),
    })),
    discNumber: owners.discTextSettings.discNumber ? { mode: discNumber.mode, badgeSet: discNumber.badgeSet } : null,
    steamBanner: owners.steamLogoPlacement === 'none' ? null : {
      placement: owners.steamLogoPlacement,
      colors: { gradientStart: colors.gradientStart, gradientEnd: colors.gradientEnd, accent: colors.accent },
      lockup: { scale: lockup.scale, offsetX: lockup.offsetX, offsetY: lockup.offsetY },
    },
  }
}

export type DiscUserPresetLayout = ReturnType<typeof captureDiscUserPresetLayout> & {
  // Optional preview geometry. Original v1 presets did not retain object extents.
  guideBounds?: { id: string; x: number; y: number; width: number; height: number }[]
}

export function countDiscPresetSlots(layout: DiscUserPresetLayout) {
  const fixed = [layout.background, layout.titleArtwork, layout.rating, layout.usk, layout.media,
    layout.developerLogo, layout.publisherLogo, layout.steamBanner].filter(Boolean).length
  return fixed + layout.text.length + layout.additionalArtwork.length + layout.platformMarks.length +
    layout.additionalDeveloperLogos.length + layout.additionalPublisherLogos.length +
    layout.technicalMarks.reduce((count, mark) => count + Number(mark.primary !== null) + mark.additional.length, 0)
}
