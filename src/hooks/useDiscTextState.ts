import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import { useContext, useMemo, useState } from 'react'
import { unstable_batchedUpdates } from 'react-dom'
import { applyDiscEditorDocumentEdit } from '../app/appDiscEditorDocumentCommand.ts'
import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { InteractionPerformanceContext } from '../diagnostics/InteractionPerformanceContext.ts'
import { observeInteraction } from '../diagnostics/interactionPerformanceObserver.ts'
import {
  completeDiscGuidedSlotWhenSatisfied,
  DISC_GUIDED_COMPLETION_SLOT_IDS,
  ignoreDiscGuidedSlotCompletion,
  isDiscGuidedTextOwnerSatisfied,
  type DiscGuidedSlotCompletionHandler,
} from '../guidedPresets/discGuidedCompletion.ts'
import { applyDiscTextLayoutPreset, getDiscTextLayoutPresetsForKey } from '../layout/presets.ts'
import { createDiscTextContentSelector } from '../discText/committedContent.ts'
import type { DiscTemplate } from '../types/template'
import {
  clampStraightDiscTextLayoutToSafeZone,
} from '../layout/discElementSafeZone'
import {
  createDefaultDiscTextValueSources,
  finalizeDiscTextInlineDraftValue,
  getDiscTextKeysForProjectMetadataField,
  isMetadataBoundDiscTextKey,
  updateDiscTextInlineDraftValue,
  updateDiscTextInputValue,
  type DiscTextInputUpdate,
  type DiscTextValueSources,
  type MetadataBoundDiscTextKey,
} from '../project/metadataDiscText'
import type { ProjectMetadata } from '../project/projectTypes'
import {
  normalizeProjectDiscNumberArtwork,
  type DiscNumberArtworkMode,
  type DiscNumberBadgeSet,
} from '../discText/discNumberArtwork'
import {
  DISC_TEXT_KEYS,
  DEFAULT_DISC_TEXT_SETTINGS,
  createDefaultDiscTextLayout,
  getDiscTextContent,
  getDiscTextHtmlSource,
  resetDiscTextLayout,
  isCurvedCopyrightDiscTextLayout,
  isDiscTextHtmlEnabled,
  setDiscTextHtmlEnabled,
  setDiscTextHtmlSource,
  updateDiscTextAlignment,
  updateDiscTextArcSide,
  updateDiscTextLayoutForSteamLogoPlacement,
  updateDiscTextLayoutField,
  updateDiscTextVisualAvoidance,
  updateDiscTextMode,
  updateDiscTextSetting,
  type DiscTextAlignment,
  type DiscTextArcSide,
  type DiscTextKey,
  type DiscTextLayoutNumericField,
  type DiscTextLayoutSettings,
  type DiscTextHtmlSources,
  type DiscTextMode,
  type DiscTextSettings,
  type DiscTextValues,
  type SteamLogoPlacement,
} from '../discText/index'
import {
  areDiscPresetFitStylesEquivalent,
  areDiscTextStylesMeasurementEquivalent,
  type DiscTextStyle,
  type DiscTextStyleField,
  type DiscTextStyleSettings,
  type DiscTextStyleValue,
} from '../discText/styles'
import {
  applyDiscTextStylePresetTransition,
  resetDiscTextStyleTransition,
  updateDiscTextStyleFieldTransition,
} from '../discText/styleStateTransitions'
import {
  parseHtmlText,
  type TextContentMode,
} from '../text/htmlText'
import {
  areDiscTextRenderableContentsMeasurementEquivalent,
  getDiscTextRenderableContent,
  type DiscTextRenderableContent,
} from '../discText/renderableContent.ts'
import {
  applyRichTextPlainTextMutation,
  type PlainTextSelectionRange,
  type RichTextListKeyboardCommand,
} from '../text/richTextCommands'
import {
  applyDiscTextRichTextCommandToSource,
  applyDiscTextRichTextKeyboardCommandToSource,
  createDiscTextRichTextSource,
  getDiscTextInlineStorageValue,
  getDiscTextRichTextCommandStateFromSource,
  type DiscTextRichTextCommand,
  type DiscTextRichTextCommandState,
} from '../discText/textStateTransitions'
import {
  resolveDiscTextMetadataState,
  restoreDiscTextMetadataValueTransition,
  type DiscTextMetadataResolution,
  type DiscTextMetadataState,
} from '../discText/metadataStateTransitions'

type UseDiscTextStateOptions = {
  projectMetadata: ProjectMetadata
  selectedDiscTemplate: DiscTemplate
  steamLogoPlacement: SteamLogoPlacement
  applyActivePresetTitlePlacement?: (
    input: DiscTitlePresetPlacementInput,
  ) => DiscTextLayoutSettings['title'] | null
  applyActivePresetLegalPlacement?: (
    input: DiscLegalPresetPlacementInput,
  ) => DiscTextLayoutSettings['copyright'] | null
  finishOtherGesture?: () => boolean
  onDiscGuidedSlotCompleted?: DiscGuidedSlotCompletionHandler
}

export type DiscTitlePresetPlacementInput = Readonly<{
  enabled: boolean
  content: DiscTextRenderableContent
  layout: DiscTextLayoutSettings['title']
  style: DiscTextStyleSettings['title']
  template: DiscTemplate
}>

export type DiscLegalPresetPlacementInput = Readonly<{
  enabled: boolean
  content: DiscTextRenderableContent
  layout: DiscTextLayoutSettings['copyright']
  style: DiscTextStyleSettings['copyright']
  template: DiscTemplate
}>

type DiscTextStateSnapshot = {
  discTextSettings: DiscTextSettings
  discTextValueSources: DiscTextValueSources
  discTextLayout: DiscTextLayoutSettings
}

type DiscTextResolutionInput = Partial<DiscTextMetadataState>

type DiscTextInlineDoneCommit = {
  sourceMode?: boolean
  value: string
}

export function useDiscTextState({
  projectMetadata,
  selectedDiscTemplate,
  steamLogoPlacement,
  applyActivePresetTitlePlacement = ({ layout }) => layout,
  applyActivePresetLegalPlacement = ({ layout }) => layout,
  finishOtherGesture,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseDiscTextStateOptions) {
  const [discTextSettings, setDiscTextSettings] = useState<DiscTextSettings>(
    DEFAULT_DISC_TEXT_SETTINGS,
  )
  const [discTextValueSources, setDiscTextValueSources] = useState<DiscTextValueSources>(() =>
    createDefaultDiscTextValueSources(),
  )
  const [discTextLayout, setDiscTextLayout] = useState<DiscTextLayoutSettings>(() =>
    createDefaultDiscTextLayout(steamLogoPlacement, selectedDiscTemplate),
  )
  const [selectedDiscTextKey, setSelectedDiscTextKey] =
    useState<DiscTextKey | null>(null)
  const interactionObserver = useContext(InteractionPerformanceContext)
  const textField = useDiscDocumentField('discText')
  const renderedSession = textField.readSession()
  const selectContent = useMemo(createDiscTextContentSelector, [])
  const readContent = () => {
    const session = textField.readSession()
    return selectContent(session?.project.discText, session?.project.game.selectedSteamGame?.appId)
  }
  const { values: discTextValues, titleValue: discTextTitleValue, htmlSources: discTextHtmlSources, styles: discTextStyles } =
    selectContent(textField.value, renderedSession?.project.game.selectedSteamGame?.appId)
  const { controller: appearanceDraft, value: visibleAppearance } = useDiscContinuousDraft<{
    layout: DiscTextLayoutSettings
    styles: DiscTextStyleSettings
  }>('text')
  const numberArtwork = useDiscDocumentField('discNumberArtwork')
  const projectDiscNumberArtwork = useMemo(() => normalizeProjectDiscNumberArtwork(numberArtwork.value), [numberArtwork.value])

  function resolveDiscTextForMetadata(
    metadata: ProjectMetadata,
    input: DiscTextResolutionInput = {},
  ): DiscTextMetadataResolution {
    return resolveDiscTextMetadataState(metadata, {
      discTextValues: input.discTextValues ?? discTextValues,
      discTextValueSources:
        input.discTextValueSources ?? discTextValueSources,
      discTextTitleValue: input.discTextTitleValue ?? discTextTitleValue,
    })
  }

  const {
    metadataBoundDiscTextValues,
    resolvedDiscTextTitle,
  } = resolveDiscTextForMetadata(projectMetadata)

  function completeDiscGuidedTextIfSatisfied(
    key: DiscTextKey,
    nextState: Partial<{
      metadata: ProjectMetadata
      settings: DiscTextSettings
      values: DiscTextValues
      valueSources: DiscTextValueSources
      titleValue: string
      htmlSources: DiscTextHtmlSources
    }> = {},
  ) {
    if (key !== 'title' && key !== 'copyright') {
      return
    }

    completeDiscGuidedSlotWhenSatisfied(
      onDiscGuidedSlotCompleted,
      key === 'title'
        ? DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle
        : DISC_GUIDED_COMPLETION_SLOT_IDS.legalText,
      isDiscGuidedTextOwnerSatisfied(
        {
          metadata: nextState.metadata ?? projectMetadata,
          discText: {
            settings: nextState.settings ?? discTextSettings,
            values: nextState.values ?? discTextValues,
            valueSources: nextState.valueSources ?? discTextValueSources,
            titleValue: nextState.titleValue ?? discTextTitleValue,
            htmlSources: nextState.htmlSources ?? discTextHtmlSources,
          },
        },
        key,
      ),
    )
  }

  function getCurrentDiscTextContent(key: DiscTextKey) {
    return getDiscTextContent(key, metadataBoundDiscTextValues, resolvedDiscTextTitle)
  }

  function getCurrentDiscTextRenderedContent(key: DiscTextKey) {
    return getCurrentDiscTextRenderableContent(key).plainText
  }

  function getCurrentDiscTextRenderableContent(
    key: DiscTextKey,
    fallbackText = getCurrentDiscTextContent(key),
    htmlSources = discTextHtmlSources,
  ) {
    return getDiscTextRenderableContent({
      fallbackText,
      htmlSources,
      key,
    })
  }

  function applyActivePresetCopyrightLayout({
    content,
    enabled = discTextSettings.copyright,
    layout,
    styles = discTextStyles,
  }: {
    content: DiscTextRenderableContent
    enabled?: boolean
    layout: DiscTextLayoutSettings['copyright']
    styles?: DiscTextStyleSettings
  }) {
    return applyActivePresetLegalPlacement({
      enabled,
      content,
      layout,
      style: styles.copyright,
      template: selectedDiscTemplate,
    })
  }

  function applyActivePresetTitleLayout({
    content,
    enabled = discTextSettings.title,
    layout,
    styles = discTextStyles,
  }: {
    content: DiscTextRenderableContent
    enabled?: boolean
    layout: DiscTextLayoutSettings['title']
    styles?: DiscTextStyleSettings
  }) {
    return applyActivePresetTitlePlacement({
      enabled,
      content,
      layout,
      style: styles.title,
      template: selectedDiscTemplate,
    })
  }

  function didDiscTextPresetFitStyleChange(
    key: DiscTextKey,
    nextStyles: DiscTextStyleSettings,
    currentStyles = discTextStyles,
  ) {
    return key === 'title' || key === 'copyright'
      ? !areDiscPresetFitStylesEquivalent(
          currentStyles[key],
          nextStyles[key],
        )
      : !areDiscTextStylesMeasurementEquivalent(
          currentStyles[key],
          nextStyles[key],
        )
  }

  function clampDiscTextLayoutSettingsForCurrentContent(
    layout: DiscTextLayoutSettings,
    template: DiscTemplate,
    styles: DiscTextStyleSettings = discTextStyles,
  ) {
    return DISC_TEXT_KEYS.reduce((nextLayout, key) => {
      const currentTextLayout = layout[key]
      nextLayout[key] = isCurvedCopyrightDiscTextLayout(key, currentTextLayout)
        ? currentTextLayout
        : clampStraightDiscTextLayoutToSafeZone(
            key,
            currentTextLayout,
            template,
            getCurrentDiscTextRenderedContent(key),
            undefined,
            styles,
          )

      return nextLayout
    }, {} as DiscTextLayoutSettings)
  }

  function resetDiscTextState(
    template: DiscTemplate = selectedDiscTemplate,
    placement: SteamLogoPlacement = steamLogoPlacement,
  ) {
    setDiscTextSettings(DEFAULT_DISC_TEXT_SETTINGS)
    setDiscTextValueSources(createDefaultDiscTextValueSources())
    setDiscTextLayout(createDefaultDiscTextLayout(placement, template))
  }

  function restoreDiscTextState({
    discTextSettings: restoredDiscTextSettings,
    discTextValueSources: restoredDiscTextValueSources,
    discTextLayout: restoredDiscTextLayout,
  }: DiscTextStateSnapshot) {
    setDiscTextSettings(restoredDiscTextSettings)
    setDiscTextValueSources(restoredDiscTextValueSources)
    setDiscTextLayout(restoredDiscTextLayout)
  }

  function planDiscTextLayoutClamp(currentLayout: DiscTextLayoutSettings, template: DiscTemplate) {
    const nextLayout = clampDiscTextLayoutSettingsForCurrentContent(currentLayout, template)
    const didChange = DISC_TEXT_KEYS.some((key) =>
      nextLayout[key].x !== currentLayout[key].x || nextLayout[key].y !== currentLayout[key].y)
    return didChange ? nextLayout : currentLayout
  }

  function clampDiscTextLayoutToTemplate(template: DiscTemplate) {
    setDiscTextLayout(currentLayout => planDiscTextLayoutClamp(currentLayout, template))
  }

  function planDiscTextForSteamLogoPlacement(placement: SteamLogoPlacement) {
    return clampDiscTextLayoutSettingsForCurrentContent(
      updateDiscTextLayoutForSteamLogoPlacement(discTextLayout, placement, selectedDiscTemplate),
      selectedDiscTemplate,
    )
  }

  function handleDiscTextToggle(
    key: DiscTextKey,
    checked: boolean,
    options: { recordGuidedCompletion?: boolean } = {},
  ) {
    if (finishOtherGesture && !finishOtherGesture()) return false
    return textField.edit((root, session) => {
      if (session !== renderedSession || !root.canCommitDiscBackground()) return false
      const basis = { current: session, expectedGeneration: root.getStateSnapshot().generation }
      const settings = updateDiscTextSetting(discTextSettings, key, checked)
      let fitted = discTextLayout[key]
      if (key === 'copyright') {
        fitted = applyActivePresetCopyrightLayout({
          content: getCurrentDiscTextRenderableContent(key), enabled: checked, layout: fitted,
        }) ?? fitted
      } else if (key === 'title' && checked) {
        fitted = applyActivePresetTitleLayout({
          content: getCurrentDiscTextRenderableContent(key), enabled: true, layout: fitted,
        }) ?? fitted
      }
      const completeSlot = (options.recordGuidedCompletion ?? true) &&
        (key === 'title' || key === 'copyright') && isDiscGuidedTextOwnerSatisfied({
          metadata: projectMetadata,
          discText: { settings, values: discTextValues, valueSources: discTextValueSources,
            titleValue: discTextTitleValue, htmlSources: discTextHtmlSources },
        }, key)
      return applyDiscEditorDocumentEdit(root, basis, {
        kind: 'text-visibility', key, enabled: checked, completeSlot,
        ...(fitted !== discTextLayout[key] && { fittedLayout: fitted }),
      }, unstable_batchedUpdates, () => {
        setDiscTextSettings(settings)
        if (fitted !== discTextLayout[key]) setDiscTextLayout({ ...discTextLayout, [key]: fitted })
        if (completeSlot) onDiscGuidedSlotCompleted(key === 'title'
          ? DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle : DISC_GUIDED_COMPLETION_SLOT_IDS.legalText)
      })
    }) ?? false
  }

  function handleDiscTextPreviewEditStart(key: DiscTextKey) {
    if (!discTextSettings[key] && !handleDiscTextToggle(key, true, { recordGuidedCompletion: false })) return

    setSelectedDiscTextKey(key)
  }

  function clampDiscTextLayoutForContent(
    key: DiscTextKey,
    renderedText: string,
    htmlSources = discTextHtmlSources,
  ) {
    const currentTextLayout = discTextLayout[key]

    if (isCurvedCopyrightDiscTextLayout(key, currentTextLayout) &&
        key !== 'copyright') {
      return currentTextLayout
    }

    const clampedLayout = isCurvedCopyrightDiscTextLayout(
      key,
      currentTextLayout,
    )
      ? currentTextLayout
      : clampStraightDiscTextLayoutToSafeZone(
          key,
          currentTextLayout,
          selectedDiscTemplate,
          renderedText,
          undefined,
          discTextStyles,
        )
    const currentContent = getCurrentDiscTextRenderableContent(key)
    const nextContent = getCurrentDiscTextRenderableContent(
      key,
      renderedText,
      htmlSources,
    )
    const contentChanged = !areDiscTextRenderableContentsMeasurementEquivalent(
      currentContent,
      nextContent,
    )
    const finalLayout = key === 'copyright' && contentChanged
      ? applyActivePresetCopyrightLayout({
          content: nextContent,
          layout: clampedLayout,
        }) ?? currentTextLayout
      : key === 'title' && contentChanged
        ? applyActivePresetTitleLayout({
            content: nextContent,
            layout: clampedLayout,
          }) ?? currentTextLayout
        : clampedLayout

    return finalLayout
  }

  function planMetadataBoundDiscTextLayoutsForContent(
    keys: MetadataBoundDiscTextKey[],
    values: DiscTextValues,
    title: string,
    sources: DiscTextValueSources = discTextValueSources,
  ) {
    let nextLayout = discTextLayout

    for (const key of keys) {
      if (sources[key] === 'manual') {
        continue
      }

      const renderedText = getDiscTextContent(key, values, title)
      const currentTextLayout = nextLayout[key]
      const clampedLayout = isCurvedCopyrightDiscTextLayout(
        key,
        currentTextLayout,
      )
        ? currentTextLayout
        : clampStraightDiscTextLayoutToSafeZone(
            key,
            currentTextLayout,
            selectedDiscTemplate,
            renderedText,
            undefined,
            discTextStyles,
          )
      const currentContent = getCurrentDiscTextRenderableContent(key)
      const nextContent = getCurrentDiscTextRenderableContent(
        key,
        renderedText,
      )
      const contentChanged = !areDiscTextRenderableContentsMeasurementEquivalent(
        currentContent,
        nextContent,
      )
      const finalLayout = key === 'copyright' && contentChanged
        ? applyActivePresetCopyrightLayout({
            content: nextContent,
            layout: clampedLayout,
          }) ?? currentTextLayout
        : key === 'title' && contentChanged
          ? applyActivePresetTitleLayout({
              content: nextContent,
              layout: clampedLayout,
            }) ?? currentTextLayout
          : clampedLayout

      nextLayout = {
        ...nextLayout,
        [key]: finalLayout,
      }
    }

    return nextLayout
  }

  function planDiscMetadataTextLayouts(
    fields: Array<keyof ProjectMetadata>,
    metadata: ProjectMetadata,
    input: DiscTextResolutionInput = {},
  ) {
    const affectedTextKeys = fields.flatMap((field) =>
      getDiscTextKeysForProjectMetadataField(field),
    )
    const nextResolution = resolveDiscTextForMetadata(metadata, input)

    const layout = planMetadataBoundDiscTextLayoutsForContent(
      affectedTextKeys,
      nextResolution.metadataBoundDiscTextValues,
      nextResolution.resolvedDiscTextTitle,
      nextResolution.discTextValueSources,
    )

    return { layout, nextResolution }
  }

  function clampMetadataBoundDiscTextLayoutsForProjectMetadataFields(
    fields: Array<keyof ProjectMetadata>,
    metadata: ProjectMetadata,
    input: DiscTextResolutionInput = {},
  ) {
    const { layout, nextResolution } = planDiscMetadataTextLayouts(fields, metadata, input)
    if (layout !== discTextLayout) setDiscTextLayout(layout)
    return nextResolution
  }

  function getDiscTextInputUpdateRenderedContent(
    key: DiscTextKey,
    inputUpdate: DiscTextInputUpdate,
  ) {
    const nextResolution = resolveDiscTextForMetadata(projectMetadata, {
      discTextValues: inputUpdate.values,
      discTextValueSources: inputUpdate.sources,
      discTextTitleValue: inputUpdate.titleValue,
    })

    return getDiscTextContent(
      key,
      nextResolution.metadataBoundDiscTextValues,
      nextResolution.resolvedDiscTextTitle,
    )
  }

  function applyDiscTextInputUpdate(
    key: DiscTextKey,
    inputUpdate: DiscTextInputUpdate,
    renderedContent: string,
    options: {
      htmlSources?: DiscTextHtmlSources
    } = {},
  ) {
    if (finishOtherGesture && !finishOtherGesture()) return false
    return textField.edit((root, session) => {
      if (session !== renderedSession || !root.canCommitDiscBackground()) return false
      const basis = { current: session, expectedGeneration: root.getStateSnapshot().generation }
      const htmlSources = options.htmlSources ?? discTextHtmlSources
      const layout = clampDiscTextLayoutForContent(key, renderedContent, htmlSources)
      const completeSlot = (key === 'title' || key === 'copyright') && isDiscGuidedTextOwnerSatisfied({
        metadata: projectMetadata, discText: { settings: discTextSettings, values: inputUpdate.values,
          valueSources: inputUpdate.sources, titleValue: inputUpdate.titleValue, htmlSources },
      }, key)
      return applyDiscEditorDocumentEdit(root, basis, {
        kind: 'text-content', key, value: key === 'title' ? inputUpdate.titleValue : inputUpdate.values[key],
        source: isMetadataBoundDiscTextKey(key) ? inputUpdate.sources[key] : undefined,
        html: htmlSources[key] ?? null, completeSlot,
        ...(layout !== discTextLayout[key] && { fittedLayout: layout }),
      }, unstable_batchedUpdates, accepted => {
        if (isMetadataBoundDiscTextKey(key) && inputUpdate.sources[key] !== discTextValueSources[key]) setDiscTextValueSources(inputUpdate.sources)
        if (session.project.discText?.layout !== accepted.project.discText?.layout) setDiscTextLayout({ ...discTextLayout, [key]: layout })
        if (completeSlot) onDiscGuidedSlotCompleted(key === 'title'
          ? DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle : DISC_GUIDED_COMPLETION_SLOT_IDS.legalText)
      })
    }) ?? false
  }

  function handleDiscTextContentChange(key: DiscTextKey, value: string) {
    const nextInputUpdate = updateDiscTextInputValue(
      discTextValues,
      discTextValueSources,
      key,
      value,
      discTextTitleValue,
    )

    applyDiscTextInputUpdate(
      key,
      nextInputUpdate,
      getDiscTextInputUpdateRenderedContent(key, nextInputUpdate),
    )
  }

  function handleDiscTextContentModeChange(
    key: DiscTextKey,
    contentMode: TextContentMode,
  ) {
    const currentText = getCurrentDiscTextContent(key)
    const currentSource = getDiscTextHtmlSource(
      discTextHtmlSources,
      key,
      currentText,
    )

    if (contentMode === 'html') {
      const nextHtmlSources = setDiscTextHtmlEnabled(
        discTextHtmlSources,
        key,
        true,
        currentSource,
      )
      applyDiscTextInputUpdate(key, {
        values: discTextValues, sources: discTextValueSources, titleValue: discTextTitleValue,
      }, parseHtmlText(currentSource).plainText, { htmlSources: nextHtmlSources })
      return
    }

    const renderedPlainText = parseHtmlText(currentSource).plainText
    const nextInputUpdate = updateDiscTextInputValue(
      discTextValues,
      discTextValueSources,
      key,
      renderedPlainText,
      discTextTitleValue,
    )

    const nextHtmlSources = setDiscTextHtmlEnabled(
      discTextHtmlSources,
      key,
      false,
      currentSource,
    )
    applyDiscTextInputUpdate(
      key,
      nextInputUpdate,
      renderedPlainText,
      { htmlSources: nextHtmlSources },
    )
  }

  function handleDiscTextInlineDraftChange(
    key: DiscTextKey,
    value: string,
    options: { sourceMode?: boolean } = {},
  ) {
    const interaction = key === 'customNote' && !options.sourceMode &&
      !isDiscTextHtmlEnabled(discTextHtmlSources, key) && interactionObserver
      ? observeInteraction(() => interactionObserver.begin('disc-custom-note-plain')) : undefined
    if (options.sourceMode) {
      const renderedPlainText = parseHtmlText(value).plainText
      const nextInputUpdate = updateDiscTextInlineDraftValue(
        discTextValues,
        discTextValueSources,
        key,
        getDiscTextInlineStorageValue(key, renderedPlainText),
        discTextTitleValue,
      )

      const nextHtmlSources = setDiscTextHtmlSource(
        discTextHtmlSources,
        key,
        value,
      )
      applyDiscTextInputUpdate(
        key,
        nextInputUpdate,
        renderedPlainText,
        { htmlSources: nextHtmlSources },
      )
      return
    }

    if (isDiscTextHtmlEnabled(discTextHtmlSources, key)) {
      const currentText = getCurrentDiscTextContent(key)
      const result = applyRichTextPlainTextMutation({
        fallbackText: currentText,
        htmlSource: getDiscTextHtmlSource(discTextHtmlSources, key, currentText),
        nextPlainText: value,
      })
      const renderedPlainText = result.plainText
      const nextInputUpdate = updateDiscTextInlineDraftValue(
        discTextValues,
        discTextValueSources,
        key,
        getDiscTextInlineStorageValue(key, renderedPlainText),
        discTextTitleValue,
      )

      const nextHtmlSources = setDiscTextHtmlSource(
        discTextHtmlSources,
        key,
        result.htmlSource,
      )
      applyDiscTextInputUpdate(
        key,
        nextInputUpdate,
        renderedPlainText,
        { htmlSources: nextHtmlSources },
      )
      return
    }

    const nextInputUpdate = updateDiscTextInlineDraftValue(
      discTextValues,
      discTextValueSources,
      key,
      value,
      discTextTitleValue,
    )

    const accepted = applyDiscTextInputUpdate(
      key,
      nextInputUpdate,
      getDiscTextInputUpdateRenderedContent(key, nextInputUpdate),
    )
    if (interactionObserver && interaction) observeInteraction(() => interactionObserver.expect(
      interaction, readContent().values, accepted && discTextValues.customNote !== nextInputUpdate.values.customNote,
    ))
  }

  function finalizeDiscTextInlineDraft(
    key: DiscTextKey,
    commit?: DiscTextInlineDoneCommit,
  ) {
    const committedHtmlSource =
      commit?.sourceMode === true ? commit.value : undefined
    const committedPlainText = committedHtmlSource !== undefined
      ? parseHtmlText(committedHtmlSource).plainText
      : undefined
    const committedInputUpdate = committedPlainText !== undefined
      ? updateDiscTextInlineDraftValue(
          discTextValues,
          discTextValueSources,
          key,
          getDiscTextInlineStorageValue(key, committedPlainText),
          discTextTitleValue,
        )
      : null
    const draftDiscTextValues =
      committedInputUpdate?.values ?? discTextValues
    const draftDiscTextValueSources =
      committedInputUpdate?.sources ?? discTextValueSources
    const draftDiscTextTitleValue =
      committedInputUpdate?.titleValue ?? discTextTitleValue
    const draftDiscTextHtmlSources =
      committedHtmlSource !== undefined
        ? setDiscTextHtmlSource(discTextHtmlSources, key, committedHtmlSource)
        : discTextHtmlSources
    const renderedContent =
      committedPlainText ?? getCurrentDiscTextRenderedContent(key)
    const finalizedDraft = finalizeDiscTextInlineDraftValue(
      draftDiscTextValues,
      draftDiscTextValueSources,
      key,
      renderedContent,
      draftDiscTextTitleValue,
      draftDiscTextHtmlSources,
    )

    if (!finalizedDraft) {
      if (committedPlainText !== undefined) {
        const draftInputUpdate = {
          sources: draftDiscTextValueSources,
          titleValue: draftDiscTextTitleValue,
          values: draftDiscTextValues,
        }

        applyDiscTextInputUpdate(
          key,
          draftInputUpdate,
          getDiscTextInputUpdateRenderedContent(key, draftInputUpdate),
          {
            htmlSources: draftDiscTextHtmlSources,
          },
        )
      }
      return
    }

    applyDiscTextInputUpdate(
      key,
      finalizedDraft,
      getDiscTextInputUpdateRenderedContent(key, finalizedDraft),
      {
        htmlSources: finalizedDraft.htmlSources,
      },
    )
  }

  function handleUseMetadataDiscTextValue(key: MetadataBoundDiscTextKey) {
    const transition = restoreDiscTextMetadataValueTransition({
      key,
      metadata: projectMetadata,
      state: {
        discTextValues,
        discTextValueSources,
        discTextTitleValue,
      },
    })

    applyDiscTextInputUpdate(key, {
      values: transition.state.discTextValues, sources: transition.state.discTextValueSources,
      titleValue: transition.state.discTextTitleValue,
    }, transition.renderedContent)
  }

  function commitTextAppearance(key: DiscTextKey, layout: DiscTextLayoutSettings, style?: DiscTextStyle) {
    if (finishOtherGesture && !finishOtherGesture()) return false
    return textField.edit((root, session) => {
      if (session.id !== renderedSession?.id || session.revision !== renderedSession.revision || !root.canCommitDiscBackground()) return false
      return applyDiscEditorDocumentEdit(root, { current: session, expectedGeneration: root.getStateSnapshot().generation },
        { kind: 'text-appearance', key, fittedLayout: layout[key], style }, unstable_batchedUpdates, accepted => {
          if (accepted.project.discText?.layout !== session.project.discText?.layout) setDiscTextLayout(layout)
        })
    }) ?? false
  }

  function clampTextLayoutChange(key: DiscTextKey, layout: DiscTextLayoutSettings) {
    return { ...layout, [key]: clampStraightDiscTextLayoutToSafeZone(
      key, layout[key], selectedDiscTemplate, getCurrentDiscTextRenderedContent(key), undefined, discTextStyles,
    ) }
  }

  function planTextAlignment(key: DiscTextKey, current: DiscTextLayoutSettings, align: DiscTextAlignment) {
    const next = updateDiscTextAlignment(current, key, align)
    return isCurvedCopyrightDiscTextLayout(key, next[key]) ? next : clampTextLayoutChange(key, next)
  }

  function handleDiscTextLayoutChange(key: DiscTextKey, field: DiscTextLayoutNumericField, value: number) {
    commitTextAppearance(key, clampTextLayoutChange(key, updateDiscTextLayoutField(discTextLayout, key, field, value)))
  }

  function beginTextGesture(gesture: string, key: DiscTextKey, includesStyle: boolean) {
    const before = { layout: discTextLayout, styles: discTextStyles }
    return appearanceDraft.begin(gesture, before, fitted =>
      commitTextAppearance(key, fitted.layout, includesStyle ? fitted.styles[key] : undefined))
  }

  function discTextLayoutRangeGesture(key: DiscTextKey, field: DiscTextLayoutNumericField) {
    return {
      begin: (gesture: string) => beginTextGesture(gesture, key, false),
      update: (gesture: string, value: number) => appearanceDraft.update(gesture, current => ({
        ...current, layout: clampTextLayoutChange(key, updateDiscTextLayoutField(current.layout, key, field, value)),
      })),
      finish: appearanceDraft.finish,
      cancel: appearanceDraft.cancel,
    }
  }

  function discTextStyleRangeGesture(key: DiscTextKey, field: DiscTextStyleField, fromDisplay?: (value: number) => number) {
    return {
      begin: (gesture: string) => beginTextGesture(gesture, key, true),
      update: (gesture: string, value: number) => appearanceDraft.update(gesture, current =>
        planStyleChange(key, field, fromDisplay ? fromDisplay(value) : value, current.layout, current.styles)),
      finish: appearanceDraft.finish,
      cancel: appearanceDraft.cancel,
    }
  }

  function handleDiscTextAlignmentChange(key: DiscTextKey, align: DiscTextAlignment) {
    commitTextAppearance(key, planTextAlignment(key, discTextLayout, align))
  }

  function handleDiscTextModeChange(key: DiscTextKey, mode: DiscTextMode) {
    const next = updateDiscTextMode(discTextLayout, key, mode, steamLogoPlacement, selectedDiscTemplate)
    commitTextAppearance(key, clampTextLayoutChange(key, next))
  }

  function handleDiscTextArcSideChange(key: DiscTextKey, side: DiscTextArcSide) {
    commitTextAppearance(key, updateDiscTextArcSide(discTextLayout, key, side))
  }

  function handleDiscTextVisualAvoidanceChange(key: DiscTextKey, avoid: boolean) {
    commitTextAppearance(key, updateDiscTextVisualAvoidance(discTextLayout, key, avoid))
  }

  function handleResetDiscTextLayout(key: DiscTextKey) {
    const next = resetDiscTextLayout(discTextLayout, key, steamLogoPlacement, selectedDiscTemplate)
    commitTextAppearance(key, clampTextLayoutChange(key, next))
  }

  function handleApplyDiscTextLayoutPreset(key: DiscTextKey, presetId: string) {
    const preset = getDiscTextLayoutPresetsForKey(key).find(item => item.id === presetId)
    if (!preset || (preset.layout.mode === 'curved') !== isCurvedCopyrightDiscTextLayout(key, discTextLayout[key])) return
    // Preserve each existing clamp in application order, then publish the final layout once.
    let next = discTextLayout
    applyDiscTextLayoutPreset({
      key, layoutPreset: preset,
      onDiscTextLayoutChange: (_, field, value) => {
        next = clampTextLayoutChange(key, updateDiscTextLayoutField(next, key, field, value))
      },
      onDiscTextAlignmentChange: (_, align) => { next = planTextAlignment(key, next, align) },
      onDiscTextArcSideChange: (_, side) => { next = updateDiscTextArcSide(next, key, side) },
    })
    return commitTextAppearance(key, next)
  }

  function handleDiscTextStyleChange(
    key: DiscTextKey,
    field: DiscTextStyleField,
    value: DiscTextStyleValue,
  ) {
    const next = planStyleChange(key, field, value, discTextLayout, discTextStyles)
    commitTextAppearance(key, next.layout, next.styles[key])
  }

  function planStyleChange(
    key: DiscTextKey, field: DiscTextStyleField, value: DiscTextStyleValue,
    currentLayout: DiscTextLayoutSettings, currentStyles: DiscTextStyleSettings,
  ) {
    const transition = updateDiscTextStyleFieldTransition({
      currentLayout,
      currentStyles,
      field,
      key,
      renderedContent: getCurrentDiscTextRenderedContent(key),
      selectedDiscTemplate,
      value,
    })

    const presetFitStyleChanged = didDiscTextPresetFitStyleChange(
      key,
      transition.styles,
      currentStyles,
    )
    const nextLayout = key === 'copyright' && presetFitStyleChanged
      ? {
          ...transition.layout,
          copyright: applyActivePresetCopyrightLayout({
            content: getCurrentDiscTextRenderableContent('copyright'),
            layout: transition.layout.copyright,
            styles: transition.styles,
          }) ?? currentLayout.copyright,
        }
      : key === 'title' && presetFitStyleChanged
        ? {
            ...transition.layout,
            title: applyActivePresetTitleLayout({
              content: getCurrentDiscTextRenderableContent('title'),
              layout: transition.layout.title,
              styles: transition.styles,
            }) ?? currentLayout.title,
          }
      : transition.layout

    return { layout: nextLayout, styles: transition.styles }
  }

  function handleDiscTextRichTextCommand(
    key: DiscTextKey,
    command: DiscTextRichTextCommand,
    selection: PlainTextSelectionRange | undefined,
    value: boolean | number | string,
  ) {
    if (
      command === 'bulletedList' &&
      isCurvedCopyrightDiscTextLayout(key, discTextLayout[key])
    ) {
      return
    }

    const currentText = getCurrentDiscTextContent(key)
    const result = applyDiscTextRichTextCommandToSource({
      command,
      selection,
      source: createDiscTextRichTextSource({
        currentText,
        htmlSources: discTextHtmlSources,
        key,
        layout: discTextLayout[key],
        styles: discTextStyles,
      }),
      value,
    })

    if (!result) {
      return
    }

    const nextInputUpdate = updateDiscTextInlineDraftValue(
      discTextValues,
      discTextValueSources,
      key,
      getDiscTextInlineStorageValue(key, result.plainText),
      discTextTitleValue,
    )

    const nextHtmlSources = setDiscTextHtmlSource(
      discTextHtmlSources,
      key,
      result.htmlSource,
    )
    const accepted = applyDiscTextInputUpdate(
      key,
      nextInputUpdate,
      result.plainText,
      { htmlSources: nextHtmlSources },
    )
    return accepted ? result.selection : undefined
  }

  function handleDiscTextRichTextKeyboardCommand(
    key: DiscTextKey,
    command: RichTextListKeyboardCommand,
    selection: PlainTextSelectionRange,
  ) {
    if (isCurvedCopyrightDiscTextLayout(key, discTextLayout[key])) {
      return null
    }

    const currentText = getCurrentDiscTextContent(key)
    const result = applyDiscTextRichTextKeyboardCommandToSource({
      command,
      selection,
      source: createDiscTextRichTextSource({
        currentText,
        htmlSources: discTextHtmlSources,
        key,
        layout: discTextLayout[key],
        styles: discTextStyles,
      }),
    })

    if (!result) {
      return null
    }

    const nextInputUpdate = updateDiscTextInlineDraftValue(
      discTextValues,
      discTextValueSources,
      key,
      getDiscTextInlineStorageValue(key, result.plainText),
      discTextTitleValue,
    )

    const nextHtmlSources = setDiscTextHtmlSource(
      discTextHtmlSources,
      key,
      result.htmlSource,
    )
    const accepted = applyDiscTextInputUpdate(
      key,
      nextInputUpdate,
      result.plainText,
      { htmlSources: nextHtmlSources },
    )
    return accepted ? result.selection : undefined
  }

  function getDiscTextRichTextCommandState(
    key: DiscTextKey,
    command: DiscTextRichTextCommand,
    selection: PlainTextSelectionRange | undefined,
  ): DiscTextRichTextCommandState {
    const currentText = getCurrentDiscTextContent(key)

    return getDiscTextRichTextCommandStateFromSource({
      command,
      selection,
      source: createDiscTextRichTextSource({
        currentText,
        htmlSources: discTextHtmlSources,
        key,
        layout: discTextLayout[key],
        styles: discTextStyles,
      }),
    })
  }

  function handleResetDiscTextStyle(key: DiscTextKey) {
    const transition = resetDiscTextStyleTransition({
      currentLayout: discTextLayout,
      currentStyles: discTextStyles,
      key,
      renderedContent: getCurrentDiscTextRenderedContent(key),
      selectedDiscTemplate,
    })
    const presetFitStyleChanged = didDiscTextPresetFitStyleChange(
      key,
      transition.styles,
    )

    const nextLayout = presetFitStyleChanged && key === 'copyright'
      ? {
          ...transition.layout,
          copyright: applyActivePresetCopyrightLayout({
            content: getCurrentDiscTextRenderableContent('copyright'),
            layout: transition.layout.copyright,
            styles: transition.styles,
          }) ?? discTextLayout.copyright,
        }
      : presetFitStyleChanged && key === 'title'
        ? {
            ...transition.layout,
            title: applyActivePresetTitleLayout({
              content: getCurrentDiscTextRenderableContent('title'),
              layout: transition.layout.title,
              styles: transition.styles,
            }) ?? discTextLayout.title,
          }
        : transition.layout

    commitTextAppearance(key, nextLayout, transition.styles[key])
  }

  function handleApplyDiscTextStylePreset(key: DiscTextKey, presetId: string) {
    const transition = applyDiscTextStylePresetTransition({
      currentLayout: discTextLayout,
      currentStyles: discTextStyles,
      key,
      presetId,
      renderedContent: getCurrentDiscTextRenderedContent(key),
      selectedDiscTemplate,
    })
    const presetFitStyleChanged = didDiscTextPresetFitStyleChange(
      key,
      transition.styles,
    )

    const nextLayout = presetFitStyleChanged && key === 'copyright'
      ? {
          ...transition.layout,
          copyright: applyActivePresetCopyrightLayout({
            content: getCurrentDiscTextRenderableContent('copyright'),
            layout: transition.layout.copyright,
            styles: transition.styles,
          }) ?? discTextLayout.copyright,
        }
      : presetFitStyleChanged && key === 'title'
        ? {
            ...transition.layout,
            title: applyActivePresetTitleLayout({
              content: getCurrentDiscTextRenderableContent('title'),
              layout: transition.layout.title,
              styles: transition.styles,
            }) ?? discTextLayout.title,
          }
        : transition.layout

    commitTextAppearance(key, nextLayout, transition.styles[key])
  }

  function handleDiscNumberArtworkModeChange(mode: DiscNumberArtworkMode) {
    numberArtwork.edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision, operation: { kind: 'number-mode', mode },
    }))
  }

  function handleDiscNumberArtworkBadgeSetChange(badgeSet: DiscNumberBadgeSet) {
    numberArtwork.edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision, operation: { kind: 'number-badge-set', badgeSet },
    }))
  }

  function enableCurvedCopyrightDiscText(copyrightText?: string) {
    const curvedLayout = updateDiscTextMode(
      discTextLayout,
      'copyright',
      'curved',
      steamLogoPlacement,
      selectedDiscTemplate,
    )
    const finalCopyrightLayout = applyActivePresetCopyrightLayout({
      enabled: true,
      content: getCurrentDiscTextRenderableContent(
        'copyright',
        copyrightText ?? getCurrentDiscTextContent('copyright'),
      ),
      layout: curvedLayout.copyright,
    }) ?? curvedLayout.copyright

    setDiscTextValueSources((currentSources) => ({
      ...currentSources,
      copyright: 'metadata',
    }))
    setDiscTextSettings((currentSettings) =>
      updateDiscTextSetting(currentSettings, 'copyright', true),
    )
    setDiscTextLayout((currentLayout) => ({
      ...currentLayout,
      copyright: finalCopyrightLayout,
    }))
    completeDiscGuidedTextIfSatisfied('copyright', {
      metadata: copyrightText === undefined
        ? projectMetadata
        : {
            ...projectMetadata,
            copyrightText,
          },
      settings: updateDiscTextSetting(
        discTextSettings,
        'copyright',
        true,
      ),
      valueSources: {
        ...discTextValueSources,
        copyright: 'metadata',
      },
    })
  }

  function setCopyrightDiscTextEnabled(enabled: boolean) {
    handleDiscTextToggle('copyright', enabled)
  }

  return {
    projectDiscNumberArtwork,
    discTextSettings,
    discTextValues,
    discTextValueSources,
    discTextTitleValue,
    discTextHtmlSources,
    discTextLayout,
    discTextStyles,
    visibleDiscTextLayout: visibleAppearance?.layout ?? discTextLayout,
    visibleDiscTextStyles: visibleAppearance?.styles ?? discTextStyles,
    discTextDrag: {
      begin: (gesture: string, key: DiscTextKey) => beginTextGesture(gesture, key, false),
      update: (gesture: string, derive: (layout: DiscTextLayoutSettings) => DiscTextLayoutSettings) =>
        appearanceDraft.update(gesture, current => ({ ...current, layout: derive(current.layout) })),
      finish: appearanceDraft.finish,
      cancel: appearanceDraft.cancel,
    },
    discTextRangeGestures: { layout: discTextLayoutRangeGesture, style: discTextStyleRangeGesture },
    selectedDiscTextKey,
    setSelectedDiscTextKey,
    metadataBoundDiscTextValues,
    resolvedDiscTextTitle,
    getCurrentDiscTextContent,
    getCurrentDiscTextRenderedContent,
    setDiscTextLayout,
    setDiscTextValueSources,
    resetDiscTextState,
    restoreDiscTextState,
    clampDiscTextLayoutToTemplate,
    planDiscTextLayoutClamp,
    setDiscTextSettings,
    planDiscTextForSteamLogoPlacement,
    planDiscMetadataTextLayouts,
    clampMetadataBoundDiscTextLayoutsForProjectMetadataFields,
    handleDiscTextToggle,
    handleDiscTextPreviewEditStart,
    handleDiscTextContentChange,
    handleDiscTextContentModeChange,
    handleDiscTextInlineDraftChange,
    finalizeDiscTextInlineDraft,
    handleUseMetadataDiscTextValue,
    handleDiscTextLayoutChange,
    handleDiscTextAlignmentChange,
    handleDiscTextModeChange,
    handleDiscTextArcSideChange,
    handleDiscTextVisualAvoidanceChange,
    handleResetDiscTextLayout,
    handleDiscTextStyleChange,
    handleDiscTextRichTextCommand,
    handleDiscTextRichTextKeyboardCommand,
    getDiscTextRichTextCommandState,
    handleResetDiscTextStyle,
    handleApplyDiscTextStylePreset,
    handleApplyDiscTextLayoutPreset,
    handleDiscNumberArtworkModeChange,
    handleDiscNumberArtworkBadgeSetChange,
    enableCurvedCopyrightDiscText,
    setCopyrightDiscTextEnabled,
  }
}
