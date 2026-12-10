import { useDiscArtworkDraft } from './useDiscArtworkDraft.ts'
import type { DiscTitleArtworkEdit } from '../lifecycle/canonicalProject.ts'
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
  commitArtwork?: (before: ProjectTitleArtwork, edit: Omit<DiscTitleArtworkEdit, 'kind'>, accept: () => void) => boolean
  commitLayoutReset?: (layout: ProjectTitleArtwork['layout']) => boolean
  onDiscGuidedSlotCompleted?: DiscGuidedSlotCompletionHandler
}

export function useTitleArtwork({
  selectedDiscTemplate,
  steamLogoPlacement,
  announceStatus,
  applyActivePresetPlacement = (titleArtwork) => titleArtwork,
  commitArtwork,
  commitLayoutReset,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseTitleArtworkOptions) {
  const interactionObserver = useContext(InteractionPerformanceContext)
  const asyncWork = useProjectAsyncWork()
  const [projectTitleArtwork, setProjectTitleArtwork] = useState<ProjectTitleArtwork>(() =>
    createDefaultProjectTitleArtwork(selectedDiscTemplate, steamLogoPlacement),
  )
  const { controller: draft, value: draftValue } = useDiscArtworkDraft<ProjectTitleArtwork>()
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
    return fittedTitleArtwork
  }

  function acceptUserArtwork(artwork: ProjectTitleArtwork, change: DiscTitleArtworkEdit['change'], allowCompletion: boolean) {
    const completeSlot = allowCompletion && isDiscGuidedTitleArtworkOwnerSatisfied(artwork)
    if (commitArtwork) return commitArtwork(projectTitleArtworkRef.current, { change, layout: artwork.layout, completeSlot },
      () => commitProjectTitleArtwork(artwork))
    commitProjectTitleArtwork(artwork)
    completeDiscGuidedSlotWhenSatisfied(onDiscGuidedSlotCompleted, DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle, completeSlot)
    return true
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

  function planTitleArtworkLayoutForPlacement(placement: SteamLogoPlacement) {
    return clampProjectTitleArtworkToSafeZone(
      resetProjectTitleArtworkLayout(projectTitleArtworkRef.current, selectedDiscTemplate, placement),
      selectedDiscTemplate,
    )
  }

  function acceptTitleArtworkPlacement(artwork: ProjectTitleArtwork) {
    asyncWork.invalidateAll()
    commitProjectTitleArtwork(artwork)
  }

  function beginGeometry(key: string) {
    return draft.begin(key, projectTitleArtworkRef.current, value => acceptUserArtwork(value, { kind: 'layout' }, false))
  }

  function titleArtworkRangeGesture(field: 'x' | 'y' | 'scale') {
    return {
      begin: beginGeometry,
      update: (key: string, value: number) => draft.update(key, current => changeLayout(current, field, value)),
      finish: draft.finish, cancel: draft.cancel,
    }
  }

  function changeLayout(current: ProjectTitleArtwork, field: TitleArtworkLayoutField, value: boolean | number) {
    const nextTitleArtwork = updateTitleArtworkLayoutField(
      current,
      field,
      value,
    )
    const nextLayout = clampTitleArtworkLayoutToSafeZone(
      nextTitleArtwork.layout,
      selectedDiscTemplate,
      nextTitleArtwork.imageSize,
    )
    return setTitleArtworkLayout(
      nextTitleArtwork,
      nextLayout,
    )
  }

  function handleTitleArtworkLayoutChange(
    field: TitleArtworkLayoutField,
    value: boolean | number,
  ) {
    const interaction = field === 'scale' && interactionObserver
      ? observeInteraction(() => interactionObserver.begin('disc-title-artwork-scale')) : undefined
    const previousScale = projectTitleArtworkRef.current.layout.scale
    const clampedTitleArtwork = changeLayout(projectTitleArtworkRef.current, field, value)
    let finalTitleArtwork = clampedTitleArtwork
    if (field === 'enabled' && value === true) {
      finalTitleArtwork = applySemanticTitleArtworkChange(clampedTitleArtwork)
    }
    if (!acceptUserArtwork(finalTitleArtwork, { kind: 'layout' }, field === 'enabled' && value === true)) return

    if (interactionObserver && interaction) observeInteraction(() => interactionObserver.expect(
      interaction, finalTitleArtwork, previousScale !== finalTitleArtwork.layout.scale,
    ))
  }

  function handleResetTitleArtworkLayout() {
    const reset = planTitleArtworkLayoutForPlacement(steamLogoPlacement)
    if (commitLayoutReset) {
      if (!commitLayoutReset(reset.layout)) return
      asyncWork.invalidateAll()
    } else {
      acceptTitleArtworkPlacement(reset)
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
    if (!acceptUserArtwork(nextTitleArtwork, { kind: 'restore' }, true)) return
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
        acceptUserArtwork(nextTitleArtwork, { kind: 'upload', url: importedImage.imageDataUrl, size: importedImage.imageSize }, true)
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
    commitProjectTitleArtwork(fittedTitleArtwork)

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
    visibleTitleArtwork: draftValue ?? projectTitleArtwork,
    titleArtworkRangeGesture,
    titleArtworkDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
    projectTitleArtwork,
    setProjectTitleArtwork,
    clampProjectTitleArtworkToTemplate,
    resetProjectTitleArtwork,
    planTitleArtworkLayoutForPlacement,
    acceptTitleArtworkPlacement,
    handleTitleArtworkLayoutChange,
    handleResetTitleArtworkLayout,
    handleRestoreTitleArtworkDefault,
    handleTitleArtworkUpload,
    prepareSteamTitleArtworkImport,
    applySteamTitleArtworkImport,
  }
}
