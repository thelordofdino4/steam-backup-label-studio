import { createCaseBannerRangeGesture } from './useCaseArtworkDraft.ts'
import { useCaseArtworkUpload, type LoadCaseArtworkSource } from './useCaseArtworkUpload.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import {
  useCallback,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from 'react'
import {
  getJewelCaseSpineSideScopedId,
  updateProjectJewelCaseSpineSides,
  type JewelCaseSpineImageSlotGroupKey,
  type JewelCaseSpineImageSlotKey,
} from '../caseInsert/jewelCaseTransitions'
import {
  clearCaseInsertAdditionalLogoSlotImage,
} from '../caseInsert/brandingLogoSlots'
import {
  resetCaseInsertImageSlotFrame,
  setCaseInsertImageSlotEnabled,
  setCaseInsertImageSlotImage,
  updateCaseInsertImageSlotFit,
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
import type {
  CaseInsertTextStyleField,
  CaseInsertTextStyleValue,
} from '../caseInsert/textStyles'
import type { JewelCaseSpineSide } from '../caseInsert/types'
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
  applyJewelCaseSpineTextBlockLayoutPreset,
  applyJewelCaseSpineTextBlockStylePreset,
  applyJewelCaseSpineTitleLayoutPreset,
  applyJewelCaseSpineTitleStylePreset,
  resetJewelCaseSpineTextBlockDefaultLayout,
  resetJewelCaseSpineTextBlockDefaultStyle,
  resetJewelCaseSpineTitleDefaultLayout,
  resetJewelCaseSpineTitleDefaultStyle,
  setJewelCaseSpineTextBlockAlignValue,
  setJewelCaseSpineTextBlockAvoidVisualElements,
  setJewelCaseSpineTextBlockEnabled,
  setJewelCaseSpineTitleAlign,
  setJewelCaseSpineTitleAvoidVisualElements,
  setJewelCaseSpineTitleEnabled,
  updateJewelCaseSpineTextBlockLayoutValue,
  updateJewelCaseSpineTextBlockStyleValue,
  updateJewelCaseSpineTextBlockValue,
  updateJewelCaseSpineTitleLayoutValue,
  updateJewelCaseSpineTitleStyleValue,
  updateJewelCaseSpineTitleValue,
} from '../caseInsert/jewelCaseSpineTextActions'
import {
  clearJewelCaseSpineImageSlotImage,
  createDefaultJewelCaseSpineGroupedImageSlot,
  fitJewelCaseSpineImageSlotToRegionHeight,
  getSpineGroupedImageSlotResetLayout,
  preserveSpineGroupedSlotSource,
  resetJewelCaseSpineImageSlotDefaultLayout,
  restoreJewelCaseSpineTitleArtworkDefault,
  setJewelCaseSpineImageSlotEnabled,
  updateJewelCaseSpineImageSlotFit,
  updateJewelCaseSpineImageSlotLayoutValue,
} from '../caseInsert/jewelCaseSpineImageSlotActions'
import {
  useJewelCaseSpineSteamBannerEditor,
} from './useJewelCaseSpineSteamBannerEditor'
import {
  useJewelCaseSpineLogoEditor,
} from './useJewelCaseSpineLogoEditor'
import {
  normalizeCaseInsertLabel,
} from '../caseInsert/labelText'

type UseJewelCaseSpineEditorOptions = {
  editSpineArtwork: import('../caseInsert/templateArtworkGroup.ts').EditCaseSpineArtwork
  artworkDraft: import('./useCaseArtworkDraft.ts').CaseArtworkDraft
  editSpineTitlePlacement: import('../caseInsert/templateTextContent.ts').EditSpineTitlePlacement
  editSpineText: import('../caseInsert/templateTextContent.ts').EditSpineTextContent
  setSpineMirrored: (mirrored: boolean) => boolean
  projectJewelCase: ProjectJewelCaseState
  setProjectJewelCase: Dispatch<SetStateAction<ProjectJewelCaseState>>
  announceStatus: (message: string) => void
}

export function useJewelCaseSpineEditor({
  editSpineArtwork, artworkDraft, editSpineText, editSpineTitlePlacement, setSpineMirrored, projectJewelCase,
  setProjectJewelCase,
  announceStatus,
}: UseJewelCaseSpineEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  const { upload: uploadCaseArtwork, applySource: applyCaseArtworkSource } = useCaseArtworkUpload(projectJewelCase, asyncWork, announceStatus)
  const updateSpineImageSlot = useCallback((
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    updater: (slot: ProjectCaseInsertImageSlot) => ProjectCaseInsertImageSlot,
  ) => editSpineArtwork(side, state => updateProjectJewelCaseSpineSides(state, side, spineSide => ({
    ...spineSide, [slotKey]: updater(spineSide[slotKey]),
  })), slotKey), [editSpineArtwork])

  const editGroupedSlots = useCallback((side: JewelCaseSpineSide, key: JewelCaseSpineImageSlotGroupKey,
    update: (state: ProjectJewelCaseState) => ProjectJewelCaseState) => {
    return editSpineArtwork(side, update, key === 'artworkSlots' ? undefined : key)
  }, [editSpineArtwork])

  const updateSpineGroupedImageSlot = useCallback((
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    updater: (slot: ProjectCaseInsertImageSlot, targetSide: JewelCaseSpineSide) => ProjectCaseInsertImageSlot,
    options: {
      enableAdditionalArtwork?: boolean
      requireExistingSlot?: boolean
    } = {},
  ) => {
    let missing = false
    const result = editGroupedSlots(side, slotKey, current => {
      const requestedId = getJewelCaseSpineSideScopedId(side, slotId)
      if (options.requireExistingSlot &&
        !current.spine[side][slotKey].some(slot => slot.id === requestedId)) {
        missing = true
        return current
      }
      return updateProjectJewelCaseSpineSides(current, side, (spineSide, targetSide) => {
        const targetSlotId = getJewelCaseSpineSideScopedId(targetSide, slotId)

        return {
          ...spineSide,
          additionalArtworkEnabled: slotKey === 'artworkSlots' &&
            options.enableAdditionalArtwork
            ? true
            : spineSide.additionalArtworkEnabled,
          [slotKey]: spineSide[slotKey].map((slot) =>
            slot.id === targetSlotId ? updater(slot, targetSide) : slot),
        }
      })
    })
    return result === undefined ? undefined : result && !missing
  }, [editGroupedSlots])

  const applySpineTextAction = useCallback(<TArgs extends unknown[]>(
    action: (
      state: ProjectJewelCaseState,
      ...args: TArgs
    ) => ProjectJewelCaseState,
    ...args: TArgs
  ) => {
    setProjectJewelCase((state) => action(state, ...args))
  }, [setProjectJewelCase])

  const applySpineImageSlotAction = useCallback(<TArgs extends unknown[]>(
    action: (state: ProjectJewelCaseState, side: JewelCaseSpineSide, slotKey: JewelCaseSpineImageSlotKey, ...args: TArgs) => ProjectJewelCaseState,
    side: JewelCaseSpineSide, slotKey: JewelCaseSpineImageSlotKey, ...args: TArgs
  ) => editSpineArtwork(side, state => action(state, side, slotKey, ...args), slotKey), [editSpineArtwork])

  const {
    handleSpineSteamBannerEnabledChange,
    handleSpineSteamBannerLockupUpload,
    handleClearSpineSteamBannerLockup,
    handleSpineSteamBannerLockupLayoutChange,
    handleResetSpineSteamBannerLockupLayout,
    handleSpineSteamBannerUseTextFallbackChange,
    handleSpineSteamBannerFallbackTextChange,
    handleSpineSteamBannerColorChange,
    handleResetSpineSteamBannerColors,
  } = useJewelCaseSpineSteamBannerEditor({
    uploadCaseArtwork,
    editBanner: (side, update) => editSpineArtwork(side, update, 'steamBanner'),
    announceStatus,
  })

  const {
    handleAddSpineAdditionalLogoSlot,
    handleSpinePrimaryLogoSlotEnabledChange,
    handleSpinePrimaryLogoSlotUpload,
    handleSpinePrimaryLogoSlotLayoutChange,
    handleResetSpinePrimaryLogoSlotLayout,
    handleClearSpinePrimaryLogoSlot,
    handleUseSpineLogoCandidate,
  } = useJewelCaseSpineLogoEditor({
    uploadCaseArtwork,
    applyCaseArtworkSource,
    editLogos: (side, update) => editSpineArtwork(side, update, 'logoSlots'),
    announceStatus,
  })

  async function applySpineImageSlotSource(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    loadSource: LoadCaseArtworkSource,
    initialStage: 'download' | 'read' = 'download',
  ) {
    await applyCaseArtworkSource(
      `image:spine:${side}:${slotKey}:primary`,
      initialStage,
      loadSource,
      project => project.spine[side][slotKey],
      image =>
        updateSpineImageSlot(side, slotKey, (slot) =>
          setCaseInsertImageSlotImage(slot, image),
        ),
    )
  }

  async function applySpineGroupedImageSlotSource(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    loadSource: LoadCaseArtworkSource,
    initialStage: 'download' | 'read' = 'download',
  ) {
    await applyCaseArtworkSource(
      `image:spine:${side}:${slotKey}:${slotId}`,
      initialStage,
      loadSource,
      project => project.spine[side][slotKey].find(slot => slot.id === getJewelCaseSpineSideScopedId(side, slotId)),
      image =>
        updateSpineGroupedImageSlot(
          side,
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

  function handleSpineMirroredChange(mirrored: boolean) {
    if (!setSpineMirrored(mirrored)) return
    announceStatus(
      mirrored
        ? 'Mirrored spine editing enabled.'
        : 'Mirrored spine editing disabled.',
    )
  }

  function handleSpineTitleEnabledChange(
    side: JewelCaseSpineSide,
    enabled: boolean,
  ) {
    editSpineText({ scope: 'spineTitle', side }, state => setJewelCaseSpineTitleEnabled(state, side, enabled))
  }

  function handleSpineTitleValueChange(
    side: JewelCaseSpineSide,
    value: string,
    source?: ProjectCaseInsertTextSource,
  ) {
    editSpineText({ scope: 'spineTitle', side }, state => updateJewelCaseSpineTitleValue(state, side, value, source))
  }

  function handleSpineTitleAlignChange(
    side: JewelCaseSpineSide,
    align: ProjectCaseInsertTextAlign,
  ) {
    editSpineTitlePlacement(side, state => setJewelCaseSpineTitleAlign(state, side, align))
  }

  function handleSpineTitleAvoidVisualElementsChange(
    side: JewelCaseSpineSide,
    avoidVisualElements: boolean,
  ) {
    editSpineText({ scope: 'spineTitle', side }, state => setJewelCaseSpineTitleAvoidVisualElements(state, side, avoidVisualElements))
  }

  function handleSpineTitleLayoutChange(
    side: JewelCaseSpineSide,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    editSpineTitlePlacement(side, state => updateJewelCaseSpineTitleLayoutValue(state, side, field, value))
  }

  function handleApplySpineTitleLayoutPreset(
    side: JewelCaseSpineSide,
    presetId: string,
  ) {
    editSpineTitlePlacement(side, state => applyJewelCaseSpineTitleLayoutPreset(state, side, presetId))
  }

  function handleSpineTitleOrientationChange(
    side: JewelCaseSpineSide,
    rotation: number,
  ) {
    handleSpineTitleLayoutChange(side, 'rotation', rotation)
  }

  function handleResetSpineTitleLayout(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    editSpineTitlePlacement(side, state => resetJewelCaseSpineTitleDefaultLayout(state, side))
  }

  function handleSpineTextBlockEnabledChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    enabled: boolean,
  ) {
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state => setJewelCaseSpineTextBlockEnabled(state, side, textBlockId, enabled))
  }

  function handleSpineTextBlockValueChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    value: string,
    source?: ProjectCaseInsertTextSource,
  ) {
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state => updateJewelCaseSpineTextBlockValue(state, side, textBlockId, value, source))
  }

  function handleSpineTextBlockAlignChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    align: ProjectCaseInsertTextAlign,
  ) {
    applySpineTextAction(setJewelCaseSpineTextBlockAlignValue, side, textBlockId, align)
  }

  function handleSpineTextBlockAvoidVisualElementsChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    avoidVisualElements: boolean,
  ) {
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state => setJewelCaseSpineTextBlockAvoidVisualElements(state, side, textBlockId, avoidVisualElements))
  }

  function handleSpineTextBlockLayoutChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    applySpineTextAction(updateJewelCaseSpineTextBlockLayoutValue, side, textBlockId, field, value)
  }

  function handleApplySpineTextBlockLayoutPreset(
    side: JewelCaseSpineSide,
    textBlockId: string,
    presetId: string,
  ) {
    applySpineTextAction(applyJewelCaseSpineTextBlockLayoutPreset, side, textBlockId, presetId)
  }

  function handleSpineTextBlockOrientationChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    rotation: number,
  ) {
    handleSpineTextBlockLayoutChange(side, textBlockId, 'rotation', rotation)
  }

  function handleResetSpineTextBlockLayout(
    side: JewelCaseSpineSide,
    textBlockId: string,
  ) {
    asyncWork.invalidateAll()
    applySpineTextAction(resetJewelCaseSpineTextBlockDefaultLayout, side, textBlockId)
  }

  function handleSpineTitleStyleChange(
    side: JewelCaseSpineSide,
    field: CaseInsertTextStyleField,
    value: CaseInsertTextStyleValue,
  ) {
    editSpineText({ scope: 'spineTitle', side }, state =>
      updateJewelCaseSpineTitleStyleValue(state, side, field, value))
  }

  function handleApplySpineTitleStylePreset(
    side: JewelCaseSpineSide,
    presetId: string,
  ) {
    editSpineText({ scope: 'spineTitle', side }, state =>
      applyJewelCaseSpineTitleStylePreset(state, side, presetId))
  }

  function handleResetSpineTitleStyle(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    editSpineText({ scope: 'spineTitle', side }, state =>
      resetJewelCaseSpineTitleDefaultStyle(state, side))
  }

  function handleSpineTextBlockStyleChange(
    side: JewelCaseSpineSide,
    textBlockId: string,
    field: CaseInsertTextStyleField,
    value: CaseInsertTextStyleValue,
  ) {
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state =>
      updateJewelCaseSpineTextBlockStyleValue(state, side, textBlockId, field, value))
  }

  function handleApplySpineTextBlockStylePreset(
    side: JewelCaseSpineSide,
    textBlockId: string,
    presetId: string,
  ) {
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state =>
      applyJewelCaseSpineTextBlockStylePreset(state, side, textBlockId, presetId))
  }

  function handleResetSpineTextBlockStyle(
    side: JewelCaseSpineSide,
    textBlockId: string,
  ) {
    asyncWork.invalidateAll()
    editSpineText({ scope: 'spineTextBlock', side, textBlockId }, state =>
      resetJewelCaseSpineTextBlockDefaultStyle(state, side, textBlockId))
  }

  async function handleSpineImageSlotUpload(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    await uploadCaseArtwork(
      `image:spine:${side}:${slotKey}:primary`,
      label,
      event,
      project => project.spine[side][slotKey],
      image => updateSpineImageSlot(side, slotKey, slot =>
        slotKey === 'titleArtwork'
          ? setCustomCaseInsertTitleArtworkImage(slot, image)
          : setCaseInsertImageSlotImage(slot, image)),
    )
  }

  async function handleUseSpineImageSlotSteamArtwork(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
    asset: SteamArtworkAsset,
  ) {
    await applySpineImageSlotSource(
      side,
      slotKey,
      (announce, onStage) => loadSteamArtworkCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
    )
  }

  async function handleUseSpineImageSlotLocalSteamScreenshot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
    asset: LocalSteamScreenshotAsset,
  ) {
    await applySpineImageSlotSource(
      side,
      slotKey,
      (announce, onStage) => loadLocalSteamScreenshotCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
      'read',
    )
  }

  async function handleUseSpineImageSlotWebArtwork(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
    candidate: RemoteLogoCandidate,
  ) {
    await applySpineImageSlotSource(
      side,
      slotKey,
      (announce, onStage) => loadWebArtworkCaseInsertImageSlotImage({ announceStatus: announce, candidate, label, onStage }),
    )
  }

  function handleSpineImageSlotEnabledChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    enabled: boolean,
  ) {
    applySpineImageSlotAction(
      setJewelCaseSpineImageSlotEnabled,
      side,
      slotKey,
      enabled,
    )
  }

  function handleSpineImageSlotFitChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    fit: ProjectCaseInsertImageFit,
  ) {
    applySpineImageSlotAction(
      updateJewelCaseSpineImageSlotFit,
      side,
      slotKey,
      fit,
    )
  }

  function handleSpineImageSlotLayoutChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    applySpineImageSlotAction(
      updateJewelCaseSpineImageSlotLayoutValue,
      side,
      slotKey,
      field,
      value,
    )
  }

  function handleResetSpineImageSlotLayout(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
  ) {
    asyncWork.invalidateAll()
    applySpineImageSlotAction(
      resetJewelCaseSpineImageSlotDefaultLayout,
      side,
      slotKey,
    )
  }

  function handleRestoreSpineTitleArtworkDefault(side: JewelCaseSpineSide) {
    editSpineArtwork(side, state => restoreJewelCaseSpineTitleArtworkDefault(state, side), 'titleArtwork')
    announceStatus('Restored game logo to the Steam default logo.')
  }

  function handleFitSpineImageSlotToRegion(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
  ) {
    if (slotKey !== 'background') {
      return
    }

    applySpineImageSlotAction(
      fitJewelCaseSpineImageSlotToRegionHeight,
      side,
      slotKey,
    )
    announceStatus(`Fit ${normalizeCaseInsertLabel(label)} top to bottom.`)
  }

  function handleClearSpineImageSlot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
    label: string,
  ) {
    asyncWork.invalidateAll()
    applySpineImageSlotAction(
      clearJewelCaseSpineImageSlotImage,
      side,
      slotKey,
    )
    announceStatus(`Cleared ${normalizeCaseInsertLabel(label)} image.`)
  }

  function handleAddSpineGroupedImageSlot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
  ) {
    editGroupedSlots(side, slotKey, (currentCaseInsert) =>
      updateProjectJewelCaseSpineSides(
        currentCaseInsert,
        side,
        (spineSide, targetSide) => {
          const slot = createDefaultJewelCaseSpineGroupedImageSlot(
            targetSide,
            slotKey,
            spineSide[slotKey],
          )

          return {
            ...spineSide,
            additionalArtworkEnabled: slotKey === 'artworkSlots'
              ? true
              : spineSide.additionalArtworkEnabled,
            [slotKey]: [...spineSide[slotKey], slot],
          }
        },
      ),
    )
    announceStatus(
      slotKey === 'artworkSlots'
        ? `Added ${side} spine artwork slot.`
        : slotKey === 'logoSlots'
          ? `Added ${side} spine logo slot.`
          : `Added ${side} spine mark slot.`,
    )
  }

  function spineArtworkGesture(side: JewelCaseSpineSide, target: import('./useCaseArtworkDraft.ts').CaseArtworkTarget, change: (slot: ProjectCaseInsertImageSlot, value: number) => ProjectCaseInsertImageSlot) {
    return { begin: (key: string) => artworkDraft.beginSpine(key, side, target),
      update: (key: string, value: number) => artworkDraft.update(key, slot => change(slot, value)),
      finish: artworkDraft.finish, cancel: artworkDraft.cancel }
  }

  function handleSpineAdditionalArtworkEnabledChange(
    side: JewelCaseSpineSide,
    enabled: boolean,
  ) {
    editSpineArtwork(side, (currentCaseInsert) =>
      updateProjectJewelCaseSpineSides(
        currentCaseInsert,
        side,
        (spineSide) => ({
          ...spineSide,
          additionalArtworkEnabled: enabled,
        }),
      ),
    )
  }

  function handleRemoveSpineGroupedImageSlot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    editGroupedSlots(side, slotKey, (currentCaseInsert) =>
      updateProjectJewelCaseSpineSides(
        currentCaseInsert,
        side,
        (spineSide, targetSide) => {
          const targetSlotId = getJewelCaseSpineSideScopedId(
            targetSide,
            slotId,
          )

          return {
            ...spineSide,
            [slotKey]: spineSide[slotKey].filter(
              (slot) => slot.id !== targetSlotId,
            ),
          }
        },
      ),
    )
    announceStatus(
      slotKey === 'artworkSlots'
        ? `Removed ${side} spine artwork slot.`
        : slotKey === 'logoSlots'
          ? `Removed ${side} spine logo slot.`
          : `Removed ${side} spine mark slot.`,
    )
  }

  function handleSpineGroupedImageSlotEnabledChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    enabled: boolean,
  ) {
    updateSpineGroupedImageSlot(
      side,
      slotKey,
      slotId,
      (slot) => setCaseInsertImageSlotEnabled(slot, enabled),
      {
        enableAdditionalArtwork: enabled,
      },
    )
  }

  function handleSpineGroupedImageSlotLabelChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
  ) {
    const trimmedLabel = label.trim()

    updateSpineGroupedImageSlot(
      side,
      slotKey,
      slotId,
      (slot) => ({
        ...slot,
        label: trimmedLabel || slot.label,
      }),
    )
  }

  async function handleSpineGroupedImageSlotUpload(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    await uploadCaseArtwork(
      `image:spine:${side}:${slotKey}:${slotId}`,
      label,
      event,
      project => project.spine[side][slotKey].find(slot => slot.id === getJewelCaseSpineSideScopedId(side, slotId)),
      image => updateSpineGroupedImageSlot(
        side,
        slotKey,
        slotId,
        slot => setCaseInsertImageSlotImage(slot, preserveSpineGroupedSlotSource(slotKey, slot, image)),
        { enableAdditionalArtwork: slotKey === 'artworkSlots', requireExistingSlot: true },
      ),
    )
  }

  async function handleUseSpineGroupedImageSlotSteamArtwork(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
    asset: SteamArtworkAsset,
  ) {
    await applySpineGroupedImageSlotSource(
      side,
      slotKey,
      slotId,
      (announce, onStage) => loadSteamArtworkCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
    )
  }

  async function handleUseSpineGroupedImageSlotLocalSteamScreenshot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
    asset: LocalSteamScreenshotAsset,
  ) {
    await applySpineGroupedImageSlotSource(
      side,
      slotKey,
      slotId,
      (announce, onStage) => loadLocalSteamScreenshotCaseInsertImageSlotImage({ announceStatus: announce, asset, label, onStage }),
      'read',
    )
  }

  async function handleUseSpineGroupedImageSlotWebArtwork(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
    candidate: RemoteLogoCandidate,
  ) {
    await applySpineGroupedImageSlotSource(
      side,
      slotKey,
      slotId,
      (announce, onStage) => loadWebArtworkCaseInsertImageSlotImage({ announceStatus: announce, candidate, label, onStage }),
    )
  }

  function handleSpineGroupedImageSlotFitChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    fit: ProjectCaseInsertImageFit,
  ) {
    updateSpineGroupedImageSlot(side, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotFit(slot, fit),
    )
  }

  function handleSpineGroupedImageSlotLayoutChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    updateSpineGroupedImageSlot(side, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotLayoutField(slot, field, value),
    )
  }

  function handleSpineGroupedImageSlotFrameChange(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    field: AdditionalArtworkFrameField,
    value: boolean | number | string,
  ) {
    updateSpineGroupedImageSlot(side, slotKey, slotId, (slot) =>
      updateCaseInsertImageSlotFrameField(slot, field, value),
    )
  }

  function handleResetSpineGroupedImageSlotLayout(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    updateSpineGroupedImageSlot(side, slotKey, slotId, (slot, targetSide) => ({
      ...slot, layout: getSpineGroupedImageSlotResetLayout(targetSide, slotKey, slot),
    }))
  }

  function handleResetSpineGroupedImageSlotFrame(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
  ) {
    asyncWork.invalidateAll()
    updateSpineGroupedImageSlot(
      side,
      slotKey,
      slotId,
      resetCaseInsertImageSlotFrame,
    )
  }

  function handleClearSpineGroupedImageSlot(
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
    label: string,
  ) {
    asyncWork.invalidateAll()
    updateSpineGroupedImageSlot(
      side,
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

  return {
    handleSpineMirroredChange,
    handleSpineTitleEnabledChange,
    handleSpineTitleValueChange,
    handleSpineTitleAlignChange,
    handleSpineTitleAvoidVisualElementsChange,
    handleSpineTitleLayoutChange,
    handleApplySpineTitleLayoutPreset,
    handleSpineTitleOrientationChange,
    handleResetSpineTitleLayout,
    handleSpineTitleStyleChange,
    handleApplySpineTitleStylePreset,
    handleResetSpineTitleStyle,
    handleSpineTextBlockEnabledChange,
    handleSpineTextBlockValueChange,
    handleSpineTextBlockAlignChange,
    handleSpineTextBlockAvoidVisualElementsChange,
    handleSpineTextBlockLayoutChange,
    handleApplySpineTextBlockLayoutPreset,
    handleSpineTextBlockOrientationChange,
    handleResetSpineTextBlockLayout,
    handleSpineTextBlockStyleChange,
    handleApplySpineTextBlockStylePreset,
    handleResetSpineTextBlockStyle,
    handleSpineImageSlotUpload,
    handleUseSpineImageSlotSteamArtwork,
    handleUseSpineImageSlotLocalSteamScreenshot,
    handleUseSpineImageSlotWebArtwork,
    handleSpineImageSlotEnabledChange,
    handleSpineImageSlotFitChange,
    handleSpineImageSlotLayoutChange,
    handleResetSpineImageSlotLayout,
    handleRestoreSpineTitleArtworkDefault,
    handleFitSpineImageSlotToRegion,
    handleClearSpineImageSlot,
    handleSpineSteamBannerEnabledChange,
    handleSpineSteamBannerLockupUpload,
    handleClearSpineSteamBannerLockup,
    bannerRangeGesture: (side: JewelCaseSpineSide, field: import('../caseInsert/steamBanner.ts').CaseInsertSteamBannerLayoutField) =>
      createCaseBannerRangeGesture(artworkDraft, { side }, field),
    handleSpineSteamBannerLockupLayoutChange,
    handleResetSpineSteamBannerLockupLayout,
    handleSpineSteamBannerUseTextFallbackChange,
    handleSpineSteamBannerFallbackTextChange,
    handleSpineSteamBannerColorChange,
    handleResetSpineSteamBannerColors,
    handleSpineAdditionalArtworkEnabledChange,
    getSpinePrimaryArtworkLayoutGesture: (side: JewelCaseSpineSide, primary: JewelCaseSpineImageSlotKey, field: keyof ProjectCaseInsertLayout) =>
      spineArtworkGesture(side, { primary }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    getMarkLayoutGesture: (side: JewelCaseSpineSide, id: string, field: keyof ProjectCaseInsertLayout) =>
      spineArtworkGesture(side, { slotId: id, collection: 'markSlots' }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    applyMarkLayoutPreset: (side: JewelCaseSpineSide, id: string, preset: Pick<ProjectCaseInsertLayout, 'x' | 'y' | 'scale'>) =>
      updateSpineGroupedImageSlot(side, 'markSlots', id, slot => ({ ...slot, layout: { ...slot.layout, x: preset.x, y: preset.y, scale: preset.scale } })),
    getSpineLogoLayoutGesture: (side: JewelCaseSpineSide, id: string, field: keyof ProjectCaseInsertLayout) =>
      spineArtworkGesture(side, { slotId: id, collection: 'logoSlots' }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    handleSpineLogoPositionChange: (side: JewelCaseSpineSide, id: string, point: { x: number; y: number }) =>
      updateSpineGroupedImageSlot(side, 'logoSlots', id, slot => updateCaseInsertImageSlotLayoutPosition(slot, point)),
    getSpineArtworkLayoutGesture: (side: JewelCaseSpineSide, id: string, field: keyof ProjectCaseInsertLayout) =>
      spineArtworkGesture(side, { slotId: id }, (slot, value) => updateCaseInsertImageSlotLayoutField(slot, field, value)),
    getSpineArtworkFrameGesture: (side: JewelCaseSpineSide, id: string, field: AdditionalArtworkFrameField) =>
      spineArtworkGesture(side, { slotId: id }, (slot, value) => updateCaseInsertImageSlotFrameField(slot, field, value)),
    handleAddSpineGroupedImageSlot,
    handleAddSpineAdditionalLogoSlot,
    handleRemoveSpineGroupedImageSlot,
    handleSpineGroupedImageSlotEnabledChange,
    handleSpineGroupedImageSlotLabelChange,
    handleSpineGroupedImageSlotUpload,
    handleUseSpineGroupedImageSlotSteamArtwork,
    handleUseSpineGroupedImageSlotLocalSteamScreenshot,
    handleUseSpineGroupedImageSlotWebArtwork,
    handleSpineGroupedImageSlotFitChange,
    handleSpineGroupedImageSlotLayoutChange,
    handleSpineGroupedImageSlotFrameChange,
    handleResetSpineGroupedImageSlotLayout,
    handleResetSpineGroupedImageSlotFrame,
    handleClearSpineGroupedImageSlot,
    handleSpinePrimaryLogoSlotEnabledChange,
    handleSpinePrimaryLogoSlotUpload,
    handleSpinePrimaryLogoSlotLayoutChange,
    handleResetSpinePrimaryLogoSlotLayout,
    handleClearSpinePrimaryLogoSlot,
    handleUseSpineLogoCandidate,
  }
}

export type JewelCaseSpineEditorActions = ReturnType<
  typeof useJewelCaseSpineEditor
>
