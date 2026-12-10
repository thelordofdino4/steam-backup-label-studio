import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { clampMediaMarkLayoutToSafeZone } from '../layout/discElementSafeZone'
import {
  isDiscGuidedMediaMarkOwnerSatisfied,
} from '../guidedPresets/discGuidedCompletion.ts'
import {
  clearMediaMarkImage,
  createDefaultProjectMediaMark,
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

type UseMediaMarkStateOptions = {
  selectedDiscTemplate: DiscTemplate
  announceStatus: (message: string) => void
  applyActivePresetPlacement?: (
    mediaMark: ProjectMediaMark,
  ) => ProjectMediaMark | null
  afterGuidedChange(editor: DiscProjectSession['project']['editor']): void
  finishOtherGesture(): boolean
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
  afterGuidedChange, finishOtherGesture,
}: UseMediaMarkStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const field = useDiscDocumentField('mediaMark')
  const disc = field.readSession()
  const accepted = useMemo(() => readCommittedMediaMark(field.value, selectedDiscTemplate), [field.value, selectedDiscTemplate])
  const [caseSource, setCaseSource] = useState(() => createDefaultProjectMediaMark(selectedDiscTemplate))
  const caseSourceRef = useRef(caseSource)
  const projectMediaMark = disc ? accepted : caseSource
  const readMark = () => disc ? readCommittedMediaMark(field.readField(), selectedDiscTemplate) : caseSourceRef.current
  const { controller: draft, value: preview } = useDiscContinuousDraft<ProjectMediaMark>('artwork')
  function commit(mark: ProjectMediaMark, completeSlot = false) {
    if (!disc) {
      caseSourceRef.current = mark
      setCaseSource(mark)
      return mark
    }
    if (!finishOtherGesture()) return
    return field.edit((root, session) => {
      if (disc.revision !== session.revision) return
      const result = root.commitDiscEditorDocumentEdit({ sessionId: session.id, expectedGeneration: root.getStateSnapshot().generation,
        kind: 'media-mark', mark, completeSlot })
      const current = field.readSession()
      if ((result !== 'no-op' && result !== 'committed') || !current || current.id !== session.id ||
          current.revision !== session.revision + Number(result === 'committed')) return
      if (current.project.editor !== session.project.editor) afterGuidedChange(current.project.editor)
      return readCommittedMediaMark(current.project.mediaMark, selectedDiscTemplate)
    })
  }
  function beginGeometry(key: string) {
    return draft.begin(key, accepted, value => !!commit(value))
  }
  function mediaRangeGesture(field: MediaMarkLayoutField) {
    return {
      begin: beginGeometry,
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
    caseSourceRef.current = createDefaultProjectMediaMark(template)
    setCaseSource(caseSourceRef.current)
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
    visibleMediaMark: preview ?? projectMediaMark,
    mediaRangeGesture: disc ? mediaRangeGesture : undefined,
    mediaDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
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
