import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type {
  ChangeEvent,
} from 'react'
import {
  getCaseInsertPrimaryLogoLabel,
  getCaseInsertPrimaryLogoSlot,
} from '../caseInsert/brandingLogoSlots'
import {
  normalizeCaseInsertLabel,
} from '../caseInsert/labelText'
import {
  createLogoCandidateCaseInsertImageSlotImage,
} from '../caseInsert/imageSlotSourceImport'
import {
  addJewelCaseSpineAdditionalLogoSlot,
  clearJewelCaseSpinePrimaryLogoSlotImage,
  resetJewelCaseSpinePrimaryLogoSlotDefaultLayout,
  setJewelCaseSpinePrimaryLogoSlotEnabled,
  setJewelCaseSpinePrimaryLogoSlotImage,
  updateJewelCaseSpinePrimaryLogoSlotLayoutValue,
} from '../caseInsert/jewelCaseSpineLogoActions'
import type {
  JewelCaseSpineSide,
} from '../caseInsert/types'
import type {
  LogoAssetKey,
} from '../project/projectLogoAssets'
import type {
  ProjectCaseInsertLayout,
  ProjectJewelCaseState,
} from '../project/projectTypes'
import type {
  RemoteLogoCandidate,
} from '../steam/steamLogoCandidates'

type UseJewelCaseSpineLogoEditorOptions = {
  uploadCaseArtwork: ReturnType<typeof useCaseArtworkUpload>['upload']
  applyCaseArtworkSource: ReturnType<typeof useCaseArtworkUpload>['applySource']
  editLogos: (side: JewelCaseSpineSide, update: (state: ProjectJewelCaseState) => ProjectJewelCaseState) => boolean
  announceStatus: (message: string) => void
}

export function useJewelCaseSpineLogoEditor({
  uploadCaseArtwork,
  applyCaseArtworkSource,
  editLogos,
  announceStatus,
}: UseJewelCaseSpineLogoEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handleAddSpineAdditionalLogoSlot(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
  ) {
    editLogos(side, (currentCaseInsert) =>
      addJewelCaseSpineAdditionalLogoSlot(currentCaseInsert, side, logoKey),
    )
    announceStatus(`Added ${side} spine additional ${logoKey} logo.`)
  }

  function handleSpinePrimaryLogoSlotEnabledChange(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
    enabled: boolean,
  ) {
    editLogos(side, (currentCaseInsert) =>
      setJewelCaseSpinePrimaryLogoSlotEnabled(
        currentCaseInsert,
        side,
        logoKey,
        enabled,
      ),
    )
  }

  async function handleSpinePrimaryLogoSlotUpload(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    return uploadCaseArtwork(
      `image:spine:${side}:logo:${logoKey}`,
      getCaseInsertPrimaryLogoLabel(logoKey),
      event,
      state => getCaseInsertPrimaryLogoSlot(state.spine[side], logoKey),
      image => editLogos(side, state => setJewelCaseSpinePrimaryLogoSlotImage(state, side, logoKey, image)),
      { workflowId: 'image.case-logo-import', successMessage: label => `Selected ${side} spine ${label} image.` },
    )
  }

  function handleSpinePrimaryLogoSlotLayoutChange(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    editLogos(side, (currentCaseInsert) =>
      updateJewelCaseSpinePrimaryLogoSlotLayoutValue(
        currentCaseInsert,
        side,
        logoKey,
        field,
        value,
      ),
    )
  }

  function handleResetSpinePrimaryLogoSlotLayout(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
  ) {
    asyncWork.invalidateAll()
    editLogos(side, (currentCaseInsert) =>
      resetJewelCaseSpinePrimaryLogoSlotDefaultLayout(
        currentCaseInsert,
        side,
        logoKey,
      ),
    )
  }

  function handleClearSpinePrimaryLogoSlot(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
  ) {
    asyncWork.invalidateAll()
    editLogos(side, (currentCaseInsert) =>
      clearJewelCaseSpinePrimaryLogoSlotImage(
        currentCaseInsert,
        side,
        logoKey,
      ),
    )
    announceStatus(
      `Cleared ${side} spine ${normalizeCaseInsertLabel(getCaseInsertPrimaryLogoLabel(logoKey))} image.`,
    )
  }

  async function handleUseSpineLogoCandidate(
    side: JewelCaseSpineSide,
    logoKey: LogoAssetKey,
    candidate: RemoteLogoCandidate,
  ) {
    const label = normalizeCaseInsertLabel(getCaseInsertPrimaryLogoLabel(logoKey))
    return applyCaseArtworkSource(
      `image:spine:${side}:logo:${logoKey}`,
      'download',
      async (announce, onStage) => {
        announce(`Adding ${candidate.label} to the ${side} spine...`)
        return {
          image: await createLogoCandidateCaseInsertImageSlotImage(candidate, onStage),
          successStatus: `Added ${candidate.label} as the ${side} spine ${label}.`,
        }
      },
      state => getCaseInsertPrimaryLogoSlot(state.spine[side], logoKey),
      image => editLogos(side, state => setJewelCaseSpinePrimaryLogoSlotImage(state, side, logoKey, image)),
      'image.case-logo-candidate-import',
    )
  }

  return {
    handleAddSpineAdditionalLogoSlot,
    handleSpinePrimaryLogoSlotEnabledChange,
    handleSpinePrimaryLogoSlotUpload,
    handleSpinePrimaryLogoSlotLayoutChange,
    handleResetSpinePrimaryLogoSlotLayout,
    handleClearSpinePrimaryLogoSlot,
    handleUseSpineLogoCandidate,
  }
}
