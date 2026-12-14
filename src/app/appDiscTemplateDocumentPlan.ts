import {
  clampMediaMarkLayoutToSafeZone, clampProjectAdditionalArtworkToSafeZone,
  clampProjectLogoAssetsToSafeZone, clampProjectPlatformMarksToSafeZone,
  clampProjectRatingBadgeToSafeZone, clampProjectTechnicalMarksToSafeZone,
  clampProjectTitleArtworkToSafeZone,
} from '../layout/discElementSafeZone.ts'
import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { getDiscTextLabel } from '../discText/index.ts'
import { createDefaultProjectPlatformMarkAsset, getPlatformMarkLabel } from '../project/projectPlatformMarks.ts'
import { createDefaultProjectTechnicalMarkAsset, getTechnicalMarkLabel } from '../project/projectTechnicalMarks.ts'
import type { DiscTextLayoutSettings } from '../discText/types.ts'
import type {
  ProjectAdditionalArtwork, ProjectLogoAssets, ProjectMediaMark, ProjectMetadata, ProjectPlatformMarks,
  ProjectRatingBadge, ProjectTechnicalMarks, ProjectTitleArtwork,
} from '../project/projectTypes.ts'
import { getSelectedDiscTemplate, type DiscTemplateState } from '../templates/discTemplateStateModel.ts'
import type { DiscTemplate } from '../types/template.ts'

type Foreground = Readonly<{
  titleArtwork: ProjectTitleArtwork
  additionalArtwork: ProjectAdditionalArtwork
  logoAssets: ProjectLogoAssets
  ratingBadge: ProjectRatingBadge
  mediaMark: ProjectMediaMark
  platformMarks: ProjectPlatformMarks
  technicalMarks: ProjectTechnicalMarks
  discTextLayout: DiscTextLayoutSettings
}>

/** Apply exactly the existing owner placement policies against one template and
 * one rendered source. No setter runs during preparation. */
export function planDiscTemplateDocumentEdit(
  next: DiscTemplateState,
  state: Foreground & Readonly<{ metadata: ProjectMetadata }>,
  clampText: (layout: DiscTextLayoutSettings, template: DiscTemplate) => DiscTextLayoutSettings,
) {
  const template = getSelectedDiscTemplate(next)
  const layout = clampMediaMarkLayoutToSafeZone(state.mediaMark, template)
  const fields = {
    template: { type: 'disc' as const, variant: next.selectedDiscTemplateId,
        customDimensions: next.selectedDiscTemplateId === 'custom' ? next.customDiscTemplate : null },
    titleArtwork: clampProjectTitleArtworkToSafeZone(state.titleArtwork, template),
    additionalArtwork: clampProjectAdditionalArtworkToSafeZone(state.additionalArtwork, template),
    logoAssets: clampProjectLogoAssetsToSafeZone(state.logoAssets, template),
    ratingBadge: clampProjectRatingBadgeToSafeZone(state.ratingBadge, template, state.metadata),
    mediaMark: { ...state.mediaMark, layout },
    platformMarks: clampProjectPlatformMarksToSafeZone(state.platformMarks, template),
    technicalMarks: clampProjectTechnicalMarksToSafeZone(state.technicalMarks, template),
    discTextLayout: clampText(state.discTextLayout, template),
  }
  return { template, fields, moved: movedPlacements(state, fields) }
}

type Position = Readonly<{ x: number; y: number; enabled?: boolean }>

function movedPlacements(before: Foreground, after: Foreground) {
  const moved: string[] = []
  function compare(label: string, previous: Position, next: Position) {
    if (previous.x !== next.x || previous.y !== next.y) {
      moved.push(previous.enabled === false ? label + ' (hidden)' : label)
    }
  }
  compare('Title artwork', before.titleArtwork.layout, after.titleArtwork.layout)
  before.additionalArtwork.elements.forEach((item, index) =>
    compare(item.label || 'Additional artwork', item.layout, after.additionalArtwork.elements[index].layout))
  compare('Developer logo', before.logoAssets.developerLogoLayout, after.logoAssets.developerLogoLayout)
  compare('Publisher logo', before.logoAssets.publisherLogoLayout, after.logoAssets.publisherLogoLayout)
  for (const group of ['additionalDeveloperLogos', 'additionalPublisherLogos'] as const) {
    before.logoAssets[group].forEach((item, index) =>
      compare(item.label || 'Additional logo', item.layout, after.logoAssets[group][index].layout))
  }
  compare('Rating badge', before.ratingBadge.layout, after.ratingBadge.layout)
  compare('USK badge', before.ratingBadge.uskBadge.layout, after.ratingBadge.uskBadge.layout)
  compare('Media mark', before.mediaMark.layout, after.mediaMark.layout)
  for (const key of before.platformMarks.values) {
    const previous = before.platformMarks.assets[key] ?? createDefaultProjectPlatformMarkAsset(key)
    compare(getPlatformMarkLabel(key), previous.layout, after.platformMarks.assets[key]!.layout)
  }
  for (const key of before.technicalMarks.values) {
    const previous = before.technicalMarks.assets[key] ?? createDefaultProjectTechnicalMarkAsset(key)
    compare(previous.label || getTechnicalMarkLabel(key), previous.layout, after.technicalMarks.assets[key]!.layout)
  }
  for (const [key, items] of Object.entries(before.technicalMarks.additionalAssets ?? {})) {
    const next = after.technicalMarks.additionalAssets?.[key as keyof typeof before.technicalMarks.assets]
    items.forEach((item, index) => compare(item.label || 'Additional technical mark', item.layout, next![index].layout))
  }
  for (const key of DISC_TEXT_KEYS) compare(getDiscTextLabel(key), before.discTextLayout[key], after.discTextLayout[key])
  return moved
}
