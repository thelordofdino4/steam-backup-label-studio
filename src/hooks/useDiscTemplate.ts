import { useMemo, useState } from 'react'
import { createDiscDimensionEditingState, getDiscDimensionFieldViews, updateDiscDimensionDraft } from '../templates/discDimensionEditing'
import type { CommittedDiscProject } from '../lifecycle/canonicalProject.ts'
import type { DiscTemplateGeometryGuardrailState } from '../layout/discTemplateGeometryGuardrail'
import {
  CUSTOM_OUTER_DIAMETER_MAX_MM,
  createDefaultDiscTemplateState,
  createDiscTemplateGuideOverlay,
  createDiscTemplateSelectionChange,
  discTemplateOptions,
  discTemplates,
  getDiscTemplateExportPreviewFallbackSize,
  getIsCustomDiscTemplate,
  getSelectedDiscTemplate,
  readSavedDiscTemplate,
  restoreDiscTemplateRuntimeState,
  type DiscTemplateState,
  type CustomDiscDimensionKey,
  type RestorableDiscTemplateState,
} from '../templates/discTemplateStateModel'

export type UseDiscTemplateOptions = {
  template: CommittedDiscProject['template'] | undefined
  announceStatus: (message: string) => void
  commitTemplateChange: (state: DiscTemplateState, project: () => void) => boolean
  getGeometryGuardrailState: () => DiscTemplateGeometryGuardrailState
}

// Invalid input and custom dimensions remembered while a built-in is selected are UI state.
function dimensionDraft({ rawDraft, diagnostics, templateState }: ReturnType<typeof createDiscDimensionEditingState>) {
  return { rawDraft, diagnostics,
    inactiveCustom: templateState.selectedDiscTemplateId === 'custom' ? null : templateState.customDiscTemplate }
}

export function useDiscTemplate({
  template,
  announceStatus,
  commitTemplateChange,
  getGeometryGuardrailState,
}: UseDiscTemplateOptions) {
  const saved = useMemo(() => template && readSavedDiscTemplate(template), [template])
  const [draft, setDraft] = useState(() => dimensionDraft(createDiscDimensionEditingState(createDefaultDiscTemplateState())))
  const discTemplateState: DiscTemplateState = useMemo(() => ({
    selectedDiscTemplateId: saved?.selectedDiscTemplateId ?? 'standardPrintableDisc',
    customDiscTemplate: saved?.customDiscTemplate ?? draft.inactiveCustom ?? createDefaultDiscTemplateState().customDiscTemplate,
  }), [saved, draft.inactiveCustom])
  const dimensionEditing = { ...draft, templateState: discTemplateState }
  const selectedDiscTemplate = useMemo(
    () => getSelectedDiscTemplate(discTemplateState),
    [discTemplateState],
  )
  const isCustomDiscTemplate = getIsCustomDiscTemplate(discTemplateState)
  const guideOverlay = useMemo(
    () => createDiscTemplateGuideOverlay(selectedDiscTemplate),
    [selectedDiscTemplate],
  )
  const discExportPreviewFallbackSize = useMemo(
    () => getDiscTemplateExportPreviewFallbackSize(selectedDiscTemplate),
    [selectedDiscTemplate],
  )

  function resetDiscTemplateState() {
    setDraft(dimensionDraft(createDiscDimensionEditingState(createDefaultDiscTemplateState())))
  }

  function restoreDiscTemplateState(templateState: RestorableDiscTemplateState) {
    setDraft(dimensionDraft(createDiscDimensionEditingState(
      restoreDiscTemplateRuntimeState(discTemplateState, templateState))))
  }

  function handleTemplateChange(templateId: RestorableDiscTemplateState['selectedDiscTemplateId']) {
    const templateChange = createDiscTemplateSelectionChange(
      discTemplateState,
      templateId,
    )

    if (commitTemplateChange(templateChange.state, () =>
      setDraft(dimensionDraft(createDiscDimensionEditingState(templateChange.state))))) {
      announceStatus(templateChange.statusMessage)
    }
  }

  function handleCustomDimensionChange(
    field: CustomDiscDimensionKey,
    value: string,
  ) {
    const dimensionChange = updateDiscDimensionDraft(
      dimensionEditing, field, value, getGeometryGuardrailState())
    if (dimensionChange.changed && dimensionChange.selectedTemplateToClamp) {
      commitTemplateChange(dimensionChange.state.templateState, () => setDraft(dimensionDraft(dimensionChange.state)))
    } else {
      setDraft(dimensionDraft(dimensionChange.state))
    }
    if (dimensionChange.statusMessage) announceStatus(dimensionChange.statusMessage)
  }

  return {
    selectedDiscTemplateId: discTemplateState.selectedDiscTemplateId,
    customDiscTemplate: discTemplateState.customDiscTemplate,
    customDimensionFields: getDiscDimensionFieldViews(dimensionEditing),
    selectedDiscTemplate,
    defaultDiscTemplate: discTemplates.standardPrintableDisc,
    discTemplateOptions,
    customOuterDiameterMaxMm: CUSTOM_OUTER_DIAMETER_MAX_MM,
    isCustomDiscTemplate,
    guideOverlay,
    discExportPreviewFallbackSize,
    resetDiscTemplateState,
    restoreDiscTemplateState,
    handleTemplateChange,
    handleCustomDimensionChange,
  }
}
