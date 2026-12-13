import type {
  ProjectCaseInsertTextBlock,
  ProjectCaseInsertTextList,
  ProjectJewelCaseState,
} from '../project/projectTypes.ts'
import type { SteamImportedGame } from '../steam/steamApi.ts'
import { getCaseInsertTemplatePaneLabel } from './templateSurfaces.ts'
import { getEditorNavigationRoleSurface } from '../editor/editorNavigationShell.ts'
import {
  getImportedTrayTextLayout,
} from './defaultImportLayouts.ts'
import {
  createBackCoverFeatureBullets, createFittedSteamBackCoverCopy, getImportedDescription, getImportedFeatureItems,
  normalizeSteamBackCoverText,
  type BackCoverDescriptionVariantId,
} from './backCoverCopyFit.ts'

type SteamBackCoverImportOptions = {
  descriptionVariant?: BackCoverDescriptionVariantId
  legalText?: string
  replaceExisting?: boolean
  previousGame?: SteamImportedGame | null
  enableImportedText?: boolean
}

const TRAY_DESCRIPTION_ID = 'tray-description'
const TRAY_MINIMUM_REQUIREMENTS_ID = 'tray-minimum-requirements'
const TRAY_RECOMMENDED_REQUIREMENTS_ID = 'tray-recommended-requirements'
const TRAY_COPYRIGHT_TEXT_IDS = new Set([
  'tray-copyright-text',
  'tray-legal-text',
])
const TRAY_FEATURE_BULLETS_ID = 'tray-feature-bullets'

/** Describes the accepted after-state; never enables text or changes copy. */
export function getSteamBackCoverImportStatus(caseInsert: ProjectJewelCaseState) {
  const tray = caseInsert.templates.tray
  const surface = getEditorNavigationRoleSurface('back')
  const groups = [
    { role: 'game-description-text', targets: tray.textBlocks.filter(({ id }) => id === TRAY_DESCRIPTION_ID) },
    { role: 'feature-bullets-callouts', targets: tray.textLists.filter(({ id }) => id === TRAY_FEATURE_BULLETS_ID) },
    { role: 'system-requirements', targets: tray.textBlocks.filter(({ id }) =>
      id === TRAY_MINIMUM_REQUIREMENTS_ID || id === TRAY_RECOMMENDED_REQUIREMENTS_ID) },
    { role: 'legal-info', targets: tray.textBlocks.filter(({ id }) => TRAY_COPYRIGHT_TEXT_IDS.has(id)) },
  ]
  let enabled = 0
  let hidden = 0
  const hiddenSections: string[] = []
  for (const group of groups) {
    const available = group.targets.filter((target) => (target.source === 'steam' || target.source === 'steam-selected') && hasCaseInsertTextValue(target))
    enabled += available.filter((target) => target.enabled).length
    const hiddenCount = available.filter((target) => !target.enabled).length
    hidden += hiddenCount
    if (hiddenCount > 0) {
      const section = surface.roleSections.find(({ id }) => id === group.role)
      if (section) hiddenSections.push(section.label)
    }
  }
  if (enabled + hidden === 0) {
    return 'No non-empty Steam back-cover text is available. Text visibility settings were preserved.'
  }
  const summary = `Steam back-cover text: ${enabled} enabled, ${hidden} hidden.`
  return hidden > 0
    ? `${summary} Choose ${getCaseInsertTemplatePaneLabel('tray')} in Template, then ${surface.label}. Enable text under ${hiddenSections.join(', ')}.`
    : `${summary} Existing visibility settings were preserved.`
}

type SteamTextTarget = { source?: string; value?: string; items?: string[] }

function hasCaseInsertTextValue(current: SteamTextTarget) {
  return current.value
    ? current.value.trim().length > 0
    : current.items
      ? current.items.some((item) => item.trim())
      : false
}

function preserveReviewedCopy(target: SteamTextTarget, differentGame: boolean, preserveEmpty = false) {
  return (target.source === 'manual' && (preserveEmpty || hasCaseInsertTextValue(target))) ||
    (target.source === 'steam-selected' && !differentGame)
}

function shouldApplySteamValue(
  current: SteamTextTarget,
  replaceExisting: boolean,
) {
  return replaceExisting ||
    current.source === 'steam' ||
    !hasCaseInsertTextValue(current)
}

function shouldApplySteamDefaultLayout(
  current: SteamTextTarget,
  replaceExisting: boolean,
) {
  return replaceExisting || !hasCaseInsertTextValue(current)
}

function withSteamDefaultTextBlockLayout(
  textBlock: ProjectCaseInsertTextBlock,
  singleRequirementsColumn: boolean,
): ProjectCaseInsertTextBlock {
  const config = getImportedTrayTextLayout(textBlock.id, singleRequirementsColumn)

  if (!config) {
    return textBlock
  }

  return {
    ...textBlock,
    align: config.align ?? textBlock.align,
    layout: {
      ...textBlock.layout,
      ...config.layout,
    },
  }
}

function withSteamDefaultTextListLayout(
  textList: ProjectCaseInsertTextList,
): ProjectCaseInsertTextList {
  const config = getImportedTrayTextLayout(textList.id)

  if (!config) {
    return textList
  }

  return {
    ...textList,
    layout: {
      ...textList.layout,
      ...config.layout,
    },
  }
}

function updateSteamTextBlock(
  textBlock: ProjectCaseInsertTextBlock,
  value: string,
  replaceExisting: boolean,
  enableImportedText: boolean,
  singleRequirementsColumn = false,
): ProjectCaseInsertTextBlock {
  if (!shouldApplySteamValue(textBlock, replaceExisting)) {
    return textBlock
  }

  const updatedTextBlock: ProjectCaseInsertTextBlock = {
    ...textBlock,
    enabled: enableImportedText ? value.trim().length > 0 : textBlock.enabled,
    value,
    source: 'steam',
  }

  return shouldApplySteamDefaultLayout(textBlock, replaceExisting)
    ? withSteamDefaultTextBlockLayout(updatedTextBlock, singleRequirementsColumn)
    : updatedTextBlock
}

function updateSteamTextList(
  textList: ProjectCaseInsertTextList,
  items: string[],
  replaceExisting: boolean,
  enableImportedText: boolean,
): ProjectCaseInsertTextList {
  if (!shouldApplySteamValue(textList, replaceExisting)) {
    return textList
  }

  const updatedTextList: ProjectCaseInsertTextList = {
    ...textList,
    enabled: enableImportedText ? items.length > 0 : textList.enabled,
    items,
    source: 'steam',
  }

  return shouldApplySteamDefaultLayout(textList, replaceExisting)
    ? withSteamDefaultTextListLayout(updatedTextList)
    : updatedTextList
}

export function applySteamBackCoverImportToCaseInsert(
  caseInsert: ProjectJewelCaseState,
  importedGame: SteamImportedGame,
  options: SteamBackCoverImportOptions = {},
): ProjectJewelCaseState {
  const replaceExisting = options.replaceExisting ?? false
  const enableImportedText = options.enableImportedText ?? false
  const backCoverCopy = createFittedSteamBackCoverCopy(importedGame, {
    descriptionVariant: options.descriptionVariant,
    legalText: options.legalText,
  })
  const tray = caseInsert.templates.tray
  // A legacy project may name a game without any earlier importable copy.
  // Preserve an authored blank when that target previously had a Steam value.
  const previous = options.previousGame
  const previousDescription = previous && getImportedDescription(previous)
  const previousFeatures = previous ? getImportedFeatureItems(previous) : []
  const description = options.descriptionVariant ? backCoverCopy.description : getImportedDescription(importedGame)
  const features = getImportedFeatureItems(importedGame)
  const sameItems = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item, index) => item === b[index])

  return {
    ...caseInsert,
    templates: {
      ...caseInsert.templates,
      tray: {
        ...tray,
        textBlocks: tray.textBlocks.map((textBlock) => {
          switch (textBlock.id) {
            case TRAY_DESCRIPTION_ID:
              if (preserveReviewedCopy(textBlock, replaceExisting, !!previousDescription)) return textBlock
              if (!replaceExisting && !options.descriptionVariant && previousDescription === description &&
                  textBlock.source === 'steam' && textBlock.value) return textBlock
              return updateSteamTextBlock(
                textBlock,
                description,
                replaceExisting,
                enableImportedText,
              )
            case TRAY_MINIMUM_REQUIREMENTS_ID:
              return updateSteamTextBlock(
                textBlock,
                backCoverCopy.minimumRequirements,
                replaceExisting,
                enableImportedText,
                !backCoverCopy.recommendedRequirements && !tray.textBlocks.some(block =>
                  block.id === TRAY_RECOMMENDED_REQUIREMENTS_ID && block.source !== 'steam' && block.value.trim()),
              )
            case TRAY_RECOMMENDED_REQUIREMENTS_ID:
              return updateSteamTextBlock(
                textBlock,
                backCoverCopy.recommendedRequirements,
                replaceExisting,
                enableImportedText,
                !backCoverCopy.minimumRequirements && !tray.textBlocks.some(block =>
                  block.id === TRAY_MINIMUM_REQUIREMENTS_ID && block.source !== 'steam' && block.value.trim()),
              )
            case 'tray-copyright-text':
            case 'tray-legal-text':
              return updateSteamTextBlock(
                textBlock,
                backCoverCopy.legalText,
                replaceExisting,
                enableImportedText,
              )
            default:
              return textBlock
          }
        }),
        textLists: tray.textLists.map(textList => {
          if (textList.id !== TRAY_FEATURE_BULLETS_ID ||
              preserveReviewedCopy(textList, replaceExisting, previousFeatures.length > 0)) return textList
          if (textList.source === 'steam' && previous && previousFeatures.length && textList.items.length) {
            // Older preview edits kept the Steam tag. Compare against both import formats
            // before refreshing a populated legacy list.
            if (!sameItems(textList.items, previousFeatures) &&
                !sameItems(textList.items, createBackCoverFeatureBullets(previous))) return { ...textList, source: 'manual' }
            if (!replaceExisting && sameItems(previousFeatures, features)) return textList
          }
          return updateSteamTextList(textList, features, replaceExisting, enableImportedText)
        }),
      },
    },
  }
}

export function applyCaseLegalTextToTrayBlocks(blocks: readonly ProjectCaseInsertTextBlock[], text: string, replaceExisting = true) {
  const value = normalizeSteamBackCoverText(text)
  return blocks.map(block => TRAY_COPYRIGHT_TEXT_IDS.has(block.id)
    ? updateSteamTextBlock(block, value, replaceExisting, true)
    : block)
}

export function applyCaseInsertBackCoverLegalText(
  caseInsert: ProjectJewelCaseState,
  legalText: string,
  options: { replaceExisting?: boolean } = {},
) {
  const tray = caseInsert.templates.tray
  return {
    ...caseInsert,
    templates: {
      ...caseInsert.templates,
      tray: {
        ...tray,
        textBlocks: applyCaseLegalTextToTrayBlocks(tray.textBlocks, legalText, options.replaceExisting),
      },
    },
  }
}
