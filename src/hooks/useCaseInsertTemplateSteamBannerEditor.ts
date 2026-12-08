import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import type {
  ChangeEvent,
  Dispatch,
  SetStateAction,
} from 'react'
import type {
  CaseInsertSteamBannerColorField,
  CaseInsertSteamBannerLayoutField,
} from '../caseInsert/steamBanner'
import {
  resetCaseInsertTemplateSteamBannerColors,
  resetCaseInsertTemplateSteamBannerLockupDefaultLayout,
  resetCaseInsertTemplateSteamBannerLockupImage,
  setCaseInsertTemplateSteamBannerEnabled,
  setCaseInsertTemplateSteamBannerUseTextFallback,
  setCustomCaseInsertTemplateSteamBannerLockupImage,
  updateCaseInsertTemplateSteamBannerColor,
  updateCaseInsertTemplateSteamBannerFallbackText,
  updateCaseInsertTemplateSteamBannerLockupLayoutValue,
} from '../caseInsert/templateSurfaceSteamBannerActions'
import type {
  CaseInsertTemplatePaneId,
} from '../caseInsert/templateSurfaces'
import type {
  ProjectJewelCaseState,
} from '../project/projectTypes'

type UseCaseInsertTemplateSteamBannerEditorOptions = {
  uploadCaseArtwork: ReturnType<typeof useCaseArtworkUpload>['upload']
  setProjectJewelCase: Dispatch<SetStateAction<ProjectJewelCaseState>>
  announceStatus: (message: string) => void
}

export function useCaseInsertTemplateSteamBannerEditor({
  uploadCaseArtwork,
  setProjectJewelCase,
  announceStatus,
}: UseCaseInsertTemplateSteamBannerEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handleSteamBannerEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    enabled: boolean,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      setCaseInsertTemplateSteamBannerEnabled(currentCaseInsert, paneId, enabled),
    )
  }

  async function handleSteamBannerLockupUpload(
    paneId: CaseInsertTemplatePaneId,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    return uploadCaseArtwork(
      `image:case:${paneId}:steam-banner`,
      'Steam banner lockup',
      event,
      state => ({ imageSize: state.templates[paneId].steamBanner.lockupImageSize }),
      image => setProjectJewelCase(state => setCustomCaseInsertTemplateSteamBannerLockupImage(state, paneId, image)),
      { workflowId: 'image.case-banner-import', successMessage: () => 'Applied the Steam banner lockup.' },
    )
  }

  function handleClearSteamBannerLockup(paneId: CaseInsertTemplatePaneId) {
    asyncWork.invalidateAll()
    setProjectJewelCase((currentCaseInsert) =>
      resetCaseInsertTemplateSteamBannerLockupImage(currentCaseInsert, paneId),
    )
    announceStatus('Reset Steam banner lockup image to the default asset.')
  }

  function handleSteamBannerLockupLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    field: CaseInsertSteamBannerLayoutField,
    value: number,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      updateCaseInsertTemplateSteamBannerLockupLayoutValue(
        currentCaseInsert, paneId, field, value,
      ),
    )
  }

  function handleResetSteamBannerLockupLayout(
    paneId: CaseInsertTemplatePaneId,
  ) {
    asyncWork.invalidateAll()
    setProjectJewelCase((currentCaseInsert) =>
      resetCaseInsertTemplateSteamBannerLockupDefaultLayout(
        currentCaseInsert, paneId,
      ),
    )
    announceStatus('Reset Steam banner lockup layout to the default position.')
  }

  function handleSteamBannerUseTextFallbackChange(
    paneId: CaseInsertTemplatePaneId,
    useTextFallback: boolean,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      setCaseInsertTemplateSteamBannerUseTextFallback(
        currentCaseInsert, paneId, useTextFallback,
      ),
    )
    announceStatus(
      useTextFallback
        ? 'Using saved text for the Steam banner lockup.'
        : 'Using the Steam banner lockup image.',
    )
  }

  function handleSteamBannerFallbackTextChange(
    paneId: CaseInsertTemplatePaneId,
    fallbackText: string,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      updateCaseInsertTemplateSteamBannerFallbackText(
        currentCaseInsert, paneId, fallbackText,
      ),
    )
  }

  function handleSteamBannerColorChange(
    paneId: CaseInsertTemplatePaneId,
    field: CaseInsertSteamBannerColorField,
    value: string,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      updateCaseInsertTemplateSteamBannerColor(
        currentCaseInsert, paneId, field, value,
      ),
    )
  }

  function handleResetSteamBannerColors(paneId: CaseInsertTemplatePaneId) {
    asyncWork.invalidateAll()
    setProjectJewelCase((currentCaseInsert) =>
      resetCaseInsertTemplateSteamBannerColors(currentCaseInsert, paneId),
    )
    announceStatus('Reset Steam banner colors to the default palette.')
  }

  return {
    handleSteamBannerEnabledChange,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
  }
}
