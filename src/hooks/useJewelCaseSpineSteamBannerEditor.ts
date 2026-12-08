import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import type {
  ChangeEvent,
  Dispatch,
  SetStateAction,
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
  setProjectJewelCase: Dispatch<SetStateAction<ProjectJewelCaseState>>
  announceStatus: (message: string) => void
}

export function useJewelCaseSpineSteamBannerEditor({
  uploadCaseArtwork,
  setProjectJewelCase,
  announceStatus,
}: UseJewelCaseSpineSteamBannerEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handleSpineSteamBannerEnabledChange(
    side: JewelCaseSpineSide,
    enabled: boolean,
  ) {
    setProjectJewelCase((state) =>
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
      image => setProjectJewelCase(state => setCustomJewelCaseSpineSteamBannerLockupImage(state, side, image)),
      { workflowId: 'image.case-banner-import', successMessage: () => `Applied the ${side} spine Steam banner icon.` },
    )
  }

  function handleClearSpineSteamBannerLockup(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    setProjectJewelCase((state) =>
      resetJewelCaseSpineSteamBannerLockupImage(state, side),
    )
    announceStatus(`Reset ${side} spine Steam banner icon to the default asset.`)
  }

  function handleSpineSteamBannerLockupLayoutChange(
    side: JewelCaseSpineSide,
    field: CaseInsertSteamBannerLayoutField,
    value: number,
  ) {
    setProjectJewelCase((state) =>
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
    setProjectJewelCase((state) =>
      resetJewelCaseSpineSteamBannerLockupDefaultLayout(state, side),
    )
    announceStatus(`Reset ${side} spine Steam banner icon layout.`)
  }

  function handleSpineSteamBannerUseTextFallbackChange(
    side: JewelCaseSpineSide,
    useTextFallback: boolean,
  ) {
    setProjectJewelCase((state) =>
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
    setProjectJewelCase((state) =>
      updateJewelCaseSpineSteamBannerFallbackText(state, side, fallbackText),
    )
  }

  function handleSpineSteamBannerColorChange(
    side: JewelCaseSpineSide,
    field: CaseInsertSteamBannerColorField,
    value: string,
  ) {
    setProjectJewelCase((state) =>
      updateJewelCaseSpineSteamBannerColor(state, side, field, value),
    )
  }

  function handleResetSpineSteamBannerColors(side: JewelCaseSpineSide) {
    asyncWork.invalidateAll()
    setProjectJewelCase((state) =>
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
