import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { InteractionPerformanceContext } from '../diagnostics/InteractionPerformanceContext.ts'
import { observeInteraction } from '../diagnostics/interactionPerformanceObserver.ts'
import { useContext, useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { SteamLogoPlacement } from '../discText/index'
import {
  completeDiscGuidedSlotWhenSatisfied,
  DISC_GUIDED_COMPLETION_SLOT_IDS,
  ignoreDiscGuidedSlotCompletion,
  isDiscGuidedTitleArtworkOwnerSatisfied,
  type DiscGuidedSlotCompletionHandler,
} from '../guidedPresets/discGuidedCompletion.ts'
import {
  clampProjectTitleArtworkToSafeZone,
  clampTitleArtworkLayoutToSafeZone,
} from '../layout/discElementSafeZone'
import {
  createDefaultProjectTitleArtwork,
  resetProjectTitleArtworkLayout,
  restoreTitleArtworkDefaultSteamLogo,
  setCustomTitleArtworkImage,
  setTitleArtworkLayout,
  updateTitleArtworkLayoutField,
  type TitleArtworkLayoutField,
} from '../project/projectTitleArtwork'
import type { ProjectTitleArtwork } from '../project/projectTypes'
import { createSteamTitleArtworkImport, type SteamTitleArtworkImportResult } from '../steam/steamTitleArtworkImport'
import type { SteamImportedGame } from '../steam/steamApi'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'

type UseTitleArtworkOptions = {
  selectedDiscTemplate: DiscTemplate
  steamLogoPlacement: SteamLogoPlacement
  announceStatus: (message: string) => void
  applyActivePresetPlacement?: (
    titleArtwork: ProjectTitleArtwork,
  ) => ProjectTitleArtwork | null
  commitLayoutReset?: (layout: ProjectTitleArtwork['layout']) => boolean
  onDiscGuidedSlotCompleted?: DiscGuidedSlotCompletionHandler
}

export function useTitleArtwork({
  selectedDiscTemplate,
  steamLogoPlacement,
  announceStatus,
  applyActivePresetPlacement = (titleArtwork) => titleArtwork,
  commitLayoutReset,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseTitleArtworkOptions) {
  const interactionObserver = useContext(InteractionPerformanceContext)
  const asyncWork = useProjectAsyncWork()
  const [projectTitleArtwork, setProjectTitleArtwork] = useState<ProjectTitleArtwork>(() =>
    createDefaultProjectTitleArtwork(selectedDiscTemplate, steamLogoPlacement),
  )
  const projectTitleArtworkRef = useRef(projectTitleArtwork)

  useEffect(() => {
    projectTitleArtworkRef.current = projectTitleArtwork
  }, [projectTitleArtwork])

  function commitProjectTitleArtwork(titleArtwork: ProjectTitleArtwork) {
    projectTitleArtworkRef.current = titleArtwork
    setProjectTitleArtwork(titleArtwork)
  }

  function applySemanticTitleArtworkChange(
    titleArtwork: ProjectTitleArtwork,
  ) {
    const fittedTitleArtwork = applyActivePresetPlacement(titleArtwork) ?? {
      ...titleArtwork,
      layout: preserveDiscPointOwnerPlacement(
        titleArtwork.layout,
        projectTitleArtworkRef.current.layout,
      ),
    }
    commitProjectTitleArtwork(fittedTitleArtwork)
    return fittedTitleArtwork
  }

  function clampProjectTitleArtworkToTemplate(template: DiscTemplate) {
    setProjectTitleArtwork((currentTitleArtwork) =>
      clampProjectTitleArtworkToSafeZone(currentTitleArtwork, template),
    )
  }

  function resetProjectTitleArtwork(
    template: DiscTemplate = selectedDiscTemplate,
    placement: SteamLogoPlacement = steamLogoPlacement,
  ) {
    asyncWork.invalidateAll()
    setProjectTitleArtwork(
      createDefaultProjectTitleArtwork(template, placement),
    )
  }

  function resetTitleArtworkLayoutForPlacement(placement: SteamLogoPlacement) {
    asyncWork.invalidateAll()
    setProjectTitleArtwork((currentTitleArtwork) =>
      clampProjectTitleArtworkToSafeZone(
        resetProjectTitleArtworkLayout(
          currentTitleArtwork,
          selectedDiscTemplate,
          placement,
        ),
        selectedDiscTemplate,
      ),
    )
  }

  function handleTitleArtworkLayoutChange(
    field: TitleArtworkLayoutField,
    value: boolean | number,
  ) {
    const interaction = field === 'scale' && interactionObserver
      ? observeInteraction(() => interactionObserver.begin('disc-title-artwork-scale')) : undefined
    const previousScale = projectTitleArtworkRef.current.layout.scale
    const nextTitleArtwork = updateTitleArtworkLayoutField(
      projectTitleArtworkRef.current,
      field,
      value,
    )
    const nextLayout = clampTitleArtworkLayoutToSafeZone(
      nextTitleArtwork.layout,
      selectedDiscTemplate,
      nextTitleArtwork.imageSize,
    )
    const clampedTitleArtwork = setTitleArtworkLayout(
      nextTitleArtwork,
      nextLayout,
    )
    let finalTitleArtwork = clampedTitleArtwork
    if (field === 'enabled' && value === true) {
      finalTitleArtwork = applySemanticTitleArtworkChange(clampedTitleArtwork)
    } else {
      commitProjectTitleArtwork(clampedTitleArtwork)
    }

    if (interactionObserver && interaction) observeInteraction(() => interactionObserver.expect(
      interaction, finalTitleArtwork, previousScale !== finalTitleArtwork.layout.scale,
    ))

    if (field === 'enabled' && value === true) {
      completeDiscGuidedSlotWhenSatisfied(
        onDiscGuidedSlotCompleted,
        DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle,
        isDiscGuidedTitleArtworkOwnerSatisfied(finalTitleArtwork),
      )
    }
  }

  function handleResetTitleArtworkLayout() {
    if (commitLayoutReset) {
      const reset = clampProjectTitleArtworkToSafeZone(
        resetProjectTitleArtworkLayout(projectTitleArtworkRef.current, selectedDiscTemplate, steamLogoPlacement),
        selectedDiscTemplate,
      )
      if (!commitLayoutReset(reset.layout)) return
      asyncWork.invalidateAll()
    } else {
      resetTitleArtworkLayoutForPlacement(steamLogoPlacement)
    }
    announceStatus('Reset title artwork layout.')
  }

  function handleRestoreTitleArtworkDefault() {
    const nextTitleArtwork = applySemanticTitleArtworkChange(
      clampProjectTitleArtworkToSafeZone(
        restoreTitleArtworkDefaultSteamLogo(projectTitleArtworkRef.current),
        selectedDiscTemplate,
      ),
    )
    completeDiscGuidedSlotWhenSatisfied(
      onDiscGuidedSlotCompleted,
      DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle,
      isDiscGuidedTitleArtworkOwnerSatisfied(nextTitleArtwork),
    )
    announceStatus('Restored game logo to the Steam default logo.')
  }

  const imageImport = useDiscImageImport(projectTitleArtwork, asyncWork, 'image.disc-title-import', announceStatus)

  async function handleTitleArtworkUpload(event: ChangeEvent<HTMLInputElement>) {
    return imageImport.upload({
      event,
      lane: 'title-artwork',
      selectSize: state => state.imageSize,
      readFailureMessage: 'Game logo image could not be read.',
      invalidFileMessage: 'Choose an image file for the game logo.',
      successMessage: () => `Custom game logo artwork selected.`,
      apply: (importedImage) => {
        const nextTitleArtwork = applySemanticTitleArtworkChange(
          clampProjectTitleArtworkToSafeZone(
            setCustomTitleArtworkImage(
              projectTitleArtworkRef.current,
              importedImage,
              selectedDiscTemplate,
              steamLogoPlacement,
            ),
            selectedDiscTemplate,
          ),
        )
        completeDiscGuidedSlotWhenSatisfied(
          onDiscGuidedSlotCompleted,
          DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle,
          isDiscGuidedTitleArtworkOwnerSatisfied(nextTitleArtwork),
        )
      },
    })
  }

  function prepareSteamTitleArtworkImport(importedGame: SteamImportedGame) {
    return createSteamTitleArtworkImport(
      importedGame,
      projectTitleArtworkRef.current,
      selectedDiscTemplate,
      steamLogoPlacement,
    )
  }

  function applySteamTitleArtworkImport(titleArtworkImport: SteamTitleArtworkImportResult) {
    const fittedTitleArtwork = titleArtworkImport.placementRefitRequired
      ? applySemanticTitleArtworkChange(titleArtworkImport.titleArtwork)
      : titleArtworkImport.titleArtwork
    if (!titleArtworkImport.placementRefitRequired) {
      commitProjectTitleArtwork(fittedTitleArtwork)
    }

    completeDiscGuidedSlotWhenSatisfied(
      onDiscGuidedSlotCompleted,
      DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle,
      isDiscGuidedTitleArtworkOwnerSatisfied(fittedTitleArtwork),
    )

    return {
      ...titleArtworkImport,
      titleArtwork: fittedTitleArtwork,
    }
  }

  return {
    projectTitleArtwork,
    setProjectTitleArtwork,
    clampProjectTitleArtworkToTemplate,
    resetProjectTitleArtwork,
    resetTitleArtworkLayoutForPlacement,
    handleTitleArtworkLayoutChange,
    handleResetTitleArtworkLayout,
    handleRestoreTitleArtworkDefault,
    handleTitleArtworkUpload,
    prepareSteamTitleArtworkImport,
    applySteamTitleArtworkImport,
  }
}
