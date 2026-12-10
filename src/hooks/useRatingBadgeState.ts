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
import type { RatingBoardCandidate } from '../steam/steamMetadataCandidates'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'

type UseRatingBadgeStateOptions = {
  selectedDiscTemplate: DiscTemplate
  projectMetadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>
  announceStatus: (message: string) => void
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
  applyActivePresetPlacement = (ratingBadge) => ratingBadge,
  onDiscGuidedSlotCompleted = ignoreDiscGuidedSlotCompletion,
}: UseRatingBadgeStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const [projectRatingBadge, setProjectRatingBadge] = useState<ProjectRatingBadge>(() =>
    createDefaultProjectRatingBadge(selectedDiscTemplate),
  )
  const projectRatingBadgeRef = useRef(projectRatingBadge)

  useEffect(() => {
    projectRatingBadgeRef.current = projectRatingBadge
  }, [projectRatingBadge])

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
        projectRatingBadgeRef.current.layout,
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
      projectRatingBadgeRef.current = fitted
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
    const currentBadge = projectRatingBadgeRef.current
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

  function setRatingBadgeEnabledForAppliedCandidate(candidate: RatingBoardCandidate) {
    const enabled = candidate.applyKind !== 'none' && candidate.ratingSystem !== 'none'
    const candidateMetadata = enabled
      ? {
          ratingSystem: candidate.ratingSystem,
          ratingValue: candidate.ratingValue,
        }
      : projectMetadata

    const currentBadge = projectRatingBadgeRef.current
    const nextBadge = clampProjectRatingBadgeToSafeZone(
      {
        ...currentBadge,
        layout: {
          ...currentBadge.layout,
          enabled,
        },
      },
      selectedDiscTemplate,
      candidateMetadata,
    )
    const finalBadge = enabled
      ? applySemanticRatingBadgeChange(nextBadge, candidateMetadata)
      : nextBadge
    if (!enabled) commitProjectRatingBadge(nextBadge)
    if (enabled) completeRatingBadgeIfSatisfied(finalBadge, candidateMetadata)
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
          projectRatingBadgeRef.current,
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
      updateRatingBadgeSource(projectRatingBadgeRef.current, source),
      selectedDiscTemplate,
      projectMetadata,
    )
    applyRatingAppearance(nextBadge, { kind: 'source', source })
  }

  function handleRatingBadgeLayoutChange(
    field: RatingBadgeLayoutField,
    value: boolean | number,
  ) {
    const nextBadge = clampProjectRatingBadgeToSafeZone(
      updateRatingBadgeLayoutField(
        projectRatingBadgeRef.current,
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
    changeSupplementalLayout(updateSupplementalUskRatingBadgeEnabledState(projectRatingBadgeRef.current, enabled))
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
    changeSupplementalLayout(updateSupplementalUskRatingBadgeLayoutField(projectRatingBadgeRef.current, field, value))
  }

  function handleClearRatingBadgeImage() {
    asyncWork.invalidateAll()
    const cleared = clampProjectRatingBadgeToSafeZone(clearRatingBadgeImage(projectRatingBadgeRef.current), selectedDiscTemplate, projectMetadata)
    if (!applyRatingAppearance(cleared, { kind: 'clear' })) return
    announceStatus('Cleared custom rating badge image.')
  }

  function handleResetRatingBadgeLayout() {
    asyncWork.invalidateAll()
    const reset = clampProjectRatingBadgeToSafeZone(
      resetProjectRatingBadgeLayout(projectRatingBadgeRef.current, selectedDiscTemplate),
      selectedDiscTemplate, projectMetadata,
    )
    if (commitManualLayout) {
      if (!commitManualLayout(reset)) return
    } else commitProjectRatingBadge(reset)

    announceStatus('Reset rating badge layout.')
  }

  function handleResetSupplementalUskRatingBadgeLayout() {
    asyncWork.invalidateAll()
    if (!changeSupplementalLayout(resetSupplementalUskRatingBadgeLayout(projectRatingBadgeRef.current, selectedDiscTemplate))) return
    announceStatus('Reset additional USK badge layout.')
  }

  return {
    projectRatingBadge,
    setProjectRatingBadge,
    clampProjectRatingBadgeToTemplate,
    resetProjectRatingBadge,
    setRatingBadgeEnabled,
    setRatingBadgeEnabledForAppliedCandidate,
    handleRatingBadgeUpload,
    handleRatingBadgeSourceChange,
    handleRatingBadgeLayoutChange,
    handleSupplementalUskRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeValueChange,
    handleSupplementalUskRatingBadgeLayoutChange,
    handleClearRatingBadgeImage,
    handleResetRatingBadgeLayout,
    handleResetSupplementalUskRatingBadgeLayout,
  }
}
