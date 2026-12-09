import type {
  ProjectCaseInsertImageSlot,
} from '../project/projectTypes.ts'
import {
  getCaseInsertMarkLayerKind,
  type CaseInsertMarkLayerKind,
} from './brandingSlotSources.ts'
import {
  isOptionalVisualFeatureEnabled,
} from '../editor/optionalVisualFeature.ts'

function isCaseInsertMarkSlotOfKind(
  slot: ProjectCaseInsertImageSlot,
  kind: CaseInsertMarkLayerKind,
) {
  const sourceId = slot.imageSource?.sourceId

  return Boolean(
    sourceId?.startsWith('case-') &&
      getCaseInsertMarkLayerKind(sourceId) === kind,
  )
}

export function getEnabledCaseInsertMarkSlotForKind(
  slots: readonly ProjectCaseInsertImageSlot[],
  kind: CaseInsertMarkLayerKind,
) {
  return slots.find((slot) =>
    isOptionalVisualFeatureEnabled(slot) &&
      isCaseInsertMarkSlotOfKind(slot, kind)) ?? null
}

export function getEnabledCaseInsertMarkSlotForSourcePrefix(
  slots: ProjectCaseInsertImageSlot[],
  kind: CaseInsertMarkLayerKind,
  sourcePrefix: string,
) {
  return slots.find((slot) => {
    const sourceId = slot.imageSource?.sourceId

    return Boolean(
      isOptionalVisualFeatureEnabled(slot) &&
        sourceId?.startsWith(sourcePrefix) &&
        isCaseInsertMarkSlotOfKind(slot, kind),
    )
  }) ?? null
}
