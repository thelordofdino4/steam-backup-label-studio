import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import type { DiscTitleArtworkEdit } from '../lifecycle/canonicalProject.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { InteractionPerformanceContext } from '../diagnostics/InteractionPerformanceContext.ts'
import { observeInteraction } from '../diagnostics/interactionPerformanceObserver.ts'
import { useContext, useMemo, type ChangeEvent } from 'react'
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
  normalizeProjectTitleArtwork,
  resetProjectTitleArtworkLayout,
  restoreTitleArtworkDefaultSteamLogo,
  setCustomTitleArtworkImage,
  setTitleArtworkLayout,
  updateTitleArtworkLayoutField,
  type TitleArtworkLayoutField,
} from '../project/projectTitleArtwork'
import type { BackgroundImageSize, ProjectTitleArtwork } from '../project/projectTypes'
import { createSteamTitleArtworkImport } from '../steam/steamTitleArtworkImport'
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
  finishOtherGesture?: () => boolean
  onDiscGuidedSlotCompleted?: DiscGuidedSlotCompletionHandler
}

export function useTitleArtwork({
  selectedDiscTemplate,
  steamLogoPlacement,
  announceStatus,
  applyActivePresetPlacement = (titleArtwork) => titleArtwork,
  finishOtherGesture,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseTitleArtworkOptions) {
  const interactionObserver = useContext(InteractionPerformanceContext)
  const asyncWork = useProjectAsyncWork()
  const field = useDiscDocumentField('titleArtwork')
  const { controller: draft, value: draftValue } = useDiscContinuousDraft<ProjectTitleArtwork>('artwork')
  const selectArtwork = useMemo(() => {
    // Share the accepted view with interaction diagnostics until this record changes.
    let last: DiscProjectSession['project']['titleArtwork']
    let view: ProjectTitleArtwork
    return (record: DiscProjectSession['project']['titleArtwork']) => {
      if (!view || last !== record) {
        last = record
        view = normalizeProjectTitleArtwork(record, selectedDiscTemplate, steamLogoPlacement)
      }
      return view
    }
  }, [selectedDiscTemplate, steamLogoPlacement])
  const currentArtwork = () => selectArtwork(field.readField())
  const projectTitleArtwork = selectArtwork(field.value)

  function applySemanticTitleArtworkChange(
    titleArtwork: ProjectTitleArtwork,
  ) {
    const fittedTitleArtwork = applyActivePresetPlacement(titleArtwork) ?? {
      ...titleArtwork,
      layout: preserveDiscPointOwnerPlacement(
        titleArtwork.layout,
        currentArtwork().layout,
      ),
    }
    return fittedTitleArtwork
  }

  function acceptUserArtwork(artwork: ProjectTitleArtwork, change: DiscTitleArtworkEdit['change'], allowCompletion: boolean) {
    const admission = field.readSession()
    if (finishOtherGesture && !finishOtherGesture()) return false
    const completeSlot = allowCompletion && isDiscGuidedTitleArtworkOwnerSatisfied(artwork)
    return field.edit((root, session) => {
      if (session.id !== admission?.id || session.revision !== admission.revision) return false
      const result = root.commitDiscEditorDocumentEdit({
        kind: 'title-artwork', sessionId: session.id, expectedGeneration: root.getStateSnapshot().generation,
        change, layout: artwork.layout, completeSlot,
      })
      if (result !== 'committed' && result !== 'no-op') return false
      completeDiscGuidedSlotWhenSatisfied(onDiscGuidedSlotCompleted, DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle, completeSlot)
      return true
    }) ?? false
  }

  function planTitleArtworkLayoutForPlacement(placement: SteamLogoPlacement) {
    return clampProjectTitleArtworkToSafeZone(
      resetProjectTitleArtworkLayout(currentArtwork(), selectedDiscTemplate, placement),
      selectedDiscTemplate,
    )
  }

  function beginGeometry(key: string) {
    return draft.begin(key, currentArtwork(), value => acceptUserArtwork(value, { kind: 'layout' }, false))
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
    const previousScale = currentArtwork().layout.scale
    const clampedTitleArtwork = changeLayout(currentArtwork(), field, value)
    let finalTitleArtwork = clampedTitleArtwork
    if (field === 'enabled' && value === true) {
      finalTitleArtwork = applySemanticTitleArtworkChange(clampedTitleArtwork)
    }
    if (!acceptUserArtwork(finalTitleArtwork, { kind: 'layout' }, field === 'enabled' && value === true)) return

    if (interactionObserver && interaction) observeInteraction(() => interactionObserver.expect(
      interaction, currentArtwork(), previousScale !== finalTitleArtwork.layout.scale,
    ))
  }

  function handleResetTitleArtworkLayout() {
    const reset = planTitleArtworkLayoutForPlacement(steamLogoPlacement)
    if (!acceptUserArtwork(reset, { kind: 'layout' }, false)) return
    asyncWork.invalidateAll()
    announceStatus('Reset title artwork layout.')
  }

  function handleRestoreTitleArtworkDefault() {
    const nextTitleArtwork = applySemanticTitleArtworkChange(
      clampProjectTitleArtworkToSafeZone(
        restoreTitleArtworkDefaultSteamLogo(currentArtwork()),
        selectedDiscTemplate,
      ),
    )
    if (!acceptUserArtwork(nextTitleArtwork, { kind: 'restore' }, true)) return
    announceStatus('Restored game logo to the Steam default logo.')
  }

  const imageImport = useDiscImageImport(field.value, asyncWork, 'image.disc-title-import', announceStatus)

  async function handleTitleArtworkUpload(event: ChangeEvent<HTMLInputElement>) {
    const admission = field.readSession()
    await imageImport.upload({
      event,
      lane: 'title-artwork',
      selectSize: state => state?.imageSize,
      acceptedSize: (size: BackgroundImageSize | null | undefined) => size,
      readFailureMessage: 'Game logo image could not be read.',
      invalidFileMessage: 'Choose an image file for the game logo.',
      successMessage: () => `Custom game logo artwork selected.`,
      apply: (importedImage) => {
        const active = field.readSession()
        if (!active || active.id !== admission?.id || active.revision !== admission.revision) return null
        const nextTitleArtwork = applySemanticTitleArtworkChange(
          clampProjectTitleArtworkToSafeZone(
            setCustomTitleArtworkImage(
              currentArtwork(),
              importedImage,
              selectedDiscTemplate,
              steamLogoPlacement,
            ),
            selectedDiscTemplate,
          ),
        )
        const accepted = acceptUserArtwork(nextTitleArtwork, { kind: 'upload', url: importedImage.imageDataUrl, size: importedImage.imageSize }, true)
        return accepted ? field.readField()?.imageSize ?? null : null
      },
    })
  }

  function prepareSteamTitleArtworkImport(importedGame: SteamImportedGame) {
    return createSteamTitleArtworkImport(
      importedGame,
      currentArtwork(),
      selectedDiscTemplate,
      steamLogoPlacement,
    )
  }

  return {
    visibleTitleArtwork: draftValue ?? projectTitleArtwork,
    titleArtworkRangeGesture,
    titleArtworkDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
    projectTitleArtwork,
    invalidateTitleArtworkImport: asyncWork.invalidateAll,
    planTitleArtworkLayoutForPlacement,
    handleTitleArtworkLayoutChange,
    handleResetTitleArtworkLayout,
    handleRestoreTitleArtworkDefault,
    handleTitleArtworkUpload,
    prepareSteamTitleArtworkImport,
  }
}
