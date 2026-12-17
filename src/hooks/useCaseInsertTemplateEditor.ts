import { DEFAULT_ARCHIVE_CODE } from '../caseInsert/archiveCode.ts'
import type { CaseArchiveCode } from '../project/projectTypes.ts'
import { createCaseBannerRangeGesture } from './useCaseArtworkDraft.ts'
import { useCaseArtworkUpload, type LoadCaseArtworkSource } from './useCaseArtworkUpload.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import {
  useCallback,
  type ChangeEvent,
} from 'react'
import {
  addCaseInsertTemplateImageSlot,
  getCaseInsertImageSlotGroupConfig,
  removeCaseInsertTemplateImageSlot,
  renameCaseInsertTemplateImageSlot,
  setCaseInsertTemplateAdditionalArtworkEnabled,
  updateCaseInsertTemplateImageSlot,
  updateCaseInsertTemplateImageSlotInGroup,
  updateCaseInsertTemplateTextBlock,
  updateProjectCaseInsertTemplate,
  type CaseInsertPrimaryImageSlotKey,
} from '../caseInsert/templateSurfaceTransitions'
import {
  clearCaseInsertAdditionalLogoSlotImage,
} from '../caseInsert/brandingLogoSlots'
import {
  resetCaseInsertImageSlotFrame,
  setCaseInsertImageSlotEnabled,
  setCaseInsertImageSlotImage,
  updateCaseInsertImageSlotFit,
  updateCaseArtworkCrop,
  type CaseArtworkCropField,
  updateCaseInsertImageSlotFrameField,
  updateCaseInsertImageSlotLayoutField,
  updateCaseInsertImageSlotLayoutPosition,
} from '../caseInsert/imageSlotTransitions'
import {
  setCustomCaseInsertTitleArtworkImage,
} from '../caseInsert/titleArtwork'
import {
  loadLocalSteamScreenshotCaseInsertImageSlotImage,
  loadSteamArtworkCaseInsertImageSlotImage,
  loadWebArtworkCaseInsertImageSlotImage,
} from '../caseInsert/imageSlotSourceImport'
import {
  applyCaseInsertTextBlockPresetLayout,
  applyCaseInsertTextBlockStylePreset,
  resetCaseInsertTextBlockStyle,
  setCaseInsertTextBlockAvoidVisualElements,
  setCaseInsertTextBlockEnabled,
  updateCaseInsertTextBlockStyleField,
  updateCaseInsertTextBlockLayoutField,
  updateCaseInsertTextBlockValue,
} from '../caseInsert/textTransitions'
import type {
  CaseInsertTextStyleField,
  CaseInsertTextStyleValue,
} from '../caseInsert/textStyles'
import type {
  CaseInsertImageSlotGroupKey,
  CaseInsertTemplatePaneId,
} from '../caseInsert/templateSurfaces'
import type { LocalSteamScreenshotAsset } from '../local/localArtwork'
import type {
  AdditionalArtworkFrameField,
} from '../project/additionalArtworkFrame.ts'
import type {
  ProjectCaseInsertImageFit,
  ProjectCaseInsertImageSlot,
  ProjectCaseInsertLayout,
  ProjectCaseInsertTextAlign,
  ProjectCaseInsertTextSource,
  ProjectJewelCaseState,
} from '../project/projectTypes'
import type { SteamArtworkAsset } from '../steam/steamApi'
import type { RemoteLogoCandidate } from '../steam/steamLogoCandidates'
import {
  clearCaseInsertTemplatePrimaryImageSlot,
  fitCaseInsertTemplatePrimaryImageSlotToRegionHeight,
  getCaseInsertTemplateGroupedImageSlotResetLayout,
  preserveCaseInsertTemplateGroupedSlotSource,
  resetCaseInsertTemplatePrimaryImageSlotDefaultLayout,
  restoreCaseInsertTemplateTitleArtworkDefault,
  setCaseInsertTemplatePrimaryImageSlotEnabled,
  updateCaseInsertTemplatePrimaryImageSlotFit,
  updateCaseInsertTemplatePrimaryImageSlotLayoutValue,
} from '../caseInsert/templateSurfaceImageSlotActions'
import {
  addCaseInsertTemplateTextListItem,
  applyCaseInsertTemplateTextListLayoutPreset,
  applyCaseInsertTemplateTextListStylePreset,
  getDefaultCaseInsertTemplateTextBlockLayout,
  resetCaseInsertTemplateTextBlockLayout,
  removeCaseInsertTemplateTextListItem,
  resetCaseInsertTemplateTextListDefaultLayout,
  resetCaseInsertTemplateTextListDefaultStyle,
  setCaseInsertTemplateTextBlockAlign,
  setCaseInsertTemplateTextListAvoidVisualElements,
  setCaseInsertTemplateTextListEnabled,
  updateCaseInsertTemplateTextListItemValue,
  updateCaseInsertTemplateTextListLayoutValue,
  updateCaseInsertTemplateTextListStyleValue,
} from '../caseInsert/templateSurfaceTextActions'
import {
  useCaseInsertTemplateSteamBannerEditor,
} from './useCaseInsertTemplateSteamBannerEditor'
import {
  useCaseInsertTemplateLogoEditor,
} from './useCaseInsertTemplateLogoEditor'
import {
  normalizeCaseInsertLabel,
} from '../caseInsert/labelText'

type UseCaseInsertTemplateEditorOptions = {
  editTemplateArtwork: import('../caseInsert/templateArtworkGroup.ts').EditCaseTemplateArtwork
  artworkDraft: import('./useCaseArtworkDraft.ts').CaseArtworkDraft
  editTemplateTextContent: import('../caseInsert/templateTextContent.ts').EditCaseTemplateTextContent
  projectJewelCase: ProjectJewelCaseState
  announceStatus: (message: string) => void
}

export function useCaseInsertTemplateEditor({
  editTemplateArtwork, artworkDraft, editTemplateTextContent, projectJewelCase,
  announceStatus,
}: UseCaseInsertTemplateEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  const { upload: uploadCaseArtwork, applySource: applyCaseArtworkSource } = useCaseArtworkUpload(projectJewelCase, asyncWork, announceStatus)
  const updatePrimaryImageSlot = useCallback((
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    updater: Parameters<typeof updateCaseInsertTemplateImageSlot>[3],
  ) => {
    return editTemplateArtwork(paneId, current => updateCaseInsertTemplateImageSlot(current, paneId, slotKey, updater), slotKey)
  }, [editTemplateArtwork])

  const editGroupedSlots = useCallback((
    pane: CaseInsertTemplatePaneId, key: CaseInsertImageSlotGroupKey,
    update: (state: ProjectJewelCaseState) => ProjectJewelCaseState,
  ) => {
    return editTemplateArtwork(pane, update, key === 'artworkSlots' ? undefined : key)
  }, [editTemplateArtwork])

  const updateGroupedImageSlot = useCallback((
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    updater: Parameters<typeof updateCaseInsertTemplateImageSlotInGroup>[4],
    options: {
      enableAdditionalArtwork?: boolean
      requireExistingSlot?: boolean
    } = {},
  ) => {
    let missing = false
    const result = editGroupedSlots(paneId, slotKey, (currentCaseInsert) => {
      if (options.requireExistingSlot && !currentCaseInsert.templates[paneId][slotKey].some(slot => slot.id === slotId)) {
        missing = true
        return currentCaseInsert
      }
      const nextCaseInsert = updateCaseInsertTemplateImageSlotInGroup(
        currentCaseInsert,
        paneId,
        slotKey,
        slotId,
        updater,
      )

      return slotKey === 'artworkSlots' && options.enableAdditionalArtwork
        ? setCaseInsertTemplateAdditionalArtworkEnabled(
          nextCaseInsert,
          paneId,
          true,
        )
        : nextCaseInsert
    })
    return result === undefined ? undefined : result && !missing
  }, [editGroupedSlots])

  const updateTextBlock = useCallback((
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    updater: Parameters<typeof updateCaseInsertTemplateTextBlock>[3],
  ) => {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, (currentCaseInsert) =>
      updateCaseInsertTemplateTextBlock(
        currentCaseInsert,
        paneId,
        textBlockId,
        updater,
      ),
    )
  }, [editTemplateTextContent])

  const applyTemplateTextListAction = <TArgs extends unknown[]>(
    action: (state: ProjectJewelCaseState, pane: CaseInsertTemplatePaneId, id: string, ...args: TArgs) => ProjectJewelCaseState,
    pane: CaseInsertTemplatePaneId, id: string, ...args: TArgs
  ) => editTemplateTextContent(pane, 'textLists', id, state => action(state, pane, id, ...args))

  const applyPrimaryImageSlotAction = useCallback(<TArgs extends unknown[]>(
    action: (state: ProjectJewelCaseState, pane: CaseInsertTemplatePaneId, key: CaseInsertPrimaryImageSlotKey, ...args: TArgs) => ProjectJewelCaseState,
    pane: CaseInsertTemplatePaneId, key: CaseInsertPrimaryImageSlotKey, ...args: TArgs
  ) => editTemplateArtwork(pane, state => action(state, pane, key, ...args), key), [editTemplateArtwork])

  const {
    handleSteamBannerEnabledChange,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
  } = useCaseInsertTemplateSteamBannerEditor({
    uploadCaseArtwork,
    editBanner: (paneId, update) => editTemplateArtwork(paneId, update, 'steamBanner'),
    announceStatus,
  })
  const {
    handlePrimaryLogoSlotEnabledChange,
    handlePrimaryLogoSlotUpload,
    handlePrimaryLogoSlotLayoutChange,
    handleResetPrimaryLogoSlotLayout,
    handleClearPrimaryLogoSlot,
    handleAddAdditionalLogoSlot,
    handleUseLogoCandidate,
  } = useCaseInsertTemplateLogoEditor({
    uploadCaseArtwork,
    applyCaseArtworkSource,
    editLogos: (pane, update) => editTemplateArtwork(pane, update, 'logoSlots'),
    announceStatus,
  })

  async function applyPrimaryImageSlotSource(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    loadSource: LoadCaseArtworkSource,
    initialStage: 'download' | 'read' = 'download',
  ) {
    await applyCaseArtworkSource(
      `image:case:${paneId}:${slotKey}:primary`,
      initialStage,
      loadSource,
      project => project.templates[paneId][slotKey],
      image =>
        updatePrimaryImageSlot(paneId, slotKey, (slot) =>
          setCaseInsertImageSlotImage(slot, image),
        ),
    )
  }

  async function applyGroupedImageSlotSource(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    loadSource: LoadCaseArtworkSource,
    initialStage: 'download' | 'read' = 'download',
  ) {
    await applyCaseArtworkSource(
      `image:case:${paneId}:${slotKey}:${slotId}`,
      initialStage,
      loadSource,
      project => project.templates[paneId][slotKey].find(slot => slot.id === slotId),
      image =>
        updateGroupedImageSlot(
          paneId,
          slotKey,
          slotId,
          (slot) => setCaseInsertImageSlotImage(slot, image),
          {
            enableAdditionalArtwork: slotKey === 'artworkSlots',
            requireExistingSlot: true,
          },
        ),
    )
  }

  async function handleImageSlotUpload(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    await uploadCaseArtwork(
      `image:case:${paneId}:${slotKey}:primary`,
      label,
      event,
      project => project.templates[paneId][slotKey],
      image => updatePrimaryImageSlot(paneId, slotKey, slot =>
        slotKey === 'titleArtwork'
          ? setCustomCaseInsertTitleArtworkImage(slot, image)
          : setCaseInsertImageSlotImage(slot, image)),
    )
  }

  async function handleUseImageSlotSteamArtwork(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
    asset: SteamArtworkAsset,
  ) {
    await applyPrimaryImageSlotSource(
      paneId,
      slotKey,
      (announce, onStage) => loadSteamArtworkCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
    )
  }

  async function handleUseImageSlotLocalSteamScreenshot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
    asset: LocalSteamScreenshotAsset,
  ) {
    await applyPrimaryImageSlotSource(
      paneId,
      slotKey,
      (announce, onStage) => loadLocalSteamScreenshotCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
      'read',
    )
  }

  async function handleUseImageSlotWebArtwork(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
    candidate: RemoteLogoCandidate,
  ) {
    await applyPrimaryImageSlotSource(
      paneId,
      slotKey,
      (announce, onStage) => loadWebArtworkCaseInsertImageSlotImage({ announceStatus: announce, candidate, label, onStage }),
    )
  }

  function handleImageSlotEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    enabled: boolean,
  ) {
    applyPrimaryImageSlotAction(
      setCaseInsertTemplatePrimaryImageSlotEnabled,
      paneId,
      slotKey,
      enabled,
    )
  }

  function handleImageSlotFitChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    fit: ProjectCaseInsertImageFit,
  ) {
    applyPrimaryImageSlotAction(
      updateCaseInsertTemplatePrimaryImageSlotFit,
      paneId,
      slotKey,
      fit,
    )
  }

  function handleImageSlotLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    applyPrimaryImageSlotAction(
      updateCaseInsertTemplatePrimaryImageSlotLayoutValue,
      paneId,
      slotKey,
      field,
      value,
    )
  }

  function handleResetImageSlotLayout(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
  ) {
    asyncWork.invalidateAll()
    applyPrimaryImageSlotAction(
      resetCaseInsertTemplatePrimaryImageSlotDefaultLayout,
      paneId,
      slotKey,
    )
  }

  function handleRestoreTitleArtworkDefault(paneId: CaseInsertTemplatePaneId) {
    editTemplateArtwork(paneId, state => restoreCaseInsertTemplateTitleArtworkDefault(state, paneId), 'titleArtwork')
    announceStatus('Restored game logo to the Steam default logo.')
  }

  function handleFitImageSlotToRegion(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
  ) {
    if (slotKey !== 'background') {
      return
    }

    applyPrimaryImageSlotAction(
      fitCaseInsertTemplatePrimaryImageSlotToRegionHeight,
      paneId,
      slotKey,
    )
    announceStatus(`Fit ${normalizeCaseInsertLabel(label)} top to bottom.`)
  }

  function handleClearImageSlot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
    label: string,
  ) {
    asyncWork.invalidateAll()
    applyPrimaryImageSlotAction(
      clearCaseInsertTemplatePrimaryImageSlot,
      paneId,
      slotKey,
    )
    announceStatus(`Cleared ${normalizeCaseInsertLabel(label)} image.`)
  }

  function handleAddGroupedImageSlot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
  ) {
    const label = normalizeCaseInsertLabel(
      getCaseInsertImageSlotGroupConfig(paneId, slotKey).labelPrefix,
    )

    editGroupedSlots(paneId, slotKey, (currentCaseInsert) =>
      addCaseInsertTemplateImageSlot(currentCaseInsert, paneId, slotKey),
    )
    announceStatus(`Added ${label} slot.`)
  }

  function handleAdditionalArtworkEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    enabled: boolean,
  ) {
    editTemplateArtwork(paneId, (currentCaseInsert) =>
      setCaseInsertTemplateAdditionalArtworkEnabled(
        currentCaseInsert,
        paneId,
        enabled,
      ),
    )
  }

  function handleRemoveGroupedImageSlot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    const label = normalizeCaseInsertLabel(
      getCaseInsertImageSlotGroupConfig(paneId, slotKey).labelPrefix,
    )

    editGroupedSlots(paneId, slotKey, (currentCaseInsert) =>
      removeCaseInsertTemplateImageSlot(
        currentCaseInsert,
        paneId,
        slotKey,
        slotId,
      ),
    )
    announceStatus(`Removed ${label} slot.`)
  }

  function handleGroupedImageSlotEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    enabled: boolean,
  ) {
    updateGroupedImageSlot(
      paneId,
      slotKey,
      slotId,
      (slot) => setCaseInsertImageSlotEnabled(slot, enabled),
      {
        enableAdditionalArtwork: enabled,
      },
    )
  }

  function handleGroupedImageSlotLabelChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
  ) {
    editGroupedSlots(paneId, slotKey, (currentCaseInsert) =>
      updateProjectCaseInsertTemplate(currentCaseInsert, paneId, (templateState) =>
        renameCaseInsertTemplateImageSlot(templateState, slotKey, slotId, label),
      ),
    )
  }

  async function handleGroupedImageSlotUpload(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    await uploadCaseArtwork(
      `image:case:${paneId}:${slotKey}:${slotId}`,
      label,
      event,
      project => project.templates[paneId][slotKey].find(slot => slot.id === slotId),
      image => updateGroupedImageSlot(
        paneId,
        slotKey,
        slotId,
        slot => setCaseInsertImageSlotImage(slot, preserveCaseInsertTemplateGroupedSlotSource(slotKey, slot, image)),
        { enableAdditionalArtwork: slotKey === 'artworkSlots', requireExistingSlot: true },
      ),
    )
  }

  async function handleUseGroupedImageSlotSteamArtwork(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
    asset: SteamArtworkAsset,
  ) {
    await applyGroupedImageSlotSource(
      paneId,
      slotKey,
      slotId,
      (announce, onStage) => loadSteamArtworkCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
    )
  }

  async function handleUseGroupedImageSlotLocalSteamScreenshot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
    asset: LocalSteamScreenshotAsset,
  ) {
    await applyGroupedImageSlotSource(
      paneId,
      slotKey,
      slotId,
      (announce, onStage) => loadLocalSteamScreenshotCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
      'read',
    )
  }

  async function handleUseGroupedImageSlotWebArtwork(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
    candidate: RemoteLogoCandidate,
  ) {
    await applyGroupedImageSlotSource(
      paneId,
      slotKey,
      slotId,
      (announce, onStage) => loadWebArtworkCaseInsertImageSlotImage({ announceStatus: announce, candidate, label, onStage }),
    )
  }

  function handleGroupedImageSlotFitChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    fit: ProjectCaseInsertImageFit,
  ) {
    updateGroupedImageSlot(paneId, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotFit(slot, fit),
    )
  }

  function artworkRangeGesture(pane: CaseInsertTemplatePaneId, target: import('./useCaseArtworkDraft.ts').CaseArtworkTarget,
    change: (slot: ProjectCaseInsertImageSlot, value: number) => ProjectCaseInsertImageSlot) {
    return {
      begin: (key: string) => artworkDraft.begin(key, pane, target),
      update: (key: string, value: number) => artworkDraft.update(key, slot => change(slot, value)),
      finish: artworkDraft.finish,
      cancel: artworkDraft.cancel,
    }
  }

  function handleGroupedImageSlotPositionChange(pane: CaseInsertTemplatePaneId, key: CaseInsertImageSlotGroupKey,
    id: string, point: { x: number; y: number }) {
    updateGroupedImageSlot(pane, key, id, slot => updateCaseInsertImageSlotLayoutPosition(slot, point))
  }

  function handleGroupedImageSlotLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    updateGroupedImageSlot(paneId, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotLayoutField(slot, field, value),
    )
  }

  function handleGroupedImageSlotFrameChange(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    field: AdditionalArtworkFrameField,
    value: boolean | number | string,
  ) {
    updateGroupedImageSlot(paneId, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotFrameField(slot, field, value),
    )
  }

  function handleResetGroupedImageSlotLayout(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    updateGroupedImageSlot(paneId, slotKey, slotId, (slot) => ({
      ...slot,
      layout: getCaseInsertTemplateGroupedImageSlotResetLayout(
        paneId,
        slotKey,
        slot,
      ),
    }))
  }

  function handleResetGroupedImageSlotFrame(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    updateGroupedImageSlot(paneId, slotKey, slotId, resetCaseInsertImageSlotFrame)
  }

  function handleClearGroupedImageSlot(
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
    label: string,
  ) {
    asyncWork.invalidateAll()
    updateGroupedImageSlot(
      paneId,
      slotKey,
      slotId,
      (slot) => slotKey === 'logoSlots'
        ? clearCaseInsertAdditionalLogoSlotImage(slot)
        : {
          ...slot,
          imageDataUrl: null,
          imageSize: null,
          imageSource: null,
        },
    )
    announceStatus(`Cleared ${normalizeCaseInsertLabel(label)} image.`)
  }

  function handleTextBlockEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    enabled: boolean,
  ) {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state => updateCaseInsertTemplateTextBlock(
      state, paneId, textBlockId, block => setCaseInsertTextBlockEnabled(block, enabled),
    ))
  }

  function handleTextBlockValueChange(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    value: string,
    source?: ProjectCaseInsertTextSource,
  ) {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state => updateCaseInsertTemplateTextBlock(
      state, paneId, textBlockId, block => updateCaseInsertTextBlockValue(block, value, source),
    ))
  }

  function handleTextBlockAlignChange(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    align: ProjectCaseInsertTextAlign,
  ) {
    updateTextBlock(
      paneId,
      textBlockId,
      (textBlock) => setCaseInsertTemplateTextBlockAlign(textBlock, align),
    )
  }

  function handleTextBlockAvoidVisualElementsChange(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    avoidVisualElements: boolean,
  ) {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state => updateCaseInsertTemplateTextBlock(
      state, paneId, textBlockId, block => setCaseInsertTextBlockAvoidVisualElements(block, avoidVisualElements),
    ))
  }

  function handleTextBlockLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    updateTextBlock(
      paneId,
      textBlockId,
      (textBlock) =>
        updateCaseInsertTextBlockLayoutField(textBlock, field, value),
    )
  }

  function handleApplyTextBlockLayoutPreset(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
    presetId: string,
  ) {
    updateTextBlock(
      paneId,
      textBlockId,
      (textBlock) =>
        applyCaseInsertTextBlockPresetLayout(paneId, textBlock, presetId),
    )
  }

  function handleResetTextBlockLayout(
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
  ) {
    asyncWork.invalidateAll()
    const layout = getDefaultCaseInsertTemplateTextBlockLayout(textBlockId)

    if (!layout) {
      return
    }

    updateTextBlock(
      paneId,
      textBlockId,
      (textBlock) => resetCaseInsertTemplateTextBlockLayout(textBlock, layout),
    )
  }

  function handleTextBlockStyleChange(
    paneId: CaseInsertTemplatePaneId, textBlockId: string, field: CaseInsertTextStyleField, value: CaseInsertTextStyleValue,
  ) {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state => updateCaseInsertTemplateTextBlock(
      state, paneId, textBlockId, block => updateCaseInsertTextBlockStyleField(block, field, value),
    ))
  }

  function handleApplyTextBlockStylePreset(paneId: CaseInsertTemplatePaneId, textBlockId: string, presetId: string) {
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state => updateCaseInsertTemplateTextBlock(
      state, paneId, textBlockId, block => applyCaseInsertTextBlockStylePreset(block, presetId),
    ))
  }

  function handleResetTextBlockStyle(paneId: CaseInsertTemplatePaneId, textBlockId: string) {
    asyncWork.invalidateAll()
    editTemplateTextContent(paneId, 'textBlocks', textBlockId, state =>
      updateCaseInsertTemplateTextBlock(state, paneId, textBlockId, resetCaseInsertTextBlockStyle))
  }

  function handleTextListEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    enabled: boolean,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      setCaseInsertTemplateTextListEnabled(state, paneId, textListId, enabled))
  }

  function handleAddTextListItem(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      addCaseInsertTemplateTextListItem(state, paneId, textListId))
  }

  function handleTextListItemValueChange(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    index: number,
    value: string,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      updateCaseInsertTemplateTextListItemValue(state, paneId, textListId, index, value))
  }

  function handleTextListAvoidVisualElementsChange(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    avoidVisualElements: boolean,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      setCaseInsertTemplateTextListAvoidVisualElements(state, paneId, textListId, avoidVisualElements))
  }

  function handleRemoveTextListItem(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    index: number,
  ) {
    asyncWork.invalidateAll()
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      removeCaseInsertTemplateTextListItem(state, paneId, textListId, index))
  }

  function handleTextListLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    applyTemplateTextListAction(
      updateCaseInsertTemplateTextListLayoutValue,
      paneId,
      textListId,
      field,
      value,
    )
  }

  function handleApplyTextListLayoutPreset(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    presetId: string,
  ) {
    applyTemplateTextListAction(
      applyCaseInsertTemplateTextListLayoutPreset,
      paneId,
      textListId,
      presetId,
    )
  }

  function handleResetTextListLayout(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
  ) {
    asyncWork.invalidateAll()
    applyTemplateTextListAction(
      resetCaseInsertTemplateTextListDefaultLayout,
      paneId,
      textListId,
    )
  }

  function handleTextListStyleChange(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    field: CaseInsertTextStyleField,
    value: CaseInsertTextStyleValue,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      updateCaseInsertTemplateTextListStyleValue(state, paneId, textListId, field, value))
  }

  function handleApplyTextListStylePreset(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
    presetId: string,
  ) {
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      applyCaseInsertTemplateTextListStylePreset(state, paneId, textListId, presetId))
  }

  function handleResetTextListStyle(
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
  ) {
    asyncWork.invalidateAll()
    editTemplateTextContent(paneId, 'textLists', textListId, state =>
      resetCaseInsertTemplateTextListDefaultStyle(state, paneId, textListId))
  }

  return {
    changeArchiveCode: (fields: Partial<CaseArchiveCode>) => editTemplateArtwork('tray', state => {
      const { templates } = state
      const archiveCode = { ...(templates.tray.archiveCode ?? DEFAULT_ARCHIVE_CODE), ...fields }
      return { ...state, templates: { ...templates, tray: { ...templates.tray, archiveCode } } }
    }, 'archiveCode'),
    archiveRangeGesture: (axis: 'x' | 'y') => ({
      begin: (key: string) => artworkDraft.beginArchive(key, axis),
      update: artworkDraft.updateArchive, finish: artworkDraft.finish, cancel: artworkDraft.cancel,
    }),
    handleImageSlotUpload,
    handleUseImageSlotSteamArtwork,
    handleUseImageSlotLocalSteamScreenshot,
    handleUseImageSlotWebArtwork,
    handleImageSlotEnabledChange,
    handleImageSlotFitChange,
    handleImageSlotLayoutChange,
    handleResetImageSlotLayout,
    handleRestoreTitleArtworkDefault,
    handleFitImageSlotToRegion,
    handleClearImageSlot,
    handleSteamBannerEnabledChange,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    bannerRangeGesture: (pane: CaseInsertTemplatePaneId, field: import('../caseInsert/steamBanner.ts').CaseInsertSteamBannerLayoutField) =>
      createCaseBannerRangeGesture(artworkDraft, { pane }, field),
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
    handlePrimaryLogoSlotEnabledChange,
    handlePrimaryLogoSlotUpload,
    handlePrimaryLogoSlotLayoutChange,
    handleResetPrimaryLogoSlotLayout,
    handleClearPrimaryLogoSlot,
    handleAdditionalArtworkEnabledChange,
    handleAddGroupedImageSlot,
    handleAddAdditionalLogoSlot,
    handleRemoveGroupedImageSlot,
    handleGroupedImageSlotEnabledChange,
    handleGroupedImageSlotLabelChange,
    handleGroupedImageSlotUpload,
    handleUseGroupedImageSlotSteamArtwork,
    handleUseGroupedImageSlotLocalSteamScreenshot,
    handleUseGroupedImageSlotWebArtwork,
    handleGroupedImageSlotFitChange,
    handleGroupedImageSlotLayoutChange,
    handleGroupedImageSlotPositionChange,
    getPrimaryArtworkLayoutGesture: (pane: CaseInsertTemplatePaneId, key: CaseInsertPrimaryImageSlotKey, field: keyof ProjectCaseInsertLayout) =>
      artworkRangeGesture(pane, { primary: key }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    handlePrimaryImageSlotPositionChange: (pane: CaseInsertTemplatePaneId, key: CaseInsertPrimaryImageSlotKey, point: { x: number; y: number }) =>
      updatePrimaryImageSlot(pane, key, slot => updateCaseInsertImageSlotLayoutPosition(slot, point)),
    getMarkLayoutGesture: (pane: CaseInsertTemplatePaneId, id: string, field: keyof ProjectCaseInsertLayout) =>
      artworkRangeGesture(pane, { slotId: id, collection: 'markSlots' }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    applyMarkLayoutPreset: (pane: CaseInsertTemplatePaneId, id: string, preset: Pick<ProjectCaseInsertLayout, 'x' | 'y' | 'scale'>) =>
      updateGroupedImageSlot(pane, 'markSlots', id, slot => ({ ...slot, layout: { ...slot.layout, x: preset.x, y: preset.y, scale: preset.scale } })),
    getLogoLayoutGesture: (pane: CaseInsertTemplatePaneId, id: string, field: keyof ProjectCaseInsertLayout) =>
      artworkRangeGesture(pane, { slotId: id, collection: 'logoSlots' }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    getArtworkLayoutGesture: (pane: CaseInsertTemplatePaneId, id: string, field: keyof ProjectCaseInsertLayout) =>
      artworkRangeGesture(pane, { slotId: id }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    handleArtworkCropChange: (pane: CaseInsertTemplatePaneId, id: string, field: CaseArtworkCropField, value: number) =>
      updateGroupedImageSlot(pane, 'artworkSlots', id, slot => updateCaseArtworkCrop(slot, field, value)),
    getArtworkCropGesture: (pane: CaseInsertTemplatePaneId, id: string, field: CaseArtworkCropField) =>
      artworkRangeGesture(pane, { slotId: id }, (slot, value) => updateCaseArtworkCrop(slot, field, value)),
    getArtworkFrameGesture: (pane: CaseInsertTemplatePaneId, id: string, field: AdditionalArtworkFrameField) =>
      artworkRangeGesture(pane, { slotId: id }, (slot, value) => updateCaseInsertImageSlotFrameField(slot, field, value)),
    handleGroupedImageSlotFrameChange,
    handleResetGroupedImageSlotLayout,
    handleResetGroupedImageSlotFrame,
    handleClearGroupedImageSlot,
    handleUseLogoCandidate,
    handleTextBlockEnabledChange,
    handleTextBlockValueChange,
    handleTextBlockAlignChange,
    handleTextBlockAvoidVisualElementsChange,
    handleTextBlockLayoutChange,
    handleApplyTextBlockLayoutPreset,
    handleResetTextBlockLayout,
    handleTextBlockStyleChange,
    handleApplyTextBlockStylePreset,
    handleResetTextBlockStyle,
    handleTextListEnabledChange,
    handleAddTextListItem,
    handleTextListItemValueChange,
    handleTextListAvoidVisualElementsChange,
    handleRemoveTextListItem,
    handleTextListLayoutChange,
    handleApplyTextListLayoutPreset,
    handleResetTextListLayout,
    handleTextListStyleChange,
    handleApplyTextListStylePreset,
    handleResetTextListStyle,
  }
}

export type CaseInsertTemplateEditorActions = ReturnType<
  typeof useCaseInsertTemplateEditor
>
