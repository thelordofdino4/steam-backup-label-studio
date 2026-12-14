import { normalizeDiscTextStyle } from '../discText/styles.ts'
import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { normalizeProjectCaseInsertReservedArtworkViewport } from '../caseInsert/artworkViewportState.ts'
import { normalizedProjectValueMatches } from '../lifecycle/canonicalProject.ts'
import { listLayoutPresets, storeLayoutPreset } from './namedLayoutCatalog.ts'
import type { CaseLayoutSlot, NamedCaseLayout } from './caseUserLayout.ts'

const database = 'sbls-case-layout-presets'
const store = 'caseLayouts'
const faces = ['cover', 'tray', 'leftSpine', 'rightSpine']
const imageRoles = ['background','title-artwork','additional-artwork','screenshot','logo-developer','logo-publisher',
  'additional-logo-developer','additional-logo-publisher','additional-logo-unassigned','mark-rating','mark-media','mark-platform','mark-technical']
const textRoles = [...DISC_TEXT_KEYS, 'tray-description','tray-minimum-requirements','tray-recommended-requirements',
  'additional-text','spine-title','features','additional-list']

function keys(value: unknown, required: string[], optional: string[] = []) {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    required.every(key => Object.hasOwn(value, key)) && Object.keys(value).every(key => required.includes(key) || optional.includes(key))
}
function validPlacement(value: unknown) {
  if (!keys(value, ['x','y','scale','rotation'], ['fontSizePt','width'])) return false
  const v = value as Record<string, number>
  return Object.values(v).every(Number.isFinite) && v.scale > 0 &&
    (v.fontSizePt === undefined || v.fontSizePt > 0) && (v.width === undefined || v.width > 0)
}
function validSlot(slot: CaseLayoutSlot) {
  if (!keys(slot, ['kind','role','face','fields']) || !faces.includes(slot.face)) return false
  const f = slot.fields
  if (slot.kind === 'image') {
    const s = slot.fields
    return imageRoles.includes(slot.role) && keys(s, ['layout','fit','frame','reservedArtworkViewport']) &&
      validPlacement(s.layout) && ['cover','contain','scale','crop'].includes(s.fit) &&
      normalizedProjectValueMatches(s.frame, normalizeAdditionalArtworkFrame(s.frame)) &&
      (s.reservedArtworkViewport === null || normalizedProjectValueMatches(s.reservedArtworkViewport,
        normalizeProjectCaseInsertReservedArtworkViewport(s.reservedArtworkViewport, slot.face)))
  }
  if (slot.kind === 'text') {
    const s = slot.fields
    return textRoles.includes(slot.role) && keys(s, ['layout','style','avoidVisualElements'], ['align']) &&
      validPlacement(s.layout) && typeof s.avoidVisualElements === 'boolean' &&
      (s.align === undefined || ['left','center','right'].includes(s.align)) &&
      normalizedProjectValueMatches(s.style, normalizeDiscTextStyle('title', s.style))
  }
  return slot.kind === 'banner' && slot.role === 'steam' && keys(f, ['colors','lockupLayout']) &&
    validPlacement(slot.fields.lockupLayout) && keys(slot.fields.colors, ['gradientStart','gradientEnd','accent']) &&
    Object.values(slot.fields.colors).every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))
}
export function isNamedCaseLayout(value: unknown): value is NamedCaseLayout {
  const p = value as NamedCaseLayout | null
  return !!p && keys(p, ['version','id','name','template','slots'], ['nameKey']) && p.version === 1 &&
    typeof p.id === 'string' && /^user:case-preset:[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(p.id) &&
    typeof p.name === 'string' && !!p.name.trim() && p.name.length <= 100 && p.template === 'jewelCase' &&
    Array.isArray(p.slots) && p.slots.length > 0 && p.slots.every(validSlot)
}
export const listNamedCaseLayouts = () => listLayoutPresets(database, store, isNamedCaseLayout)
export async function saveCaseLayout(name: string, slots: CaseLayoutSlot[]) {
  if (!slots.length) throw new Error('Include at least one item in the Case layout first.')
  const layout: NamedCaseLayout = { version: 1, id: 'user:case-preset:' + crypto.randomUUID(), name: name.trim(), template: 'jewelCase', slots }
  if (!isNamedCaseLayout(layout)) throw new Error('Choose a name of 1–100 characters and a valid Case layout.')
  return storeLayoutPreset(database, store, layout)
}
