import { RATING_BADGE_LAYOUT_PRESETS } from '../layout/presets.ts'
import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { DiscRatingAppearanceChange } from '../lifecycle/canonicalProject.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { clampProjectRatingBadgeToSafeZone } from '../layout/discElementSafeZone'
import {
  completeDiscGuidedSlotWhenSatisfied,
  DISC_GUIDED_COMPLETION_SLOT_IDS,
  ignoreDiscGuidedSlotCompletion,
  isDiscGuidedRatingBadgeOwnerSatisfied,
  type DiscGuidedSlotCompletionHandler,
} from '../guidedPresets/discGuidedCompletion.ts'
import {
  clearRatingBadgeImage,
  createDefaultProjectRatingBadge,
  resetProjectRatingBadgeLayout,
  getRatingBadgeElementLayout, setRatingBadgeElementLayout, type RatingBadgeElementKey,
  resetSupplementalUskRatingBadgeLayout,
  updateRatingBadgeLayoutField,
  updateRatingBadgeSource,
  updateSupplementalUskRatingBadgeEnabledState,
  updateSupplementalUskRatingBadgeLayoutField,
  updateSupplementalUskRatingBadgeValue,
  type RatingBadgeLayoutField,
} from '../project/projectRatingBadge'
import { applyImportedRatingBadge } from '../project/projectVisualAssetImport'
import type {
  ProjectMetadata,
  ProjectRatingBadge,
  RatingBadgeSource,
} from '../project/projectTypes'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'

type UseRatingBadgeStateOptions = {
  selectedDiscTemplate: DiscTemplate
  projectMetadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>
  announceStatus: (message: string) => void
  document?: { badge: ProjectRatingBadge; read(): ProjectRatingBadge | undefined }
  commitAppearance?: (badge: ProjectRatingBadge, change: DiscRatingAppearanceChange, completeSlot: boolean) => boolean
  commitManualLayout?: (badge: ProjectRatingBadge) => boolean
  applyActivePresetPlacement?: (
    ratingBadge: ProjectRatingBadge,
    metadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>,
  ) => ProjectRatingBadge | null
  onDiscGuidedSlotCompleted?: DiscGuidedSlotCompletionHandler
}

export function useRatingBadgeState({
  selectedDiscTemplate,
  projectMetadata,
  announceStatus,
  commitManualLayout,
  commitAppearance,
  document,
  applyActivePresetPlacement = (ratingBadge) => ratingBadge,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseRatingBadgeStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const [caseRatingSource, setProjectRatingBadge] = useState<ProjectRatingBadge>(() =>
    createDefaultProjectRatingBadge(selectedDiscTemplate),
  )
  const projectRatingBadge = document?.badge ?? caseRatingSource
  const { controller: draft, value: draftValue } = useDiscContinuousDraft<ProjectRatingBadge>('artwork')
  const projectRatingBadgeRef = useRef(caseRatingSource)
  const readBadge = () => document ? document.read() ?? document.badge : projectRatingBadgeRef.current
  function beginGeometry(key: string, badgeKey: 'primary' | 'usk') {
    return draft.begin(key, projectRatingBadge, value => badgeKey === 'primary'
      ? commitManualLayout?.(value) === true
      : commitAppearance?.(value, { kind: 'usk-layout' }, false) === true)
  }
  function ratingRangeGesture(badgeKey: 'primary' | 'usk', field: RatingBadgeLayoutField) {
    return {
      begin: (key: string) => beginGeometry(key, badgeKey),
      update: (key: string, amount: number) => draft.update(key, badge => clampProjectRatingBadgeToSafeZone(
        badgeKey === 'primary' ? updateRatingBadgeLayoutField(badge, field, amount) : updateSupplementalUskRatingBadgeLayoutField(badge, field, amount),
        selectedDiscTemplate, projectMetadata)),
      finish: draft.finish, cancel: draft.cancel,
    }
  }

  useEffect(() => {
    projectRatingBadgeRef.current = caseRatingSource
  }, [caseRatingSource])

  function commitProjectRatingBadge(ratingBadge: ProjectRatingBadge) {
    projectRatingBadgeRef.current = ratingBadge
    setProjectRatingBadge(ratingBadge)
  }

  function fitSemanticRatingBadge(
    ratingBadge: ProjectRatingBadge,
    metadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'> =
      projectMetadata,
  ) {
    const fittedRatingBadge = applyActivePresetPlacement(
      ratingBadge,
      metadata,
    ) ?? {
      ...ratingBadge,
      layout: preserveDiscPointOwnerPlacement(
        ratingBadge.layout,
        readBadge().layout,
      ),
    }
    return fittedRatingBadge
  }

  function applySemanticRatingBadgeChange(badge: ProjectRatingBadge, metadata = projectMetadata) {
    const fitted = fitSemanticRatingBadge(badge, metadata)
    commitProjectRatingBadge(fitted)
    return fitted
  }

  function applyRatingAppearance(badge: ProjectRatingBadge, change: DiscRatingAppearanceChange) {
    const fitted = change.kind === 'usk-layout' ? badge : fitSemanticRatingBadge(badge)
    const complete = (change.kind === 'source' || change.kind === 'upload') &&
      isDiscGuidedRatingBadgeOwnerSatisfied(projectMetadata, fitted)
    if (commitAppearance) {
      if (!commitAppearance(fitted, change, complete)) return
      return document?.read() ?? fitted
    } else {
      commitProjectRatingBadge(fitted)
      if (complete) completeRatingBadgeIfSatisfied(fitted)
    }
    return fitted
  }

  function changeSupplementalLayout(badge: ProjectRatingBadge) {
    return applyRatingAppearance(clampProjectRatingBadgeToSafeZone(badge, selectedDiscTemplate, projectMetadata), { kind: 'usk-layout' })
  }

  function clampProjectRatingBadgeToTemplate(template: DiscTemplate) {
    setProjectRatingBadge((currentBadge) =>
      clampProjectRatingBadgeToSafeZone(currentBadge, template, projectMetadata),
    )
  }

  function resetProjectRatingBadge(template: DiscTemplate = selectedDiscTemplate) {
    asyncWork.invalidateAll()
    setProjectRatingBadge(createDefaultProjectRatingBadge(template))
  }

  function completeRatingBadgeIfSatisfied(
    ratingBadge: ProjectRatingBadge,
    metadata: Pick<ProjectMetadata, 'ratingSystem'> = projectMetadata,
  ) {
    completeDiscGuidedSlotWhenSatisfied(
      onDiscGuidedSlotCompleted,
      DISC_GUIDED_COMPLETION_SLOT_IDS.ratingBadge,
      isDiscGuidedRatingBadgeOwnerSatisfied(metadata, ratingBadge),
    )
  }

  function setRatingBadgeEnabled(enabled: boolean) {
    const currentBadge = readBadge()
    const nextBadge = clampProjectRatingBadgeToSafeZone(
      {
        ...currentBadge,
        layout: {
          ...currentBadge.layout,
          enabled,
        },
      },
      selectedDiscTemplate,
      projectMetadata,
    )

    const finalBadge = enabled
      ? applySemanticRatingBadgeChange(nextBadge)
      : nextBadge
    if (!enabled) commitProjectRatingBadge(nextBadge)
    if (enabled) completeRatingBadgeIfSatisfied(finalBadge)
  }

  const imageImport = useDiscImageImport(projectRatingBadge, asyncWork, 'image.disc-rating-badge-import', announceStatus)

  async function handleRatingBadgeUpload(
    event: ChangeEvent<HTMLInputElement>,
    onImported?: (state: ProjectRatingBadge) => void,
  ) {
    return imageImport.upload<ProjectRatingBadge | undefined>({
      event,
      lane: 'image:rating-badge',
      selectSize: state => state.customImageSize,
      acceptedSize: state => state?.customImageSize,
      invalidFileMessage: 'Choose an image file for the rating badge.',
      successMessage: file => `Using ${file.name} as the rating badge.`,
      apply: (importedImage) => {
        const nextBadge = applyImportedRatingBadge(
          readBadge(),
          importedImage,
          selectedDiscTemplate,
        )

        const finalBadge = applyRatingAppearance(nextBadge, { kind: 'upload', url: importedImage.imageDataUrl, size: importedImage.imageSize })
        if (finalBadge) onImported?.(finalBadge)
        return finalBadge
      },
    })
  }

  function handleRatingBadgeSourceChange(source: RatingBadgeSource) {
    const nextBadge = clampProjectRatingBadgeToSafeZone(
      updateRatingBadgeSource(readBadge(), source),
      selectedDiscTemplate,
      projectMetadata,
    )
    applyRatingAppearance(nextBadge, { kind: 'source', source })
  }

  function handleRatingBadgeLayoutPreset(key: RatingBadgeElementKey, id: string) {
    const preset = RATING_BADGE_LAYOUT_PRESETS.find(item => item.id === id)
    if (!preset) return
    const current = readBadge()
    const layout = { ...getRatingBadgeElementLayout(current, key), x: preset.x, y: preset.y, scale: preset.scale }
    const next = clampProjectRatingBadgeToSafeZone(setRatingBadgeElementLayout(current, key, layout),
      selectedDiscTemplate, projectMetadata)
    if (key === 'usk') applyRatingAppearance(next, { kind: 'usk-layout' })
    else if (commitManualLayout) commitManualLayout(next)
    else commitProjectRatingBadge(next)
  }

  function handleRatingBadgeLayoutChange(
    field: RatingBadgeLayoutField,
    value: boolean | number,
  ) {
    const nextBadge = clampProjectRatingBadgeToSafeZone(
      updateRatingBadgeLayoutField(
        readBadge(),
        field,
        value,
      ),
      selectedDiscTemplate,
      projectMetadata,
    )
    if (commitManualLayout && field !== 'enabled') {
      commitManualLayout(nextBadge)
      return
    }
    let finalBadge = nextBadge
    if (field === 'enabled' && value === true) {
      finalBadge = applySemanticRatingBadgeChange(nextBadge)
    } else {
      commitProjectRatingBadge(nextBadge)
    }

    if (field === 'enabled' && value === true) {
      completeRatingBadgeIfSatisfied(finalBadge)
    }
  }

  function handleSupplementalUskRatingBadgeEnabledChange(enabled: boolean) {
    changeSupplementalLayout(updateSupplementalUskRatingBadgeEnabledState(readBadge(), enabled))
  }

  function handleSupplementalUskRatingBadgeValueChange(ratingValue: string) {
    setProjectRatingBadge((currentBadge) =>
      updateSupplementalUskRatingBadgeValue(currentBadge, ratingValue),
    )
  }

  function handleSupplementalUskRatingBadgeLayoutChange(
    field: RatingBadgeLayoutField,
    value: boolean | number,
  ) {
    changeSupplementalLayout(updateSupplementalUskRatingBadgeLayoutField(readBadge(), field, value))
  }

  function handleClearRatingBadgeImage() {
    asyncWork.invalidateAll()
    const cleared = clampProjectRatingBadgeToSafeZone(clearRatingBadgeImage(readBadge()), selectedDiscTemplate, projectMetadata)
    if (!applyRatingAppearance(cleared, { kind: 'clear' })) return
    announceStatus('Cleared custom rating badge image.')
  }

  function handleResetRatingBadgeLayout() {
    asyncWork.invalidateAll()
    const reset = clampProjectRatingBadgeToSafeZone(
      resetProjectRatingBadgeLayout(readBadge(), selectedDiscTemplate),
      selectedDiscTemplate, projectMetadata,
    )
    if (commitManualLayout) {
      if (!commitManualLayout(reset)) return
    } else commitProjectRatingBadge(reset)

    announceStatus('Reset rating badge layout.')
  }

  function handleResetSupplementalUskRatingBadgeLayout() {
    asyncWork.invalidateAll()
    if (!changeSupplementalLayout(resetSupplementalUskRatingBadgeLayout(readBadge(), selectedDiscTemplate))) return
    announceStatus('Reset additional USK badge layout.')
  }

  return {
    projectRatingBadge, visibleRatingBadge: draftValue ?? projectRatingBadge,
    ratingRangeGesture: document ? ratingRangeGesture : undefined,
    ratingDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
    setCaseRatingSource: setProjectRatingBadge,
    clampProjectRatingBadgeToTemplate,
    resetProjectRatingBadge,
    setRatingBadgeEnabled,
    handleRatingBadgeUpload,
    handleRatingBadgeSourceChange,
    handleRatingBadgeLayoutChange,
    handleRatingBadgeLayoutPreset,
    handleSupplementalUskRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeValueChange,
    handleSupplementalUskRatingBadgeLayoutChange,
    handleClearRatingBadgeImage,
    handleResetRatingBadgeLayout,
    handleResetSupplementalUskRatingBadgeLayout,
  }
}
