import { readDiscUserPresetOwners } from './appDiscUserPresetOwners.ts'
import { readDiscEditorDocumentBasis, applyDiscEditorDocumentEdit } from './appDiscEditorDocumentCommand.ts'
import { prepareDiscHistoryGuidedAttachment } from './appDiscHistoryProjection.ts'
import { planDiscStyleProfile, type ProfileGeometry } from '../lifecycle/discStyleProfilePlan.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { captureDiscStyleProfile } from '../presets/discStyleProfile.ts'
import type { NamedDiscProfile } from '../presets/discUserPresetLibrary.ts'
import { restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import { readSavedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import type { ActiveDiscPresetState } from '../presets/discPresetTargetedApplication.ts'

type Options = {
  root: ApplicationLifecycleCompositionRoot
  rendered: DiscProjectSession | null
  draftPending: boolean
  geometry: () => ProfileGeometry
  batch: (apply: () => void) => void
  restoreTemplate: (value: ReturnType<typeof readSavedDiscTemplate>) => void
  restoreAttachment: (value: ActiveDiscPresetState | null) => void
  remember: (accepted: DiscProjectSession) => void
  announce: (message: string) => void
}

export function discProfileActions(options: Options) {
  const { root, rendered, draftPending } = options
  function read() {
    if (draftPending) throw new Error('Finish or cancel the template edit first.')
    const basis = readDiscEditorDocumentBasis(root, rendered)
    if (!basis) throw new Error('Finish the current edit first.')
    return basis.current
  }
  return {
    revisionKey: JSON.stringify([rendered?.id, rendered?.revision, draftPending]),
    capture() {
      const { project } = read()
      const template = readSavedDiscTemplate(project.template).selectedDiscTemplate
      return captureDiscStyleProfile(project, readDiscUserPresetOwners(project, template))
    },
    prepare(entry: NamedDiscProfile) {
      const current = read()
      const plan = planDiscStyleProfile(current, entry.profile, options.geometry())
      const template = readSavedDiscTemplate(plan.target.template)
      const workflow = restoreSavedDiscGuidedWorkflow(plan.target.editor)
      const guided = workflow.activeLayout ? prepareDiscHistoryGuidedAttachment({
        workflow, target: plan.target, plan: {}, template: template.selectedDiscTemplate,
      }) : null
      if (workflow.activeLayout && !guided) throw new Error('This profile cannot preserve the current guided layout.')
      return {
        needsReview: plan.needsReview, changes: plan.changes, moved: plan.moved, notice: plan.notice,
        confirm() {
          const basis = readDiscEditorDocumentBasis(root, current)
          if (!basis || !applyDiscEditorDocumentEdit(root, basis, { kind: 'style-profile', plan }, options.batch, accepted => {
            if (accepted.revision === current.revision) return
            if (current.project.template !== accepted.project.template) options.restoreTemplate(template)
            if (guided) options.restoreAttachment(guided.attachment)
            options.remember(accepted)
          })) throw new Error('The project changed or is busy. Review the profile again.')
          options.announce((plan.changes.length ? 'Applied ' + entry.name + '.' : 'Disc settings already match.') + plan.notice)
        },
      }
    },
  }
}

export type DiscProfileActions = ReturnType<typeof discProfileActions>
