import type { DiscMetadataSuggestionsEdit } from '../lifecycle/canonicalProject.ts'
import type { LegalTextCandidate, RatingBoardCandidate } from '../steam/steamMetadataCandidates.ts'
import { getDiscTextContent, isCurvedCopyrightDiscTextLayout, updateDiscTextMode,
  type DiscTextKey, type DiscTextHtmlSources, type DiscTextLayoutSettings, type DiscTextSettings,
  type SteamLogoPlacement } from '../discText/index.ts'
import { planSteamImportedDiscTextValues, resolveDiscTextMetadataState,
  type DiscTextMetadataState } from '../discText/metadataStateTransitions.ts'
import { areDiscTextRenderableContentsMeasurementEquivalent, getDiscTextRenderableContent } from '../discText/renderableContent.ts'
import type { DiscTextStyleSettings } from '../discText/styles.ts'
import { DISC_GUIDED_COMPLETION_SLOT_IDS as slots, isDiscGuidedPlatformMarksOwnerSatisfied,
  isDiscGuidedRatingBadgeOwnerSatisfied, isDiscGuidedTextOwnerSatisfied,
  isDiscGuidedTitleArtworkOwnerSatisfied } from '../guidedPresets/discGuidedCompletion.ts'
import { clampProjectRatingBadgeToSafeZone, clampStraightDiscTextLayoutToSafeZone } from '../layout/discElementSafeZone.ts'
import type { DiscSteamImportAfterState } from '../lifecycle/discSteamOperation.ts'
import { preserveDiscPlatformMarkPlacements, preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'
import type { ActiveDiscPresetState } from '../presets/discPresetTargetedApplication.ts'
import type { ProjectMetadata, ProjectPlatformMarks, ProjectRatingBadge, ProjectTitleArtwork } from '../project/projectTypes.ts'
import type { DiscTemplate } from '../types/template.ts'
import { createSteamMetadataCandidateFields, type SteamImportMetadataPlan } from './appSteamImportPlan.ts'
import { shouldApplySteamPlatformMarksEligibilityChange, type PreparedSteamDiscVisualImport } from './appSteamDiscVisualImport.ts'
import { applyActiveDiscPresetToTitleArtworkState, applyActiveDiscPresetToRatingBadgeState,
  isActiveDiscPresetPointFitImpossible } from './appActiveDiscPresetPointOwners.ts'
import { applyActiveDiscPresetToPlatformMarkState, isActiveDiscPresetPlatformFitImpossible } from './appActiveDiscPresetPlatformMarks.ts'
import { applyActiveDiscPresetToLegalTextState, isActiveDiscPresetLegalFitImpossible } from './appActiveDiscPresetLegalText.ts'
import { applyActiveDiscPresetToTitleTextState, isActiveDiscPresetTitleFitImpossible } from './appActiveDiscPresetTitleText.ts'
import { getNextActiveDiscPresetStateForTargetedApplication } from '../hooks/useActiveDiscPreset.ts'

type RenderedOwners = DiscTextMetadataState & Readonly<{
  metadata: ProjectMetadata
  titleArtwork: ProjectTitleArtwork
  ratingBadge: ProjectRatingBadge
  platformMarks: ProjectPlatformMarks
  discTextLayout: DiscTextLayoutSettings
  discTextSettings: DiscTextSettings
  discTextHtmlSources: DiscTextHtmlSources
  discTextStyles: DiscTextStyleSettings
}>

const placementKeys = ['title', 'appId', 'developer', 'publisher', 'copyright'] as const
type ResolvedPresetUpdate = Parameters<typeof getNextActiveDiscPresetStateForTargetedApplication>[0]['application']

function planSuggestedRatingBadge(currentBadge: ProjectRatingBadge, previousMetadata: ProjectMetadata,
  metadata: ProjectMetadata, enabled: boolean, selectedDiscTemplate: DiscTemplate, presetState: ActiveDiscPresetState | null) {
  let badge = clampProjectRatingBadgeToSafeZone({
    ...currentBadge, layout: { ...currentBadge.layout, enabled },
  }, selectedDiscTemplate, enabled ? metadata : previousMetadata)
  if (enabled) {
    const fit = applyActiveDiscPresetToRatingBadgeState({ presetState, selectedDiscTemplate, ratingBadge: badge, metadata })
    presetState = getNextActiveDiscPresetStateForTargetedApplication({ currentPresetState: presetState, application: fit.application })
    badge = isActiveDiscPresetPointFitImpossible(fit.application, 'rating.primary')
      ? { ...badge, layout: preserveDiscPointOwnerPlacement(badge.layout, currentBadge.layout) }
      : fit.ratingBadge
  }
  return { badge, presetState }
}

export function planDiscMetadataSuggestions(
  current: Omit<RenderedOwners, 'titleArtwork' | 'platformMarks'>,
  rating: RatingBoardCandidate | null, legal: LegalTextCandidate | null,
  selectedDiscTemplate: DiscTemplate, steamLogoPlacement: SteamLogoPlacement, presetState: ActiveDiscPresetState | null,
) {
  const metadata = { ...current.metadata, ...createSteamMetadataCandidateFields({ ratingCandidate: rating, legalCandidate: legal }) }
  const ratingPlan = rating && planSuggestedRatingBadge(current.ratingBadge, current.metadata, metadata,
    rating.applyKind !== 'none' && rating.ratingSystem !== 'none', selectedDiscTemplate, presetState)
  if (ratingPlan) presetState = ratingPlan.presetState
  let legalEdit: DiscMetadataSuggestionsEdit['legal']
  if (legal) {
    const curved = updateDiscTextMode(current.discTextLayout, 'copyright', 'curved', steamLogoPlacement, selectedDiscTemplate).copyright
    const content = getDiscTextRenderableContent({ key: 'copyright', fallbackText: legal.text, htmlSources: current.discTextHtmlSources })
    const fit = applyActiveDiscPresetToLegalTextState({ presetState, selectedDiscTemplate, legalText: {
      key: 'copyright', enabled: true, content, layout: curved, style: current.discTextStyles.copyright, template: selectedDiscTemplate,
    } })
    presetState = getNextActiveDiscPresetStateForTargetedApplication({ currentPresetState: presetState, application: fit.application })
    const completeSlot = isDiscGuidedTextOwnerSatisfied({ metadata, discText: {
      settings: { ...current.discTextSettings, copyright: true }, values: current.discTextValues,
      valueSources: { ...current.discTextValueSources, copyright: 'metadata' },
      titleValue: current.discTextTitleValue, htmlSources: current.discTextHtmlSources,
    } }, 'copyright')
    legalEdit = { text: legal.text, layout: isActiveDiscPresetLegalFitImpossible(fit.application) ? curved : fit.legalText.layout, completeSlot }
  }
  const badge = ratingPlan?.badge
  const edit: DiscMetadataSuggestionsEdit = {
    kind: 'metadata-suggestions',
    ...(badge && { rating: { system: metadata.ratingSystem, value: metadata.ratingValue,
      layout: badge.layout, uskLayout: badge.uskBadge.layout, completeSlot: isDiscGuidedRatingBadgeOwnerSatisfied(metadata, badge) } }),
    ...(legalEdit && { legal: legalEdit }),
  }
  return { edit, metadata, badge, presetState }
}

/** Project the existing import policies without touching editor refs. The
 * result is a closed operation input, not a second editable project. */
export function planDiscSteamDocumentImport(
  prepared: PreparedSteamDiscVisualImport,
  metadataPlan: SteamImportMetadataPlan,
  current: RenderedOwners,
  selectedDiscTemplate: DiscTemplate,
  steamLogoPlacement: SteamLogoPlacement,
  activePresetState: ActiveDiscPresetState | null,
) {
  const metadata = prepared.nextProjectMetadata
  let presetState = activePresetState
  const record = (application: ResolvedPresetUpdate) => {
    presetState = getNextActiveDiscPresetStateForTargetedApplication({ currentPresetState: presetState, application })
  }
  let titleArtwork = prepared.titleArtwork.titleArtwork
  let titleArtworkStatusMessage = prepared.titleArtwork.statusMessage
  if (prepared.titleArtwork.status === 'seeded' && current.discTextSettings.title && !current.titleArtwork.layout.enabled) {
    titleArtwork = { ...titleArtwork, layout: { ...titleArtwork.layout, enabled: false } }
    titleArtworkStatusMessage = 'Kept your title text. The Steam logo is available under Game Title.'
  } else if (prepared.titleArtwork.placementRefitRequired) {
    const fitted = applyActiveDiscPresetToTitleArtworkState({ presetState, selectedDiscTemplate, titleArtwork })
    record(fitted.application)
    titleArtwork = isActiveDiscPresetPointFitImpossible(fitted.application, 'game-title.artwork')
      ? { ...titleArtwork, layout: preserveDiscPointOwnerPlacement(titleArtwork.layout, current.titleArtwork.layout) }
      : fitted.titleArtwork
  }
  let platformMarks: ProjectPlatformMarks | undefined
  if (shouldApplySteamPlatformMarksEligibilityChange(prepared.platform.status)) {
    const fit = applyActiveDiscPresetToPlatformMarkState({
      presetState, selectedDiscTemplate, platformMarks: prepared.platform.platformMarks,
    })
    record(fit.application)
    platformMarks = isActiveDiscPresetPlatformFitImpossible(fit.application)
      ? preserveDiscPlatformMarkPlacements(prepared.platform.platformMarks, current.platformMarks, selectedDiscTemplate)
      : fit.platformMarks
  }

  // Imported metadata can change without replacing the authored copy printed on this Disc.
  const authoredLegal = current.discTextValueSources.copyright === 'manual' || !!current.discTextHtmlSources.copyright?.trim()
  const autoLegalCandidate = authoredLegal ? null : metadataPlan.autoLegalCandidate
  const resetLegal = !authoredLegal && metadataPlan.shouldResetGameScopedLegal
  const useMetadataCopyright = !authoredLegal && prepared.useMetadataCopyright
  const copyrightEnabled = autoLegalCandidate ? true
    : resetLegal ? false : current.discTextSettings.copyright
  const text = planSteamImportedDiscTextValues(prepared.importedGame.appId, metadata, current,
    useMetadataCopyright || !!autoLegalCandidate)
  const previousText = resolveDiscTextMetadataState(current.metadata, current)
  const resolveContent = (resolution: typeof text, key: DiscTextKey) =>
    getDiscTextRenderableContent({ key, htmlSources: current.discTextHtmlSources,
      fallbackText: getDiscTextContent(key, resolution.metadataBoundDiscTextValues, resolution.resolvedDiscTextTitle) })
  const textPlacement = autoLegalCandidate
    ? updateDiscTextMode(current.discTextLayout, 'copyright', 'curved', steamLogoPlacement, selectedDiscTemplate)
    : current.discTextLayout
  const layout: NonNullable<NonNullable<DiscSteamImportAfterState['text']>['layout']> = Object.fromEntries(
    placementKeys.flatMap(key => {
      if (text.discTextValueSources[key] === 'manual' || (key === 'copyright' && authoredLegal)) return []
      const content = resolveContent(text, key)
      const original = textPlacement[key]
      const clamped = isCurvedCopyrightDiscTextLayout(key, original) ? original
        : clampStraightDiscTextLayoutToSafeZone(key, original, selectedDiscTemplate, content.plainText,
          undefined, current.discTextStyles)
      const changed = !areDiscTextRenderableContentsMeasurementEquivalent(resolveContent(previousText, key), content)
      const input = { content, layout: clamped, style: current.discTextStyles[key], template: selectedDiscTemplate }
      if (key === 'title' && changed) {
        const fit = applyActiveDiscPresetToTitleTextState({ presetState, selectedDiscTemplate,
          titleText: { ...input, key, enabled: current.discTextSettings.title } })
        record(fit.application)
        return [[key, isActiveDiscPresetTitleFitImpossible(fit.application) ? original : fit.titleText.layout]]
      }
      if (key === 'copyright' && (changed || !!autoLegalCandidate || resetLegal)) {
        const fit = applyActiveDiscPresetToLegalTextState({ presetState, selectedDiscTemplate,
          legalText: { ...input, key, enabled: copyrightEnabled } })
        record(fit.application)
        return [[key, isActiveDiscPresetLegalFitImpossible(fit.application) ? original : fit.legalText.layout]]
      }
      return [[key, clamped]]
    }),
  )
  let badge: ProjectRatingBadge | undefined
  if (metadataPlan.autoRatingCandidate || metadataPlan.shouldResetGameScopedRating) {
    const enabled = !!metadataPlan.autoRatingCandidate &&
      metadataPlan.autoRatingCandidate.applyKind !== 'none' && metadata.ratingSystem !== 'none'
    const suggestion = planSuggestedRatingBadge(current.ratingBadge, current.metadata, metadata, enabled, selectedDiscTemplate, presetState)
    badge = suggestion.badge
    presetState = suggestion.presetState
  }

  const guidedText = { metadata, discText: {
    settings: { ...current.discTextSettings, copyright: copyrightEnabled },
    values: text.discTextValues, valueSources: text.discTextValueSources,
    titleValue: current.discTextTitleValue, htmlSources: current.discTextHtmlSources,
  } }
  const completed: NonNullable<DiscSteamImportAfterState['completedGuidedSlots']>[number][] = []
  if (isDiscGuidedTitleArtworkOwnerSatisfied(titleArtwork) || isDiscGuidedTextOwnerSatisfied(guidedText, 'title')) completed.push(slots.gameTitle)
  if (platformMarks && isDiscGuidedPlatformMarksOwnerSatisfied(platformMarks)) completed.push(slots.operatingSystemMarks)
  if (autoLegalCandidate && isDiscGuidedTextOwnerSatisfied(guidedText, 'copyright')) completed.push(slots.legalText)
  if (badge && isDiscGuidedRatingBadgeOwnerSatisfied(metadata, badge)) completed.push(slots.ratingBadge)
  const { title, steamAppId, developer, publisher, releaseDate, copyrightText, ratingSystem, ratingValue } = metadata
  const after: DiscSteamImportAfterState = {
    title: prepared.importedGame.title,
    game: { manualTitle: prepared.importedGame.title, selectedSteamGame: prepared.importedGame },
    metadata: { title, steamAppId, developer, publisher, releaseDate, copyrightText, ratingSystem, ratingValue },
    titleArtwork,
    ...(platformMarks && { platformMarks }),
    ...(badge && { ratingLayout: badge.layout, uskRatingLayout: badge.uskBadge.layout }),
    text: {
      ...(current.discTextValueSources.appId !== 'manual' && { appId: text.discTextValues.appId }),
      ...(useMetadataCopyright && { copyright: text.discTextValues.copyright }),
      ...(useMetadataCopyright || autoLegalCandidate
        ? { copyrightSource: text.discTextValueSources.copyright } : {}),
      copyrightEnabled, layout,
    },
    completedGuidedSlots: completed,
  }
  return { after, presetState, titleArtworkStatusMessage, autoLegalCandidate, titleArtwork, platformMarks, badge, text, layout, copyrightEnabled }
}
