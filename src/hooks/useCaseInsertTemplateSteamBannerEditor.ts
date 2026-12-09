import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import type {
  ChangeEvent,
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
  editBanner: (target: CaseInsertTemplatePaneId, update: (state: ProjectJewelCaseState) => ProjectJewelCaseState) => boolean
  announceStatus: (message: string) => void
}

export function useCaseInsertTemplateSteamBannerEditor({
  uploadCaseArtwork,
  editBanner,
  announceStatus,
}: UseCaseInsertTemplateSteamBannerEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handleSteamBannerEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    enabled: boolean,
  ) {
    editBanner(paneId, (currentCaseInsert) =>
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
      image => editBanner(paneId, state => setCustomCaseInsertTemplateSteamBannerLockupImage(state, paneId, image)),
      { workflowId: 'image.case-banner-import', successMessage: () => 'Applied the Steam banner lockup.' },
    )
  }

  function handleClearSteamBannerLockup(paneId: CaseInsertTemplatePaneId) {
    asyncWork.invalidateAll()
    editBanner(paneId, (currentCaseInsert) =>
      resetCaseInsertTemplateSteamBannerLockupImage(currentCaseInsert, paneId),
    )
    announceStatus('Reset Steam banner lockup image to the default asset.')
  }

  function handleSteamBannerLockupLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    field: CaseInsertSteamBannerLayoutField,
    value: number,
  ) {
    editBanner(paneId, (currentCaseInsert) =>
      updateCaseInsertTemplateSteamBannerLockupLayoutValue(
        currentCaseInsert, paneId, field, value,
      ),
    )
  }

  function handleResetSteamBannerLockupLayout(
    paneId: CaseInsertTemplatePaneId,
  ) {
    asyncWork.invalidateAll()
    editBanner(paneId, (currentCaseInsert) =>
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
    editBanner(paneId, (currentCaseInsert) =>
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
    editBanner(paneId, (currentCaseInsert) =>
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
    editBanner(paneId, (currentCaseInsert) =>
      updateCaseInsertTemplateSteamBannerColor(
        currentCaseInsert, paneId, field, value,
      ),
    )
  }

  function handleResetSteamBannerColors(paneId: CaseInsertTemplatePaneId) {
    asyncWork.invalidateAll()
    editBanner(paneId, (currentCaseInsert) =>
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
