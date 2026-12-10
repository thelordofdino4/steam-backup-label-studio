import { useDiscBrandingMark, type DiscMarkCommitEffects } from './useDiscBrandingMark.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { type ChangeEvent } from 'react'
import { clampProjectPlatformMarksToSafeZone } from '../layout/discElementSafeZone'
import {
  isDiscGuidedPlatformMarksOwnerSatisfied,
} from '../guidedPresets/discGuidedCompletion.ts'
import {
  getPlatformMarkValuesForRestore, readCommittedPlatformMarks,
  clearPlatformMarkImage,
  createDefaultProjectPlatformMarks,
  markProjectPlatformMarksManual,
  resetProjectPlatformMarkLayout,
  updatePlatformMarkLayoutField,
  updatePlatformMarkSource,
  updatePlatformMarkTheme,
  updatePlatformMarkToggle,
  type PlatformMarkLayoutField,
} from '../project/projectPlatformMarks'
import { applyImportedPlatformMark } from '../project/projectVisualAssetImport'
import type {
  PlatformMarkSource,
  PlatformMarkTheme,
  PlatformMarkValue,
  ProjectPlatformMarks,
} from '../project/projectTypes'
import type { SteamImportedGame } from '../steam/steamApi'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPlatformMarkPlacements } from '../presets/discPresetOwnerPlacement.ts'

type UsePlatformMarksStateOptions = DiscMarkCommitEffects & {
  selectedDiscTemplate: DiscTemplate
  selectedSteamGame: SteamImportedGame | null
  announceStatus: (message: string) => void
  applyActivePresetPlacement?: (
    platformMarks: ProjectPlatformMarks,
  ) => ProjectPlatformMarks | null
}

export function usePlatformMarksState({
  selectedDiscTemplate,
  selectedSteamGame,
  announceStatus,
  applyActivePresetPlacement = (platformMarks) => platformMarks,
  afterGuidedChange, finishOtherGesture,
}: UsePlatformMarksStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const owner = useDiscBrandingMark('platformMarks', selectedDiscTemplate, readCommittedPlatformMarks, createDefaultProjectPlatformMarks,
    (marks, completeSlot) => ({ kind: 'platform-marks', marks, completeSlot }), { afterGuidedChange, finishOtherGesture })
  const { current: projectPlatformMarks, gesture: draft } = owner
  function markCurrentProjectPlatformMarksManual(marks: ProjectPlatformMarks) {
    return markProjectPlatformMarksManual(marks, selectedSteamGame?.appId ?? null)
  }

  function finalizeEligibilityChange(nextMarks: ProjectPlatformMarks) {
    const finalMarks = applyActivePresetPlacement(nextMarks) ??
      preserveDiscPlatformMarkPlacements(
        nextMarks,
        owner.read(),
        selectedDiscTemplate,
      )
    return finalMarks
  }

  function commit(marks: ProjectPlatformMarks, complete = true) {
    return owner.commit(marks, complete && isDiscGuidedPlatformMarksOwnerSatisfied(marks))
  }

  function resetCasePlatformSources() {
    asyncWork.invalidateAll()
    owner.resetCaseSource()
  }

  function setGroupVisibility(enabled: boolean, remembered: PlatformMarkValue[]) {
    const before = owner.read()
    let marks = before
    for (const value of enabled ? getPlatformMarkValuesForRestore(before, remembered) : before.values) {
      marks = enabled && !marks.values.includes(value)
        ? updatePlatformMarkToggle(marks, value, true, selectedDiscTemplate)
        : updatePlatformMarkLayoutField(marks, value, 'enabled', enabled)
    }
    commit(finalizeEligibilityChange(markCurrentProjectPlatformMarksManual(
      clampProjectPlatformMarksToSafeZone(marks, selectedDiscTemplate))), enabled)
  }

  function platformRangeGesture(value: PlatformMarkValue, field: PlatformMarkLayoutField) {
    return { begin: draft.begin, finish: draft.finish, cancel: draft.cancel,
      update: (key: string, amount: number) => draft.update(key, current => markCurrentProjectPlatformMarksManual(
        clampProjectPlatformMarksToSafeZone(updatePlatformMarkLayoutField(current,value,field,amount), selectedDiscTemplate))) }
  }

  function handlePlatformMarkToggle(value: PlatformMarkValue, enabled: boolean) {
    const nextMarks = finalizeEligibilityChange(
      markCurrentProjectPlatformMarksManual(
        clampProjectPlatformMarksToSafeZone(
          updatePlatformMarkToggle(
            owner.read(),
            value,
            enabled,
            selectedDiscTemplate,
          ),
          selectedDiscTemplate,
        ),
      ),
    )
    commit(nextMarks, enabled)
  }

  const imageImport = useDiscImageImport(projectPlatformMarks, asyncWork, 'image.disc-platform-mark-import', announceStatus)

  async function handlePlatformMarkUpload(
    value: PlatformMarkValue,
    event: ChangeEvent<HTMLInputElement>,
    onImported?: (state: ProjectPlatformMarks) => void,
  ) {
    return imageImport.upload<ProjectPlatformMarks | undefined>({
      event,
      lane: `image:platform:${value}`,
      selectSize: state => state.assets[value]?.customImageSize,
      acceptedSize: state => state?.assets[value]?.customImageSize,
      invalidFileMessage: 'Choose an image file for the platform mark.',
      successMessage: file => `Using ${file.name} as the platform mark.`,
      apply: (importedImage) => {
        const nextMarks = finalizeEligibilityChange(
          markCurrentProjectPlatformMarksManual(
            applyImportedPlatformMark(
              owner.read(),
              value,
              importedImage,
              selectedDiscTemplate,
            ),
          ),
        )

        const accepted = commit(nextMarks)
        if (accepted) onImported?.(accepted)
        return accepted
      },
    })
  }

  function handlePlatformMarkSourceChange(value: PlatformMarkValue, source: PlatformMarkSource) {
    const nextMarks = finalizeEligibilityChange(
      markCurrentProjectPlatformMarksManual(
        clampProjectPlatformMarksToSafeZone(
          updatePlatformMarkSource(
            owner.read(),
            value,
            source,
          ),
          selectedDiscTemplate,
        ),
      ),
    )
    commit(nextMarks)
  }

  function handlePlatformMarkThemeChange(value: PlatformMarkValue, theme: PlatformMarkTheme) {
    const nextMarks = finalizeEligibilityChange(
      markCurrentProjectPlatformMarksManual(
        updatePlatformMarkTheme(
          owner.read(),
          value,
          theme,
          selectedDiscTemplate,
        ),
      ),
    )
    commit(nextMarks)
  }

  function handlePlatformMarkLayoutChange(
    platformValue: PlatformMarkValue,
    field: PlatformMarkLayoutField,
    layoutValue: boolean | number,
  ) {
    const nextMarks = clampProjectPlatformMarksToSafeZone(
      updatePlatformMarkLayoutField(
        owner.read(),
        platformValue,
        field,
        layoutValue,
      ),
      selectedDiscTemplate,
    )
    const manualMarks = markCurrentProjectPlatformMarksManual(nextMarks)
    const finalMarks = field === 'enabled'
      ? finalizeEligibilityChange(manualMarks)
      : manualMarks
    commit(finalMarks, field === 'enabled' && layoutValue === true)
  }

  function handleClearPlatformMarkImage(value: PlatformMarkValue) {
    asyncWork.invalidateAll()
    const next = clampProjectPlatformMarksToSafeZone(clearPlatformMarkImage(owner.read(), value), selectedDiscTemplate)
    if (!commit(finalizeEligibilityChange(markCurrentProjectPlatformMarksManual(next)), false)) return

    announceStatus('Cleared custom platform mark image.')
  }

  function handleResetPlatformMarkLayout(value: PlatformMarkValue) {
    asyncWork.invalidateAll()
    const next = clampProjectPlatformMarksToSafeZone(resetProjectPlatformMarkLayout(owner.read(), value, selectedDiscTemplate), selectedDiscTemplate)
    if (!commit(markCurrentProjectPlatformMarksManual(next), false)) return

    announceStatus('Reset platform mark layout.')
  }

  return {
    projectPlatformMarks,
    visiblePlatformMarks: owner.visible, platformDrag: draft,
    platformRangeGesture: owner.disc ? platformRangeGesture : undefined,
    handlePlatformMarkGroupVisibility: owner.disc ? setGroupVisibility : undefined,
    resetCasePlatformSources,
    handlePlatformMarkToggle,
    handlePlatformMarkUpload,
    handlePlatformMarkSourceChange,
    handlePlatformMarkThemeChange,
    handlePlatformMarkLayoutChange,
    handleClearPlatformMarkImage,
    handleResetPlatformMarkLayout,
  }
}
