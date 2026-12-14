import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import { readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import { captureDiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'
import type { NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import type { DiscTemplate } from '../types/template.ts'
import { readDiscUserPresetOwners } from './appDiscUserPresetOwners.ts'
import { readDiscEditorDocumentBasis } from './appDiscEditorDocumentCommand.ts'
import { commitPreparedDiscBackgroundCompound } from './appDiscBackgroundCompoundCommand.ts'
import { planDiscUserPreset } from './appDiscUserPresetPlan.ts'

export function captureCurrentDiscPreset(root: ApplicationLifecycleCompositionRoot, rendered: DiscProjectSession | null, template: DiscTemplate) {
  const basis = readDiscEditorDocumentBasis(root, rendered)
  if (!basis) throw new Error('Finish the current edit before saving the layout.')
  return captureDiscUserPresetLayout(readDiscUserPresetOwners(basis.current.project, template), template)
}

export function applyNamedDiscPreset(root: ApplicationLifecycleCompositionRoot, rendered: DiscProjectSession | null,
  template: DiscTemplate, preset: NamedDiscPreset, afterCommit: (changed: boolean) => void) {
  const basis = readDiscEditorDocumentBasis(root, rendered)
  if (!basis) return { ok: false, message: 'Finish the current edit before applying the preset.' }
  const current = basis.current
  const plan = planDiscUserPreset(preset.layout, readDiscUserPresetOwners(current.project, template), template, current.project.discText)
  if (!plan.ok) return plan
  const bg = current.project.background
  const result = commitPreparedDiscBackgroundCompound(root, {
    sessionId: current.id, expectedRevision: current.revision, operation: { kind: 'asset', background: {
      note: bg.note, enabled: bg.enabled, scale: plan.background?.scale ?? bg.scale,
      offset: plan.background ? { x: plan.background.x, y: plan.background.y } : bg.offset,
      imageSize: bg.imageSize, imageSource: bg.imageSource, imageDataUrl: readDiscBackgroundAsset(bg.asset),
    } },
  }, { kind: 'preset', fields: plan.fields, guidedLayout: null }, scope => {
    if (scope.currentInteraction) afterCommit(root.getLifecycleState().activeSession?.revision !== current.revision)
  })
  if (result !== 'committed' && result !== 'no-op') return { ok: false, message: 'The Disc layout changed. Apply the preset again.' }
  const detail = plan.skipped ? ' Skipped ' + plan.skipped + (plan.skipped === 1 ? ' unmatched slot.' : ' unmatched slots.') : ''
  return { ok: true, message: 'Applied ' + preset.name + '.' + detail }
}
