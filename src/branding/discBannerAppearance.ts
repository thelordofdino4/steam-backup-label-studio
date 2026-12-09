import {
  createSteamBannerLockupImageState, DEFAULT_STEAM_BANNER_COLORS,
  DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT, normalizeSteamBannerFallbackText,
} from './steamBannerDefaults.ts'
import {
  createEmbeddedProjectImageAssetProvenance, createProjectImageAssetProvenance, normalizeProjectImageAssetProvenance,
} from '../project/projectAssetStatus.ts'
import { normalizeImageSize, normalizeNullableString } from '../project/savedProjectNormalization.ts'
import type { ProjectImageAssetProvenance, SavedDiscProject } from '../project/projectTypes.ts'

type Banner = SavedDiscProject['steamBackupLogo']
type SavedLockup = Pick<Banner, 'lockupImageDataUrl' | 'lockupImageSource' | 'lockupImageSize'>

function isDataImageUrl(value: string | null | undefined) {
  return Boolean(value?.startsWith('data:'))
}

function isSavedBuiltInSteamBannerLockup(banner: SavedLockup) {
  const savedLockupImageUrl = normalizeNullableString(
    banner.lockupImageDataUrl,
  )

  if (!savedLockupImageUrl || isDataImageUrl(savedLockupImageUrl)) {
    return false
  }

  return (
    banner.lockupImageSource?.source === 'built-in' ||
    !banner.lockupImageSize
  )
}

function restoreSteamBannerLockupImage(
  banner: SavedLockup,
  defaultImageUrl: string | null,
) {
  if (isSavedBuiltInSteamBannerLockup(banner)) {
    return createSteamBannerLockupImageState(null, null, defaultImageUrl)
  }

  return createSteamBannerLockupImageState(
    normalizeNullableString(banner.lockupImageDataUrl),
    normalizeImageSize(banner.lockupImageSize),
    defaultImageUrl,
  )
}

function restoreSteamBannerLockupImageSource(
  banner: SavedLockup,
  restoredImageUrl: string | null,
): ProjectImageAssetProvenance | null {
  const savedImage = banner.lockupImageDataUrl
  const lockupImageDataUrl = normalizeNullableString(savedImage)
  // Sparse legacy banners restore the app default. Keep that identity so the
  // normal snapshot omits its runtime URL; never reclassify saved custom evidence.
  const restoredDefault = !lockupImageDataUrl &&
    (savedImage == null || typeof savedImage === 'string') &&
    banner.lockupImageSize == null &&
    banner.lockupImageSource == null &&
    Boolean(restoredImageUrl)
  const fallback = lockupImageDataUrl && isDataImageUrl(lockupImageDataUrl)
    ? createEmbeddedProjectImageAssetProvenance('Custom Steam banner lockup')
    : lockupImageDataUrl || restoredDefault
      ? createProjectImageAssetProvenance({
          source: 'built-in',
          sourceLabel: 'Default Steam banner lockup',
        })
      : null

  return normalizeProjectImageAssetProvenance(
    banner.lockupImageSource,
    fallback,
  )
}

export function readDiscBannerImage(banner: SavedLockup, defaultImageUrl: string | null) {
  const image = restoreSteamBannerLockupImage(banner, defaultImageUrl)
  return {
    steamBannerLockupImageUrl: image.imageUrl,
    steamBannerLockupImageSource: restoreSteamBannerLockupImageSource(banner, image.imageUrl),
    steamBannerLockupImageSize: image.imageSize,
  }
}

export function readDiscBannerSettings(banner: Banner) {
  return {
    steamBannerColors: banner.bannerColors ?? DEFAULT_STEAM_BANNER_COLORS,
    steamBannerLockupLayout: banner.lockupLayout ?? DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT,
    steamBannerUseTextFallback: banner.useTextFallback ?? false,
    steamBannerFallbackText: normalizeSteamBannerFallbackText(banner.fallbackText),
  }
}

export function readDiscBannerAppearance(banner: Banner, defaultImageUrl: string | null) {
  return { ...readDiscBannerImage(banner, defaultImageUrl), ...readDiscBannerSettings(banner) }
}
