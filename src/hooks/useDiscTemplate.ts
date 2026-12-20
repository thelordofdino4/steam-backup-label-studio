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

type GeometryRevision = Readonly<{ id: string; revision: number }>
type PreparedTemplateChange = Readonly<{
  moved: readonly string[]
  apply: (project: () => void) => boolean
}>

export type UseDiscTemplateOptions = {
  template: CommittedDiscProject['template'] | undefined
  announceStatus: (message: string) => void
  session: GeometryRevision | null
  prepareTemplateChange: (state: DiscTemplateState) => PreparedTemplateChange | null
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
  prepareTemplateChange,
  session,
  getGeometryGuardrailState,
}: UseDiscTemplateOptions) {
  const saved = useMemo(() => template && readSavedDiscTemplate(template), [template])
  const [draft, setDraft] = useState(() => dimensionDraft(createDiscDimensionEditingState(createDefaultDiscTemplateState())))
  const discTemplateState: DiscTemplateState = useMemo(() => ({
    selectedDiscTemplateId: saved?.selectedDiscTemplateId ?? 'standardPrintableDisc',
    customDiscTemplate: saved?.customDiscTemplate ?? draft.inactiveCustom ?? createDefaultDiscTemplateState().customDiscTemplate,
  }), [saved, draft.inactiveCustom])
  const [review, setReview] = useState<{
    basis: GeometryRevision
    plan: PreparedTemplateChange
    candidate: ReturnType<typeof createDiscDimensionEditingState>
    message?: string
  } | null>(null)
  const pending = session && review?.basis.id === session.id && review.basis.revision === session.revision
    ? review : null
  if (review && !pending) setReview(null)
  const dimensionEditing = { ...(pending?.candidate ?? draft), templateState: discTemplateState }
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
    setReview(null)
    setDraft(dimensionDraft(createDiscDimensionEditingState(createDefaultDiscTemplateState())))
  }

  function restoreDiscTemplateState(templateState: RestorableDiscTemplateState) {
    setReview(null)
    setDraft(dimensionDraft(createDiscDimensionEditingState(
      restoreDiscTemplateRuntimeState(discTemplateState, templateState))))
  }

  function accept(plan: PreparedTemplateChange, candidate: ReturnType<typeof createDiscDimensionEditingState>, message?: string) {
    if (plan.apply(() => setDraft(dimensionDraft(candidate)))) {
      if (plan.moved.length && candidate.templateState.selectedDiscTemplateId === discTemplateState.selectedDiscTemplateId)
        announceStatus('Disc geometry applied. You can restore the previous layout in Template.')
      else if (message) announceStatus(message)
    } else {
      announceStatus('The project changed or is busy. Choose the template or dimensions again.')
    }
  }

  function propose(candidate: ReturnType<typeof createDiscDimensionEditingState>, message?: string, immediate = false) {
    setReview(null)
    const plan = prepareTemplateChange(candidate.templateState)
    if (!plan || !session) {
      announceStatus('The project is busy. Choose the template or dimensions again.')
      return
    }
    if (!immediate && plan.moved.length) {
      setReview({ basis: { id: session.id, revision: session.revision }, plan, candidate, message })
    } else {
      accept(plan, candidate, message)
    }
  }

  function handleTemplateChange(templateId: RestorableDiscTemplateState['selectedDiscTemplateId']) {
    if (templateId === discTemplateState.selectedDiscTemplateId) {
      setReview(null)
      return
    }
    const change = createDiscTemplateSelectionChange(discTemplateState, templateId)
    propose(createDiscDimensionEditingState(change.state), change.statusMessage, true)
  }

  function handleCustomDimensionChange(
    field: CustomDiscDimensionKey,
    value: string,
  ) {
    const dimensionChange = updateDiscDimensionDraft(
      dimensionEditing, field, value, getGeometryGuardrailState())
    if (dimensionChange.changed && dimensionChange.selectedTemplateToClamp) {
      propose(dimensionChange.state)
    } else {
      setReview(null)
      setDraft(dimensionDraft(dimensionChange.state))
    }
    if (dimensionChange.statusMessage) announceStatus(dimensionChange.statusMessage)
  }

  return {
    selectedDiscTemplateId: discTemplateState.selectedDiscTemplateId,
    customDiscTemplate: discTemplateState.customDiscTemplate,
    customDimensionFields: getDiscDimensionFieldViews(dimensionEditing),
    geometryReview: pending && {
      template: getSelectedDiscTemplate(pending.candidate.templateState),
      variant: pending.candidate.templateState.selectedDiscTemplateId,
      moved: pending.plan.moved,
      apply() {
        setReview(null)
        accept(pending.plan, pending.candidate, pending.message)
      },
      cancel() {
        setReview(null)
        setDraft(dimensionDraft(createDiscDimensionEditingState(discTemplateState)))
      },
    },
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
