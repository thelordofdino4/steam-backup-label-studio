import { readDiscUserPresetOwners } from '../app/appDiscUserPresetOwners.ts'
import { planDiscUserPreset } from '../app/appDiscUserPresetPlan.ts'
import { pendingNamedSlots, saveNamedGuidance } from '../guidedPresets/discNamedGuidance.ts'
import type { NamedGuideId } from '../presets/discNamedGuideSlots.ts'
import { discPresetGeometry } from '../presets/discUserPresetLayout.ts'
import { restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import { readSavedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import { captureDiscRemainderWithOwnedBackground, flipCapturedDiscBanner, normalizedProjectValueMatches, replaceCapturedDiscBackground,
  replaceCapturedDiscSetting, type CommittedDiscProject } from './canonicalProject.ts'
import type { DiscPresetSiblingFields } from './discPresetSiblingFields.ts'

/** Banner and disc-number fields have individual checked owners, including when
 * their reusable appearance is applied alongside another owner's layout. */
export function applyDiscPresetSettings(project: CommittedDiscProject, fields: DiscPresetSiblingFields) {
  let next = project
  const banner = fields.steamBackupLogo
  if (banner) {
    // Preset and profile plans supply their companion placements in the same
    // transaction. A visible side switch is not a visibility toggle.
    const previous = project.steamBackupLogo.placement
    next = previous !== 'none' && banner.placement !== 'none' && previous !== banner.placement
      ? flipCapturedDiscBanner(next, banner.placement)
      : replaceCapturedDiscSetting(next, { kind: 'banner-visibility', placement: banner.placement })
    for (const field of ['gradientStart', 'gradientEnd', 'accent'] as const) {
      if (banner.bannerColors) next = replaceCapturedDiscSetting(next, { kind: 'banner-color', field, value: banner.bannerColors[field] })
    }
    for (const field of ['scale', 'offsetX', 'offsetY'] as const) {
      if (banner.lockupLayout) next = replaceCapturedDiscSetting(next, { kind: 'banner-layout', field, value: banner.lockupLayout[field] })
    }
  }
  const number = fields.discNumberArtwork
  if (number?.mode) next = replaceCapturedDiscSetting(next, { kind: 'number-mode', mode: number.mode })
  if (number?.badgeSet) next = replaceCapturedDiscSetting(next, { kind: 'number-badge-set', badgeSet: number.badgeSet })
  return next
}

/** A guide consumes only a newly populated owner identity. Editing an older
 * item, adding an empty row, failing an upload and Undo never consume slots. */
export function completeNamedGuideFills(before: CommittedDiscProject, candidate: CommittedDiscProject, preferred?: NamedGuideId) {
  if (!before.editor?.guidedLayout?.namedLayout || before.editor !== candidate.editor &&
    !normalizedProjectValueMatches(before.editor, candidate.editor)) return candidate
  const named = restoreSavedDiscGuidedWorkflow(before.editor).named
  if (!named) return candidate
  const template = readSavedDiscTemplate(candidate.template).selectedDiscTemplate
  if (!normalizedProjectValueMatches(discPresetGeometry(template), named.layout.geometry)) {
    const { background, editor, ...remainder } = candidate
    void background
    void editor
    return captureDiscRemainderWithOwnedBackground(remainder, candidate)
  }
  const slots = pendingNamedSlots(named)
  if (preferred) slots.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred))
  if (!slots.length) return candidate
  const old = readDiscUserPresetOwners(before, template)
  const owners = readDiscUserPresetOwners(candidate, template)
  const completed = [...named.completedSlotIds]
  const consumed = new Set<string>()
  let next = candidate
  for (const slot of slots) {
    const oldIds = slot.targets(old)
    const key = (id: string) => JSON.stringify([slot.kind, slot.role, id])
    const id = slot.targets(owners).find(item => !oldIds.includes(item) && !consumed.has(key(item)))
    if (!id) continue
    const plan = planDiscUserPreset(slot.layout, readDiscUserPresetOwners(next, template), template, next.discText, id)
    if (!plan.ok) continue
    consumed.add(key(id))
    completed.push(slot.id)
    next = projectDiscLayoutFields(next, plan, {
      ...next.editor, guidedLayout: saveNamedGuidance({ ...named, completedSlotIds: completed }),
    })
  }
  return next
}

/** Materialize a proposed layout against existing asset handles only. */
export function projectDiscLayoutFields(
  project: CommittedDiscProject,
  plan: { fields: DiscPresetSiblingFields; background?: {x: number; y: number; scale: number} | null },
  editor = project.editor,
) {
  let next = applyDiscPresetSettings(project, plan.fields)
  if (plan.background) {
    const { x, y, scale } = plan.background
    next = replaceCapturedDiscBackground(next, { ...next.background, scale, offset: { x, y } })
  }
  const { background, ...remainder } = next
  void background
  const { discText, ratingBadge, steamBackupLogo, discNumberArtwork, ...direct } = plan.fields
  void steamBackupLogo
  void discNumberArtwork
  const badge = next.ratingBadge
  return captureDiscRemainderWithOwnedBackground({ ...remainder, ...direct,
    ...(discText && { discText: { ...next.discText, ...discText } }),
    ...(ratingBadge && badge && { ratingBadge: { ...badge, layout: { ...badge.layout, ...ratingBadge.layout },
      uskBadge: { ...badge.uskBadge, layout: { ...badge.uskBadge.layout, ...ratingBadge.uskLayout } } } }),
    ...(editor && { editor }),
  }, next)
}
