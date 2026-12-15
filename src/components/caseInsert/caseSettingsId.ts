import type { CaseQuickSurface } from '../../editor/previewQuickActions'

export function caseSettingsId(surface: CaseQuickSurface, ...path:
  | ['title']
  | ['text-block' | 'text-list' | 'logoSlots' | 'markSlots', string]
) {
  return ['case-settings', surface, ...path].join(':')
}
