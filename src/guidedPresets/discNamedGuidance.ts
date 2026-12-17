import { isNamedDiscPreset } from '../presets/discUserPresetValidation.ts'
import { namedGuideSlots, type NamedGuideId } from '../presets/discNamedGuideSlots.ts'
import type { DiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'
import type { SavedDiscGuidedLayoutState } from '../project/projectTypes.ts'

export type DiscNamedGuidance = {
  id: string
  layout: DiscUserPresetLayout
  omittedSlotIds: NamedGuideId[]
  completedSlotIds: NamedGuideId[]
}

export function saveNamedGuidance(named: DiscNamedGuidance): SavedDiscGuidedLayoutState {
  return { id: named.id, version: 1, namedLayout: named.layout,
    omittedSlotIds: [...named.omittedSlotIds], completedSlotIds: [...named.completedSlotIds] }
}

export function readNamedGuidance(value: Record<string, unknown>): DiscNamedGuidance | null {
  if (!value.namedLayout) return null
  const preset = { id: value.id, version: value.version, name: 'Layout', layout: value.namedLayout }
  if (!isNamedDiscPreset(preset)) return null
  const valid = namedGuideSlots(preset.layout).map(slot => slot.id)
  function known(ids: unknown) {
    const values = new Set(Array.isArray(ids) ? ids : [])
    return valid.filter(id => values.has(id))
  }
  return { id: preset.id, layout: preset.layout, omittedSlotIds: known(value.omittedSlotIds),
    completedSlotIds: known(value.completedSlotIds) }
}

export function pendingNamedSlots(named: DiscNamedGuidance) {
  const excluded = new Set([...named.omittedSlotIds, ...named.completedSlotIds])
  return namedGuideSlots(named.layout).filter(slot => !excluded.has(slot.id))
}
