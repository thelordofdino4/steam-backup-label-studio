import type { DiscPresetSiblingFields } from '../lifecycle/discPresetSiblingFields.ts'
import { normalizedProjectValueMatches } from '../lifecycle/canonicalProject.ts'
import { discPresetGeometry, placement, textPlacement, type DiscLayoutOwners, type DiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'
import { normalizeDiscTextStyle } from '../discText/styles.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { getProjectPlatformMarkAsset } from '../project/projectPlatformMarks.ts'
import { getProjectTechnicalMarkAsset } from '../project/projectTechnicalMarks.ts'
import type { SavedDiscProject } from '../project/projectTypes.ts'
import type { DiscTemplate } from '../types/template.ts'

type Point = NonNullable<DiscUserPresetLayout['titleArtwork']>

/** Match existing destination slots only. Destination content and per-item identity
 * come exclusively from the current owners. No stored object is a project patch. */
export function planDiscUserPreset(layout: DiscUserPresetLayout, dest: DiscLayoutOwners, template: DiscTemplate, existingText: SavedDiscProject['discText'], targetId?: string) {
  if (!normalizedProjectValueMatches(layout.geometry, discPresetGeometry(template))) {
    return { ok: false as const, message: 'This preset needs matching Disc template dimensions.' }
  }
  const fields: DiscPresetSiblingFields = {}

  function match<T>(slot: T | null, present: unknown, apply: (slot: T) => void) {
    if (slot && present) apply(slot)
  }
  function repeated<S, T extends { id?: string }>(slots: S[], targets: T[], present: (value: T) => boolean, apply: (target: T, slot: S) => T) {
    let used = 0
    const values = targets.map(target => {
      if (used === slots.length || !present(target) || (targetId !== undefined && target.id !== targetId)) return target
      return apply(target, slots[used++])
    })
    return values
  }
  const positioned = <T extends Point>(target: T, slot: Point): T => ({ ...target, ...placement(slot) })
  const logos = dest.projectLogoAssets
  const nextLogos = { ...logos }
  match(layout.developerLogo, logos.developerLogoDataUrl, p => { nextLogos.developerLogoLayout = positioned(logos.developerLogoLayout, p) })
  match(layout.publisherLogo, logos.publisherLogoDataUrl, p => { nextLogos.publisherLogoLayout = positioned(logos.publisherLogoLayout, p) })
  for (const key of ['additionalDeveloperLogos', 'additionalPublisherLogos'] as const) {
    nextLogos[key] = repeated(layout[key], logos[key], item => Boolean(item.imageDataUrl), (item, slot) =>
      ({ ...item, layout: positioned(item.layout, slot) }))
  }
  if (!normalizedProjectValueMatches(nextLogos, logos)) fields.logoAssets = nextLogos

  const art = dest.projectAdditionalArtwork
  const elements = repeated(layout.additionalArtwork, art.elements, item => Boolean(item.imageDataUrl), (item, slot) =>
    ({ ...item, layout: positioned(item.layout, slot.layout), frame: normalizeAdditionalArtworkFrame(slot.frame) }))
  // An empty destination can expose the captured role immediately. Existing
  // artwork keeps its group visibility until the user explicitly starts setup.
  const enableEmptyGroup = layout.additionalArtwork.length > 0 && art.elements.length === 0
  if ((enableEmptyGroup && !art.enabled) || !normalizedProjectValueMatches(elements, art.elements)) {
    fields.additionalArtwork = { ...art, enabled: art.enabled || enableEmptyGroup, elements }
  }
  match(layout.titleArtwork, dest.projectTitleArtwork.imageDataUrl, p => {
    fields.titleArtwork = { ...dest.projectTitleArtwork, layout: positioned(dest.projectTitleArtwork.layout, p) }
  })
  const badge = dest.projectRatingBadge
  let primary = badge.layout, usk = badge.uskBadge.layout
  match(layout.rating, dest.projectMetadata.ratingSystem !== 'none', p => { primary = positioned(primary, p) })
  match(layout.usk, dest.projectMetadata.ratingSystem === 'PEGI' && badge.uskBadge.ratingValue, p => { usk = positioned(usk, p) })
  if (primary !== badge.layout || usk !== badge.uskBadge.layout) fields.ratingBadge = { layout: placement(primary), uskLayout: placement(usk) }
  if (layout.media) fields.mediaMark = { ...dest.projectMediaMark, theme: layout.media.theme, layout: positioned(dest.projectMediaMark.layout, layout.media.layout) }

  const platforms = dest.projectPlatformMarks
  const assets = { ...platforms.assets }
  for (const slot of layout.platformMarks) {
    match(slot, platforms.values.includes(slot.role), s => {
      const item = getProjectPlatformMarkAsset(platforms, s.role, template)
      assets[s.role] = { ...item, theme: s.theme, layout: positioned(item.layout, s.layout) }
    })
  }
  if (!normalizedProjectValueMatches(assets, platforms.assets)) fields.platformMarks = { ...platforms, assets }
  const tech = dest.projectTechnicalMarks
  const primaryMarks = { ...tech.assets }, extras = { ...tech.additionalAssets }
  for (const slot of layout.technicalMarks) {
    if (!tech.values.includes(slot.role)) {
      continue
    }
    if (slot.primary) {
      const item = getProjectTechnicalMarkAsset(tech, slot.role, template)
      primaryMarks[slot.role] = { ...item, layout: positioned(item.layout, slot.primary) }
    }
    const targets = extras[slot.role] ?? []
    const next = repeated(slot.additional, targets, () => true, (item, p) => ({ ...item, layout: positioned(item.layout, p) }))
    if (targets.length) extras[slot.role] = next
  }
  if (!normalizedProjectValueMatches(primaryMarks, tech.assets) || !normalizedProjectValueMatches(extras, tech.additionalAssets ?? {})) {
    fields.technicalMarks = { ...tech, assets: primaryMarks, additionalAssets: extras }
  }
  if (layout.text.length) {
    const positions = { ...existingText?.layout }, styles = { ...existingText?.styles }
    for (const item of layout.text) {
      positions[item.role] = textPlacement(item.layout)
      styles[item.role] = normalizeDiscTextStyle(item.role, item.style)
    }
    fields.discText = { layout: positions, styles }
  }
  if (layout.discNumber) fields.discNumberArtwork = { mode: layout.discNumber.mode, badgeSet: layout.discNumber.badgeSet }
  match(layout.steamBanner, dest.steamLogoPlacement !== 'none', b => {
    fields.steamBackupLogo = { placement: b.placement, bannerColors: b.colors, lockupLayout: b.lockup }
  })
  const background = layout.background && dest.backgroundImageUrl ? layout.background : null
  return { ok: true as const, fields, background }
}
