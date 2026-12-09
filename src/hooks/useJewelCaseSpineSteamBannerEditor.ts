import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import type {
  ChangeEvent,
} from 'react'
import {
  resetJewelCaseSpineSteamBannerColors,
  resetJewelCaseSpineSteamBannerLockupDefaultLayout,
  resetJewelCaseSpineSteamBannerLockupImage,
  setCustomJewelCaseSpineSteamBannerLockupImage,
  setJewelCaseSpineSteamBannerEnabled,
  setJewelCaseSpineSteamBannerUseTextFallback,
  updateJewelCaseSpineSteamBannerColor,
  updateJewelCaseSpineSteamBannerFallbackText,
  updateJewelCaseSpineSteamBannerLockupLayoutValue,
} from '../caseInsert/jewelCaseSpineSteamBannerActions'
import type {
  CaseInsertSteamBannerColorField,
  CaseInsertSteamBannerLayoutField,
} from '../caseInsert/steamBanner'
import type { JewelCaseSpineSide } from '../caseInsert/types'
import type {
  ProjectJewelCaseState,
} from '../project/projectTypes'

type UseJewelCaseSpineSteamBannerEditorOptions = {
  uploadCaseArtwork: ReturnType<typeof useCaseArtworkUpload>['upload']
  editBanner: (target: JewelCaseSpineSide, update: (state: ProjectJewelCaseState) => ProjectJewelCaseState) => boolean
  announceStatus: (message: string) => void
}

export function useJewelCaseSpineSteamBannerEditor({
  uploadCaseArtwork,
  editBanner,
  announceStatus,
}: UseJewelCaseSpineSteamBannerEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handleSpineSteamBannerEnabledChange(
    side: JewelCaseSpineSide,
    enabled: boolean,
  ) {
    editBanner(side, (state) =>
      setJewelCaseSpineSteamBannerEnabled(state, side, enabled),
    )
  }

  async function handleSpineSteamBannerLockupUpload(
    side: JewelCaseSpineSide,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    return uploadCaseArtwork(
      `image:spine:${side}:steam-banner`,
      'Steam spine banner icon',
      event,
      state => ({ imageSize: state.spine[side].steamBanner.lockupImageSize }),
      image => editBanner(side, state => setCustomJewelCaseSpineSteamBannerLockupImage(state, side, image)),
      { workflowId: 'image.case-banner-import', successMessage: () => `Applied the ${side} spine Steam banner icon.` },
    )
  }

  function handleClearSpineSteamBannerLockup(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    editBanner(side, (state) =>
      resetJewelCaseSpineSteamBannerLockupImage(state, side),
    )
    announceStatus(`Reset ${side} spine Steam banner icon to the default asset.`)
  }

  function handleSpineSteamBannerLockupLayoutChange(
    side: JewelCaseSpineSide,
    field: CaseInsertSteamBannerLayoutField,
    value: number,
  ) {
    editBanner(side, (state) =>
      updateJewelCaseSpineSteamBannerLockupLayoutValue(
        state,
        side,
        field,
        value,
      ),
    )
  }

  function handleResetSpineSteamBannerLockupLayout(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    editBanner(side, (state) =>
      resetJewelCaseSpineSteamBannerLockupDefaultLayout(state, side),
    )
    announceStatus(`Reset ${side} spine Steam banner icon layout.`)
  }

  function handleSpineSteamBannerUseTextFallbackChange(
    side: JewelCaseSpineSide,
    useTextFallback: boolean,
  ) {
    editBanner(side, (state) =>
      setJewelCaseSpineSteamBannerUseTextFallback(
        state,
        side,
        useTextFallback,
      ),
    )
    announceStatus(
      useTextFallback
        ? `Using saved text for the ${side} spine Steam banner.`
        : `Using the ${side} spine Steam banner icon.`,
    )
  }

  function handleSpineSteamBannerFallbackTextChange(
    side: JewelCaseSpineSide,
    fallbackText: string,
  ) {
    editBanner(side, (state) =>
      updateJewelCaseSpineSteamBannerFallbackText(state, side, fallbackText),
    )
  }

  function handleSpineSteamBannerColorChange(
    side: JewelCaseSpineSide,
    field: CaseInsertSteamBannerColorField,
    value: string,
  ) {
    editBanner(side, (state) =>
      updateJewelCaseSpineSteamBannerColor(state, side, field, value),
    )
  }

  function handleResetSpineSteamBannerColors(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    editBanner(side, (state) =>
      resetJewelCaseSpineSteamBannerColors(state, side),
    )
    announceStatus(`Reset ${side} spine Steam banner colors.`)
  }

  return {
    handleSpineSteamBannerEnabledChange,
    handleSpineSteamBannerLockupUpload,
    handleClearSpineSteamBannerLockup,
    handleSpineSteamBannerLockupLayoutChange,
    handleResetSpineSteamBannerLockupLayout,
    handleSpineSteamBannerUseTextFallbackChange,
    handleSpineSteamBannerFallbackTextChange,
    handleSpineSteamBannerColorChange,
    handleResetSpineSteamBannerColors,
  }
}
