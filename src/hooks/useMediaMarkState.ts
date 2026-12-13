import { createDefaultCaseMediaMarkSource } from '../caseInsert/brandingMarkTargetSources.ts'
import { useDiscBrandingMark, type DiscMarkCommitEffects } from './useDiscBrandingMark.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { type ChangeEvent } from 'react'
import { clampMediaMarkLayoutToSafeZone } from '../layout/discElementSafeZone'
import {
  isDiscGuidedMediaMarkOwnerSatisfied,
} from '../guidedPresets/discGuidedCompletion.ts'
import {
  clearMediaMarkImage,
  resetProjectMediaMarkLayout,
  readCommittedMediaMark, updateMediaMarkLayoutField,
  updateMediaMarkSource,
  updateMediaMarkTheme,
  updateMediaMarkValue,
  type MediaMarkLayoutField,
} from '../project/projectMediaMark'
import { applyImportedMediaMark } from '../project/projectVisualAssetImport'
import type {
  MediaMarkSource,
  MediaMarkTheme,
  MediaMarkValue,
  ProjectMediaMark,
} from '../project/projectTypes'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'

type UseMediaMarkStateOptions = DiscMarkCommitEffects & {
  selectedDiscTemplate: DiscTemplate
  announceStatus: (message: string) => void
  applyActivePresetPlacement?: (
    mediaMark: ProjectMediaMark,
  ) => ProjectMediaMark | null
}

function clampMediaMarkToTemplate(
  mediaMark: ProjectMediaMark,
  template: DiscTemplate,
) {
  return {
    ...mediaMark,
    layout: clampMediaMarkLayoutToSafeZone(mediaMark, template),
  }
}

export function useMediaMarkState({
  selectedDiscTemplate,
  announceStatus,
  applyActivePresetPlacement = (mediaMark) => mediaMark,
  finishOtherGesture,
}: UseMediaMarkStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const owner = useDiscBrandingMark('mediaMark', selectedDiscTemplate, readCommittedMediaMark, createDefaultCaseMediaMarkSource,
    (mark, completeSlot) => ({ kind: 'media-mark', mark, completeSlot }), { finishOtherGesture })
  const { current: projectMediaMark, read: readMark, commit, gesture: draft } = owner
  function mediaRangeGesture(field: MediaMarkLayoutField) {
    return {
      begin: draft.begin,
      update: (key: string, value: number) => draft.update(key, before =>
        clampMediaMarkToTemplate(updateMediaMarkLayoutField(before, field, value), selectedDiscTemplate)),
      finish: draft.finish, cancel: draft.cancel,
    }
  }

  function applySemanticMediaMarkChange(mediaMark: ProjectMediaMark, complete = true) {
    const fittedMediaMark = applyActivePresetPlacement(mediaMark) ?? {
      ...mediaMark,
      layout: preserveDiscPointOwnerPlacement(
        mediaMark.layout,
        readMark().layout,
      ),
    }
    return commit(fittedMediaMark, complete && isDiscGuidedMediaMarkOwnerSatisfied(fittedMediaMark))
  }

  function resetCaseMediaSource(template = selectedDiscTemplate) {
    asyncWork.invalidateAll()
    owner.resetCaseSource(template)
  }

  const imageImport = useDiscImageImport(projectMediaMark, asyncWork, 'image.disc-media-mark-import', announceStatus)

  async function handleMediaMarkUpload(
    event: ChangeEvent<HTMLInputElement>,
    onImported?: (state: ProjectMediaMark) => void,
  ) {
    return imageImport.upload<ProjectMediaMark | undefined>({
      event,
      lane: 'image:media-mark',
      selectSize: state => state.customImageSize,
      acceptedSize: state => state?.customImageSize,
      invalidFileMessage: 'Choose an image file for the media mark.',
      successMessage: file => `Using ${file.name} as the media mark.`,
      apply: (importedImage) => {
        const nextMark = applyImportedMediaMark(
          readMark(),
          importedImage,
          selectedDiscTemplate,
        )

        const finalMark = applySemanticMediaMarkChange(nextMark)
        if (finalMark) onImported?.(finalMark)
        return finalMark
      },
    })
  }

  function handleMediaMarkValueChange(value: MediaMarkValue) {
    const nextMark = updateMediaMarkValue(readMark(), value)
    applySemanticMediaMarkChange(nextMark)
  }

  function handleMediaMarkSourceChange(source: MediaMarkSource) {
    const nextMark = clampMediaMarkToTemplate(
      updateMediaMarkSource(readMark(), source),
      selectedDiscTemplate,
    )
    applySemanticMediaMarkChange(nextMark)
  }

  function handleMediaMarkThemeChange(theme: MediaMarkTheme) {
    const nextMark = updateMediaMarkTheme(readMark(), theme)
    applySemanticMediaMarkChange(nextMark)
  }

  function handleMediaMarkLayoutChange(
    field: MediaMarkLayoutField,
    value: boolean | number,
  ) {
    const nextMark = clampMediaMarkToTemplate(
      updateMediaMarkLayoutField(
        readMark(),
        field,
        value,
      ),
      selectedDiscTemplate,
    )
    if (field === 'enabled' && value === true) applySemanticMediaMarkChange(nextMark)
    else commit(nextMark)
  }

  function handleClearMediaMarkImage() {
    asyncWork.invalidateAll()
    const mark = clampMediaMarkToTemplate(clearMediaMarkImage(readMark()), selectedDiscTemplate)
    if (!applySemanticMediaMarkChange(mark, false)) return

    announceStatus('Cleared custom media mark image.')
  }

  function handleResetMediaMarkLayout() {
    asyncWork.invalidateAll()
    const mark = clampMediaMarkToTemplate(resetProjectMediaMarkLayout(readMark(), selectedDiscTemplate), selectedDiscTemplate)
    if (!commit(mark)) return

    announceStatus('Reset media mark layout.')
  }

  return {
    projectMediaMark,
    visibleMediaMark: owner.visible,
    mediaRangeGesture: owner.disc ? mediaRangeGesture : undefined,
    mediaDrag: draft,
    resetCaseMediaSource,
    handleMediaMarkUpload,
    handleMediaMarkValueChange,
    handleMediaMarkSourceChange,
    handleMediaMarkThemeChange,
    handleMediaMarkLayoutChange,
    handleClearMediaMarkImage,
    handleResetMediaMarkLayout,
  }
}
