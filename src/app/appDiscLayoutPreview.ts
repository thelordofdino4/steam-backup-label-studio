import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { projectDiscLayoutFields } from '../lifecycle/discNamedGuideCompletion.ts'
import type { NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import { planNamedDiscLayout } from './appNamedDiscPreset.ts'
import { readDiscUserPresetOwners } from './appDiscUserPresetOwners.ts'
import { planDiscPresetDocument, type DiscPresetDocumentPlanInput } from './appDiscPresetDocumentPlan.ts'
import { projectDiscPresetSiblingFields } from './appDiscBackgroundCompoundCommand.ts'
import { createDiscGuidedPlaceholderViewModels } from '../guidedPresets/discGuidedPlaceholderViewModel.ts'
import { createNamedGuidePlaceholders } from '../guidedPresets/discNamedGuidePreview.ts'
import { restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import { getNextDiscGuidedWorkflowForPresetApplication } from '../hooks/useDiscGuidedPlaceholderPreview.ts'
import type { DiscGuidedSlotState } from '../guidedPresets/discGuidedSlotState.ts'

// Read-only. No attachment, work invalidation, or history until Apply runs its own fresh plan.
export function previewDiscLayout(current: DiscProjectSession, input: DiscPresetDocumentPlanInput,
  state: DiscGuidedSlotState, named?: NamedDiscPreset) {
  const { selectedDiscTemplate: template, currentState, presetId } = input
  if (named) {
    const proposal = planNamedDiscLayout(current, template, named)
    if (!proposal.ok) return
    const project = projectDiscLayoutFields(current.project, proposal.plan)
    const pending = proposal.guidedLayout && restoreSavedDiscGuidedWorkflow({ guidedLayout: proposal.guidedLayout }).named
    const guides = pending ? createNamedGuidePlaceholders(pending, { choose() {}, omit() {} }) : []
    return { current, owners: readDiscUserPresetOwners(project, template), guides }
  }
  const { result, background, owners } = planDiscPresetDocument(input)
  if (!result.applied) return
  const fields = projectDiscPresetSiblingFields(currentState, owners, result.dispatchedOwners, result.activePresetRef ? 'preserve' : 'explicit')
  const project = projectDiscLayoutFields(current.project, { fields,
    background: background && { ...background.backgroundOffset, scale: background.backgroundScale } })
  const workflow = getNextDiscGuidedWorkflowForPresetApplication({
    currentWorkflow: restoreSavedDiscGuidedWorkflow(current.project.editor),
    presetId: result.canonicalPresetId ?? presetId, applied: true, ownerState: state,
  })
  const guides = createDiscGuidedPlaceholderViewModels({
    workflow, resolvedPreset: result.activeResolvedPreset ?? null, state, suggestions: [],
  })
  return { current, owners: readDiscUserPresetOwners(project, template), guides }
}
