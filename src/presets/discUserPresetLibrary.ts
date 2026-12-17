import { DISC_TEXT_POINT_SIZE_MAX, DISC_TEXT_POINT_SIZE_MIN } from '../discText/pointSize.ts'
import { DISC_GEOMETRY_FIELDS } from '../templates/discGeometryDraft.ts'
import { discTemplates } from '../templates/discTemplates.ts'
import { profileTemplate, type DiscStyleProfile } from './discStyleProfile.ts'
import { listLayoutPresets, storeLayoutPreset } from './namedLayoutCatalog.ts'
import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeDiscTextStyle } from '../discText/styles.ts'
import { isUserDiscPresetId } from './discPresetDefinition.ts'
import { countDiscPresetSlots, type DiscUserPresetLayout } from './discUserPresetLayout.ts'
import { isNamedDiscPreset, type NamedDiscPreset, number, oneOf, color, nullable, list, shape, canonicalFields, type Check } from './discUserPresetValidation.ts'

export { isNamedDiscPreset, type NamedDiscPreset }
export type NamedDiscProfile = Omit<NamedDiscPreset, 'layout'> & { profile: DiscStyleProfile }
export type DiscLibraryEntry = NamedDiscPreset | NamedDiscProfile
const database = 'sbls-user-layout-presets'
const storeName = 'discLayouts'
const flag: Check = value => typeof value === 'boolean'
const dimensions = shape(Object.fromEntries(DISC_GEOMETRY_FIELDS.map(key => [
  key, (v: unknown) => typeof v === 'string' && v.length <= 32,
])))
const profileFields = shape({
  variant: oneOf([...Object.keys(discTemplates), 'custom']),
  dimensions: nullable(dimensions),
  placement: oneOf(['top', 'bottom', 'none']),
  colors: shape({ gradientStart: color, gradientEnd: color, accent: color }),
  text: list(value => {
    const item = value as DiscStyleProfile['text'][number]
    return !!item && DISC_TEXT_KEYS.includes(item.role) && shape({
      role: oneOf(DISC_TEXT_KEYS),
      fontSizePt: v => number(v) && Number(v) >= DISC_TEXT_POINT_SIZE_MIN && Number(v) <= DISC_TEXT_POINT_SIZE_MAX,
      style: v => !!v && canonicalFields(v, normalizeDiscTextStyle(item.role, item.style)),
    })(item)
  }),
  marks: shape({ media: flag, platforms: flag, technical: flag }),
  guides: shape({ centerHole: flag, outerEdge: flag, printableArea: flag, safeZone: flag }),
})

export function isDiscStyleProfile(value: unknown): value is DiscStyleProfile {
  const p = value as DiscStyleProfile
  return profileFields(p) && (p.variant === 'custom') === !!p.dimensions && !!profileTemplate(p) &&
    new Set(p.text.map(t => t.role)).size === p.text.length
}

export function isDiscLibraryEntry(value: unknown): value is DiscLibraryEntry {
  if (isNamedDiscPreset(value)) return true
  const p = value as NamedDiscProfile
  return !!p && typeof p === 'object' && !('layout' in p) && p.version === 1 && isUserDiscPresetId(p.id) &&
    typeof p.name === 'string' && !!p.name.trim() && p.name.length <= 100 && isDiscStyleProfile(p.profile)
}

export const listNamedDiscPresets = () => listLayoutPresets(database, storeName, isDiscLibraryEntry)

export async function saveNamedDiscProfile(name: string, profile: DiscStyleProfile) {
  const entry: NamedDiscProfile = { version: 1, id: 'user:disc-preset:' + crypto.randomUUID(), name: name.trim(), profile }
  if (!isDiscLibraryEntry(entry)) throw new Error('Check the profile name and Disc settings.')
  return storeLayoutPreset(database, storeName, entry)
}

export async function saveNamedDiscPreset(name: string, layout: DiscUserPresetLayout): Promise<NamedDiscPreset> {
  const preset: NamedDiscPreset = { version: 1, id: 'user:disc-preset:' + crypto.randomUUID(), name: name.trim(), layout }
  if (!countDiscPresetSlots(layout)) throw new Error('Include at least one item in the Disc layout first.')
  if (!isNamedDiscPreset(preset)) throw new Error('Choose a name of 1–100 characters and a valid Disc layout.')
  return storeLayoutPreset(database, storeName, preset)
}
