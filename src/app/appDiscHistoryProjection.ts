import { readCommittedLogoAssets } from '../project/projectLogoAssets.ts'
import { readCommittedPlatformMarks } from '../project/projectPlatformMarks.ts'
import { readCommittedMediaMark } from '../project/projectMediaMark.ts'
import { readCommittedRatingBadge } from '../project/projectRatingBadge.ts'
import { readCommittedTechnicalMarks } from '../project/projectTechnicalMarks.ts'
import { createDiscTextContentSelector, readCommittedDiscTextLayout } from '../discText/committedContent.ts'
import { normalizeProjectTitleArtwork } from '../project/projectTitleArtwork.ts'
import { readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import { discTemplates, type RestorableDiscTemplateState } from '../templates/discTemplateStateModel.ts'
import type { DiscTemplate } from '../types/template.ts'
import type { DiscLegacyProjectProjection } from '../project/createProjectSnapshot.ts'
import {
  reconstructActiveDiscPresetState, type RegisteredDiscPresetApplicationState,
} from './appRegisteredDiscPresetApplication.ts'
import type { ActiveDiscPresetState } from '../presets/discPresetTargetedApplication.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { isCommittedDiscProject, discTextProjectionMatches, normalizedProjectValueMatches } from '../lifecycle/canonicalProject.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import type { DiscTextLayoutSettings } from '../discText/types.ts'
import { createDefaultProjectMetadata } from '../project/projectMetadata.ts'
import { createSavedDiscGuidedLayout, restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import type { DiscGuidedWorkflowState } from '../guidedPresets/discGuidedWorkflow.ts'
import type {
  ProjectMetadata,
  ProjectTitleArtwork,
} from '../project/projectTypes.ts'

type DiscHistoryProjection = Readonly<{
  /** Background already renders directly from the accepted lifecycle snapshot. */
  template?: RestorableDiscTemplateState
  titleArtwork?: ProjectTitleArtwork
  guidedWorkflow?: DiscGuidedWorkflowState
  discTextLayout?: DiscTextLayoutSettings
}>

/**
 * Bridge only the Disc edits whose editor projection is known to be lossless.
 * This is deliberately not file restoration: it has no layout normalization,
 * defaults, workspace changes, or selection clearing. Run before committing a
 * history step so an unsupported delta cannot strand the editor mid-restore.
 */
export function prepareDiscHistoryProjection(
  current: DiscProjectSession,
  target: DiscProjectSession['project'],
): DiscHistoryProjection | null {
  const keys = new Set([...Object.keys(current.project), ...Object.keys(target)])
  const plan: { -readonly [Key in keyof DiscHistoryProjection]: DiscHistoryProjection[Key] } = {}
  for (const key of keys) {
    // These fields are selected directly from the accepted history head.
    if (key === 'background' || key === 'export' || key === 'titleArtwork' || key === 'additionalArtwork' || key === 'discNumberArtwork' || key === 'steamBackupLogo') continue
    const before = Reflect.get(current.project, key)
    const after = Reflect.get(target, key)
    if (before === after) continue
    if (normalizedProjectValueMatches(before, after)) continue
    switch (key) {
      case 'title':
      case 'game': {
        const game = target.game
        if (!game || typeof game.manualTitle !== 'string' || target.title !== game.manualTitle ||
          !normalizedProjectValueMatches(game, { manualTitle: game.manualTitle, selectedSteamGame: game.selectedSteamGame }) ||
          (game.selectedSteamGame !== null && (typeof game.selectedSteamGame?.title !== 'string' ||
            !Number.isSafeInteger(game.selectedSteamGame.appId) || game.selectedSteamGame.appId < 1))) return null
        break
      }
      case 'metadata': {
        const metadata = target.metadata
        const keys = Object.keys(createDefaultProjectMetadata()) as (keyof ProjectMetadata)[]
        if (!metadata || !keys.every(key => typeof metadata[key] === 'string') ||
          !['none', 'ESRB', 'PEGI', 'USK', 'custom'].includes(metadata.ratingSystem)) return null
        break
      }
      case 'template': {
        const template = target.template
        const variant = template.variant
        if (variant === 'custom') {
          if (template.customDimensions?.id !== 'custom') return null
          plan.template = { selectedDiscTemplateId: variant, customDiscTemplate: structuredClone(template.customDimensions) as DiscTemplate }
        } else {
          if (!Object.hasOwn(discTemplates, variant) || template.customDimensions != null) return null
          plan.template = { selectedDiscTemplateId: variant }
        }
        break
      }
      case 'ratingBadge': break
      case 'mediaMark': break
      case 'platformMarks': break
      case 'logoAssets': break
      case 'technicalMarks': break
      case 'editor': break
      case 'discText': break
      default:
        return null
    }
  }
  const guidedMayNeedRefit = plan.template || current.project.game !== target.game || current.project.metadata !== target.metadata ||
    current.project.discText?.valueSources !== target.discText?.valueSources || current.project.discText?.settings !== target.discText?.settings ||
    current.project.discText?.layout !== target.discText?.layout ||
    current.project.discText?.values !== target.discText?.values || current.project.discText?.titleValue !== target.discText?.titleValue ||
    current.project.discText?.htmlSources !== target.discText?.htmlSources || current.project.discText?.markdownSources !== target.discText?.markdownSources || current.project.discText?.styles !== target.discText?.styles
  if (guidedMayNeedRefit || !normalizedProjectValueMatches(current.project.editor, target.editor)) {
    // Even with unchanged slot IDs, a new template invalidates the attachment.
    const workflow = restoreSavedDiscGuidedWorkflow(target.editor)
    const saved = createSavedDiscGuidedLayout(workflow)
    if (!normalizedProjectValueMatches(target.editor, saved ? { guidedLayout: saved } : undefined)) return null
    if (saved || !normalizedProjectValueMatches(current.project.editor, target.editor)) plan.guidedWorkflow = workflow
  }
  return Object.freeze(plan)
}

export function readDiscHistoryTemplate(
  template: RestorableDiscTemplateState,
): DiscTemplate | undefined {
  return template.selectedDiscTemplateId === 'custom' ? template.customDiscTemplate :
    discTemplates[template.selectedDiscTemplateId]
}

/** Rebuild the fitted Guided attachment from accepted owner values, not Open.
 * Unchanged needed owners may come from the mounted editor only if its captured
 * projection still matches the source revision. A blank destination clears the
 * attachment; missing exact registry resolution rejects the step in preflight. */
export function prepareDiscHistoryGuidedAttachment({
  workflow, current, target, plan, renderProjection, rendered, template,
}: Readonly<{
  workflow: DiscGuidedWorkflowState
  current: DiscProjectSession['project']
  target: DiscProjectSession['project']
  plan: DiscHistoryProjection
  renderProjection: DiscLegacyProjectProjection
  rendered: Omit<RegisteredDiscPresetApplicationState, 'background'>
  template: DiscTemplate
}>): Readonly<{ workflow: DiscGuidedWorkflowState; attachment: ActiveDiscPresetState | null }> | null {
  if (!workflow.activeLayout) return Object.freeze({ workflow, attachment: null })
  if (!discTextProjectionMatches(renderProjection.discText, current.discText)) return null
  const content = createDiscTextContentSelector()(target.discText, target.game.selectedSteamGame?.appId, target.metadata)
  const attachment = reconstructActiveDiscPresetState({
    workflow, selectedDiscTemplate: template,
    currentState: {
      ...rendered,
      titleArtwork: plan.titleArtwork ?? normalizeProjectTitleArtwork(target.titleArtwork, template, target.steamBackupLogo.placement),
      ratingBadge: readCommittedRatingBadge(target.ratingBadge, template, target.metadata),
      mediaMark: readCommittedMediaMark(target.mediaMark, template),
      platformMarks: readCommittedPlatformMarks(target.platformMarks, template),
      logoAssets: readCommittedLogoAssets(target.logoAssets, template),
      discTextSettings: content.settings,
      discTextLayout: plan.discTextLayout ?? readCommittedDiscTextLayout(target.discText?.layout, target.steamBackupLogo.placement, template),
      discTextStyles: content.styles,
      discTextTitleValue: content.titleValue,
      discTextHtmlSources: content.htmlSources,
      discTextValues: content.values,
      discTextValueSources: content.valueSources,
      metadata: target.metadata ?? rendered.metadata,
      technicalMarks: readCommittedTechnicalMarks(target.technicalMarks, template),
      background: {
        enabled: target.background.enabled ?? true,
        imageDataUrl: readDiscBackgroundAsset(target.background.asset),
        imageSource: target.background.imageSource ?? null,
        imageSize: target.background.imageSize ?? null,
        scale: target.background.scale,
        offset: target.background.offset,
      },
    },
  })
  return attachment ? Object.freeze({ workflow, attachment }) : null
}

/** Stages a lossless mirror before the exact-generation transition, then writes
 * it only if a synchronous lifecycle subscriber has not replaced the session.
 * A later committed editor render still has to acknowledge the pending fence. */
export function stepProjectedDiscHistory(
  root: ApplicationLifecycleCompositionRoot,
  direction: 'undo' | 'redo',
  editor: Readonly<{
    batch(apply: () => void): void
    setTemplate?(value: RestorableDiscTemplateState): void
    /** Prepare both persisted slots and their runtime attachment from target. */
    prepareGuidedAttachment?(
      workflow: DiscGuidedWorkflowState, target: DiscProjectSession['project'],
      plan: DiscHistoryProjection, current: DiscProjectSession['project'],
    ): (() => void) | null
  }>,
): ReturnType<ApplicationLifecycleCompositionRoot['stepDiscDocumentHistory']> {
  const basis = root.getStateSnapshot()
  const current = basis.state.activeSession
  const history = basis.discHistory
  if (current?.kind !== 'disc' || !history || !root.canCommitDiscBackground()) return 'unavailable'
  const target = direction === 'undo' ? history.past.at(-1) : history.future[0]
  if (!target) return 'no-op'
  if (history.sessionId !== current.id || history.current !== current.project ||
      !isCommittedDiscProject(target)) return 'stale'
  const plan = prepareDiscHistoryProjection(current, target)
  if (!plan || (plan.template && !editor.setTemplate)) return 'unavailable'
  const applyGuided = plan.guidedWorkflow ? editor.prepareGuidedAttachment?.(plan.guidedWorkflow, target, plan, current.project) : undefined
  if (plan.guidedWorkflow && !applyGuided) return 'unavailable'
  let result: ReturnType<ApplicationLifecycleCompositionRoot['stepDiscDocumentHistory']> | undefined
  editor.batch(() => {
    result = root.stepDiscDocumentHistory({ sessionId: current.id, expectedGeneration: basis.generation, direction })
    if (result !== 'committed') return
    const accepted = root.getStateSnapshot()
    const session = accepted.state.activeSession
    if (session?.kind !== 'disc' || session.id !== current.id ||
        session.revision !== current.revision + 1 || session.project !== target ||
        !accepted.discHistoryProjectionPending) return
    if (plan.template) editor.setTemplate?.(plan.template)
    applyGuided?.()
  })
  if (!result) throw new Error('The history editor batch must run synchronously.')
  return result
}
