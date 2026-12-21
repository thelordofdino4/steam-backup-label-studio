import { createDiscTextPreviewEditableElementId, createPreviewEditableElementId } from '../editor/previewEditableRegistry.ts'
import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { readSavedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import { readDiscUserPresetOwners } from '../app/appDiscUserPresetOwners.ts'
import { clearTitleArtworkImage } from '../project/projectTitleArtwork.ts'
import { clearLogoAsset, removeAdditionalLogoAsset } from '../project/projectLogoAssets.ts'
import { removeAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import { clearMediaMarkImage } from '../project/projectMediaMark.ts'
import { clearRatingBadgeImage } from '../project/projectRatingBadge.ts'
import { clearPlatformMarkImage, updatePlatformMarkToggle } from '../project/projectPlatformMarks.ts'
import { createDefaultProjectTechnicalMarkAsset, removeTechnicalMarkAsset, updateTechnicalMarkToggle } from '../project/projectTechnicalMarks.ts'
import { captureDiscRemainderWithOwnedBackground, replaceCapturedDiscBackground, replaceCapturedDiscPrintedText,
  type CommittedDiscProject } from './canonicalProject.ts'

// Resolve full identities against the checked head, never an old card index.
// Source files, Steam defaults and shared game metadata are not edit targets.
export function deleteDiscPreviewItem(project: CommittedDiscProject, id: string): CommittedDiscProject | undefined {
  const matches = (...parts: string[]) => id === createPreviewEditableElementId('disc', ...parts)
  const { background, ...rest } = project
  if (matches('background') && background.asset && background.enabled !== false) {
    return replaceCapturedDiscBackground(project, {
      ...background, enabled: false, asset: null, imageSize: null, imageSource: null,
    })
  }
  const template = readSavedDiscTemplate(project.template).selectedDiscTemplate
  const owner = readDiscUserPresetOwners(project, template)
  const text = DISC_TEXT_KEYS.find(key => id === createDiscTextPreviewEditableElementId(key))
  if (text && owner.discTextSettings[text]) {
    const empty = replaceCapturedDiscPrintedText(project, { kind: 'text-content', key: text, value: '', html: null,
      source: text === 'customNote' ? undefined : 'manual', completeSlot: false })
    return replaceCapturedDiscPrintedText(empty, { kind: 'text-visibility', key: text, enabled: false, completeSlot: false })
  }
  const change = (fields: Partial<typeof rest>) => captureDiscRemainderWithOwnedBackground({ ...rest, ...fields }, project)
  const title = owner.projectTitleArtwork
  if (matches('title-artwork') && title.layout.enabled && title.imageDataUrl)
    return change({ titleArtwork: clearTitleArtworkImage(title, template, owner.steamLogoPlacement) })
  const art = owner.projectAdditionalArtwork
  const item = art.elements.find(element => matches('additional-artwork', element.id) && element.layout.enabled)
  if (item && art.enabled) {
    const next = removeAdditionalArtworkElement(art, item.id)
    return change({ additionalArtwork: { ...next, enabled: next.elements.length > 0 } })
  }
  const logos = owner.projectLogoAssets
  for (const kind of ['developer', 'publisher'] as const) {
    const layout = kind === 'developer' ? 'developerLogoLayout' : 'publisherLogoLayout'
    if (matches('logo', kind) && logos[layout].enabled)
      return change({ logoAssets: { ...clearLogoAsset(logos, kind), [layout]: { ...logos[layout], enabled: false } } })
    const repeats = kind === 'developer' ? logos.additionalDeveloperLogos : logos.additionalPublisherLogos
    const extra = repeats.find(entry => matches('logo', kind, entry.id) && entry.layout.enabled)
    if (extra) return change({ logoAssets: removeAdditionalLogoAsset(logos, kind, extra.id) })
  }
  const badge = owner.projectRatingBadge
  if (matches('rating-badge', 'primary') && badge.layout.enabled)
    return change({ ratingBadge: { ...clearRatingBadgeImage(badge), layout: { ...badge.layout, enabled: false } } })
  if (matches('rating-badge', 'usk') && badge.uskBadge.layout.enabled)
    return change({ ratingBadge: { ...badge, uskBadge: { ...badge.uskBadge, layout: { ...badge.uskBadge.layout, enabled: false } } } })
  const media = owner.projectMediaMark
  if (matches('media-mark') && media.layout.enabled)
    return change({ mediaMark: { ...clearMediaMarkImage(media), layout: { ...media.layout, enabled: false } } })
  const platform = owner.projectPlatformMarks
  for (const key of platform.values) {
    if (matches('platform-mark', key))
      return change({ platformMarks: updatePlatformMarkToggle(clearPlatformMarkImage(platform, key), key, false, template) })
  }
  const tech = owner.projectTechnicalMarks
  for (const key of tech.values) {
    const repeats = tech.additionalAssets?.[key] ?? []
    const extra = repeats.find(entry => entry.id && matches('technical-mark', entry.id) && entry.layout.enabled)
    if (extra?.id) return change({ technicalMarks: removeTechnicalMarkAsset(tech, key, extra.id) })
    if (matches('technical-mark', key)) {
      // Deselecting a type hides every sibling. Keep it selected while repeats exist.
      const next = repeats.length ? tech : updateTechnicalMarkToggle(tech, key, false, template)
      const empty = createDefaultProjectTechnicalMarkAsset(key, template)
      const cleared = { ...empty, layout: { ...empty.layout, enabled: false } }
      return change({ technicalMarks: { ...next, assets: { ...next.assets, [key]: cleared } } })
    }
  }
}
