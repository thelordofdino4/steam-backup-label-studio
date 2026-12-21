import { measureDiscGuideBounds } from '../editor/discPresetGuideBounds.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import { captureDiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'
import type { NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import type { DiscTemplate } from '../types/template.ts'
import { readDiscUserPresetOwners } from './appDiscUserPresetOwners.ts'
import { readDiscEditorDocumentBasis } from './appDiscEditorDocumentCommand.ts'
import { commitPreparedDiscBackgroundCompound } from './appDiscBackgroundCompoundCommand.ts'
import { namedGuideSlots } from '../presets/discNamedGuideSlots.ts'
import { saveNamedGuidance } from '../guidedPresets/discNamedGuidance.ts'
import { planDiscUserPreset } from './appDiscUserPresetPlan.ts'

export function captureCurrentDiscPreset(root: ApplicationLifecycleCompositionRoot, rendered: DiscProjectSession | null, template: DiscTemplate, preview?: HTMLElement | null) {
  const basis = readDiscEditorDocumentBasis(root, rendered)
  if (!basis) throw new Error('Finish the current edit before saving the layout.')
  const owners = readDiscUserPresetOwners(basis.current.project, template)
  const layout = captureDiscUserPresetLayout(owners, template)
  return preview ? { ...layout, guideBounds: measureDiscGuideBounds(preview, layout, owners) } : layout
}

export function applyNamedDiscPreset(root: ApplicationLifecycleCompositionRoot, rendered: DiscProjectSession | null,
  template: DiscTemplate, preset: NamedDiscPreset, afterCommit: (changed: boolean) => void) {
  const basis = readDiscEditorDocumentBasis(root, rendered)
  if (!basis) return { ok: false, message: 'Finish the current edit before applying the preset.' }
  const current = basis.current
  const proposal = planNamedDiscLayout(current, template, preset)
  if (!proposal.ok) return proposal
  const { plan, slots, completed, missing, guidedLayout, owners } = proposal
  const bg = current.project.background
  const result = commitPreparedDiscBackgroundCompound(root, {
    sessionId: current.id, expectedRevision: current.revision, operation: { kind: 'asset', background: {
      note: bg.note, enabled: bg.enabled, scale: plan.background?.scale ?? bg.scale,
      offset: plan.background ? { x: plan.background.x, y: plan.background.y } : bg.offset,
      imageSize: bg.imageSize, imageSource: bg.imageSource, imageDataUrl: readDiscBackgroundAsset(bg.asset),
    } },
  }, { kind: 'preset', fields: plan.fields, guidedLayout }, scope => {
    if (scope.currentInteraction) afterCommit(root.getLifecycleState().activeSession?.revision !== current.revision)
  })
  if (result !== 'committed' && result !== 'no-op') return { ok: false, message: 'The Disc layout changed. Apply the preset again.' }
  const detail = missing ? ' Choose a guide to fill ' + missing + (missing === 1 ? ' empty slot.' : ' empty slots.') : ''
  const needsCopyright = current.project.game.selectedSteamGame && !owners.projectMetadata.copyrightText.trim() &&
    slots.some(slot => slot.kind === 'text' && slot.role === 'copyright' && !completed.includes(slot.id))
  const hint = needsCopyright ? ' No copyright notice was imported. Use Legal Text to add your own.' : ''
  return { ok: true, message: 'Applied ' + preset.name + '.' + detail + hint }
}

export function planNamedDiscLayout(current: DiscProjectSession, template: DiscTemplate, preset: NamedDiscPreset) {
  const owners = readDiscUserPresetOwners(current.project, template)
  const plan = planDiscUserPreset(preset.layout, owners, template, current.project.discText)
  if (!plan.ok) return plan
  const slots = namedGuideSlots(preset.layout)
  const completed = slots.filter(slot => slot.targets(owners).length > slot.ordinal).map(slot => slot.id)
  const missing = slots.length - completed.length
  const guidedLayout = missing ? saveNamedGuidance({ id: preset.id, layout: preset.layout,
    completedSlotIds: completed, omittedSlotIds: [] }) : null
  return { ok: true as const, plan, slots, completed, missing, guidedLayout, owners }
}
