import {
  DEFAULT_STEAM_BANNER_COLORS, DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT,
  normalizeSteamBannerFallbackText, updateSteamBannerColor, updateSteamBannerLockupLayoutField,
  type SteamBannerColorField, type SteamBannerLockupLayoutField,
} from './steamBannerDefaults.ts'
import { createProjectImageAssetProvenance } from '../project/projectAssetStatus.ts'
import { normalizeImageSize } from '../project/savedProjectNormalization.ts'
import type { BackgroundImageSize, SavedDiscProject } from '../project/projectTypes.ts'

type Banner = SavedDiscProject['steamBackupLogo']
export type DiscBannerEdit =
  | Readonly<{ kind: 'banner-visibility'; placement: Banner['placement'] }>
  | Readonly<{ kind: 'banner-color'; field: SteamBannerColorField; value: string }>
  | Readonly<{ kind: 'reset-banner-colors' }>
  | Readonly<{ kind: 'reset-banner-layout' }>
  | Readonly<{ kind: 'reset-banner-image' }>
  | Readonly<{ kind: 'banner-layout'; field: SteamBannerLockupLayoutField; value: number }>
  | Readonly<{ kind: 'banner-fallback'; enabled: boolean }>
  | Readonly<{ kind: 'banner-text'; value: string }>
  | Readonly<{ kind: 'banner-image'; url: string; size: BackgroundImageSize; label: string }>

/** Return just the fields owned by one control. Sparse legacy defaults survive a no-op. */
export function editDiscBanner(banner: Banner, edit: DiscBannerEdit): Partial<Banner> | null {
  switch (edit.kind) {
    case 'banner-visibility':
      if (!['none', 'top', 'bottom'].includes(edit.placement)) throw new TypeError('Invalid banner placement.')
      if (edit.placement === banner.placement) return null
      if (edit.placement !== 'none' && banner.placement !== 'none') throw new TypeError('A side change requires the companion layouts.')
      return { placement: edit.placement }
    case 'banner-color':
    case 'reset-banner-colors': {
      const current = banner.bannerColors ?? DEFAULT_STEAM_BANNER_COLORS
      if (edit.kind === 'reset-banner-colors') {
        return banner.bannerColors ? { bannerColors: DEFAULT_STEAM_BANNER_COLORS } : null
      }
      if (!Object.hasOwn(DEFAULT_STEAM_BANNER_COLORS, edit.field) || typeof edit.value !== 'string' || !/^#[0-9a-f]{6}$/i.test(edit.value)) {
        throw new TypeError('Invalid Disc banner color.')
      }
      return current[edit.field] === edit.value ? null : { bannerColors: updateSteamBannerColor(current, edit.field, edit.value) }
    }
    case 'banner-layout':
    case 'reset-banner-layout': {
      const current = banner.lockupLayout ?? DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT
      if (edit.kind === 'reset-banner-layout') {
        return banner.lockupLayout ? { lockupLayout: DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT } : null
      }
      if (!Object.hasOwn(DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT, edit.field) || !Number.isFinite(edit.value)) throw new TypeError('Invalid lockup layout.')
      return current[edit.field] === edit.value ? null : { lockupLayout: updateSteamBannerLockupLayoutField(current, edit.field, edit.value) }
    }
    case 'banner-fallback':
      if (typeof edit.enabled !== 'boolean') throw new TypeError('Invalid banner fallback.')
      return (banner.useTextFallback ?? false) === edit.enabled ? null : { useTextFallback: edit.enabled }
    case 'banner-text': {
      if (typeof edit.value !== 'string') throw new TypeError('Invalid banner text.')
      const fallbackText = normalizeSteamBannerFallbackText(edit.value)
      return fallbackText === normalizeSteamBannerFallbackText(banner.fallbackText) ? null : { fallbackText }
    }
    case 'banner-image': {
      const size = normalizeImageSize(edit.size)
      if (!size || typeof edit.label !== 'string' || !edit.label.trim() || typeof edit.url !== 'string' || !edit.url.startsWith('data:image/')) {
        throw new TypeError('Invalid imported banner image.')
      }
      return { lockupImageDataUrl: edit.url, lockupImageSize: size, useTextFallback: false,
        lockupImageSource: createProjectImageAssetProvenance({ source: 'uploaded', sourceLabel: edit.label }) }
    }
    case 'reset-banner-image':
      return { lockupImageDataUrl: null, lockupImageSize: null,
        lockupImageSource: createProjectImageAssetProvenance({ source: 'built-in', sourceLabel: 'Default Steam banner lockup' }) }
    default:
      throw new TypeError('Invalid Disc banner edit.')
  }
}
