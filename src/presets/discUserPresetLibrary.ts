import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeDiscTextStyle } from '../discText/styles.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { PLATFORM_MARK_OPTIONS, PLATFORM_MARK_THEME_OPTIONS } from '../project/projectPlatformMarks.ts'
import { TECHNICAL_MARK_OPTIONS } from '../project/projectTechnicalMarks.ts'
import { isUserDiscPresetId } from './discPresetDefinition.ts'
import { countDiscPresetSlots, type DiscUserPresetLayout } from './discUserPresetLayout.ts'

export type NamedDiscPreset = { version: 1; id: string; name: string; layout: DiscUserPresetLayout }
const storeName = 'discLayouts'
type Check = (value: unknown) => boolean
const number: Check = value => typeof value === 'number' && Number.isFinite(value)
const positive: Check = value => number(value) && Number(value) > 0
const color: Check = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const oneOf = (items: readonly string[]): Check => value => typeof value === 'string' && items.includes(value)
const nullable = (check: Check): Check => value => value === null || check(value)
const list = (check: Check): Check => value => Array.isArray(value) && value.every(check)
function shape(fields: Record<string, Check>): Check {
  return value => !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === Object.keys(fields).length &&
    Object.entries(fields).every(([key, check]) => Object.hasOwn(value, key) && check(Reflect.get(value, key)))
}
function canonicalFields(value: unknown, normalized: object) {
  return !!value && typeof value === 'object' && Object.keys(value).length === Object.keys(normalized).length &&
    Object.entries(normalized).every(([k,v]) => Object.hasOwn(value,k) && Reflect.get(value,k) === v)
}
const point = shape({ x: number, y: number, scale: positive })
const textLayout = shape({ x: number, y: number, width: positive, scale: positive, fontSizePt: positive,
  align: oneOf(['left','right','center']), mode: oneOf(['straight','curved']), arcDegrees: number,
  arcSide: oneOf(['top','bottom']), avoidVisualElements: value => typeof value === 'boolean' })
const textSlot: Check = value => {
  const slot = value as DiscUserPresetLayout['text'][number] | null
  return !!slot && DISC_TEXT_KEYS.includes(slot.role) && shape({
    role: oneOf(DISC_TEXT_KEYS), layout: textLayout, style: style => canonicalFields(style, normalizeDiscTextStyle(slot.role, slot.style)),
  })(value)
}
const layoutFields = shape({
  geometry: shape({ outerDiameterMm: positive, printableDiameterMm: positive, safeDiameterMm: positive, innerHoleDiameterMm: number,
    physicalCenterHoleDiameterMm: number, bleedDiameterMm: positive }),
  background: nullable(point), titleArtwork: nullable(point), rating: nullable(point), usk: nullable(point),
  developerLogo: nullable(point), publisherLogo: nullable(point),
  media: nullable(shape({ layout: point, theme: oneOf(['light','dark']) })),
  additionalDeveloperLogos: list(point), additionalPublisherLogos: list(point),
  platformMarks: list(shape({ role: oneOf(PLATFORM_MARK_OPTIONS.map(o=>o.value)), layout: point, theme: oneOf(PLATFORM_MARK_THEME_OPTIONS.map(o=>o.value)) })),
  technicalMarks: list(shape({ role: oneOf(TECHNICAL_MARK_OPTIONS.map(o=>o.value)), primary: nullable(point), additional: list(point) })),
  additionalArtwork: list(shape({ layout: point, frame: value => canonicalFields(value, normalizeAdditionalArtworkFrame(value)) })),
  text: list(textSlot), discNumber: nullable(shape({ mode: oneOf(['text','badge']), badgeSet: oneOf(['starterRing']) })),
  steamBanner: nullable(shape({ placement: oneOf(['top','bottom']), colors: shape({ gradientStart: color, gradientEnd: color, accent: color }),
    lockup: shape({ scale: positive, offsetX: number, offsetY: number }) })),
})
export function isNamedDiscPreset(value: unknown): value is NamedDiscPreset {
  const p = value as NamedDiscPreset | null
  if (!p || p.version !== 1 || !isUserDiscPresetId(p.id) || typeof p.name !== 'string' ||
    !p.name.trim() || p.name.length > 100 || !layoutFields(p.layout)) return false
  const unique = (rows: { role: string }[]) => new Set(rows.map(row=>row.role)).size === rows.length
  return unique(p.layout.text) && unique(p.layout.platformMarks) && unique(p.layout.technicalMarks)
}

async function openCatalog(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sbls-user-layout-presets', 1)
    request.onupgradeneeded = () => {
      const catalog = request.result.createObjectStore(storeName, { keyPath: 'id' })
      catalog.createIndex('nameKey', 'nameKey', { unique: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function listNamedDiscPresets(): Promise<NamedDiscPreset[]> {
  const db = await openCatalog()
  try {
    return await new Promise<NamedDiscPreset[]>((resolve,reject) => {
      const request = db.transaction(storeName).objectStore(storeName).getAll()
      request.onsuccess = () => resolve(request.result.filter(isNamedDiscPreset).sort((a,b) => a.name.localeCompare(b.name)))
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}

export async function saveNamedDiscPreset(name: string, layout: DiscUserPresetLayout): Promise<NamedDiscPreset> {
  const preset: NamedDiscPreset = { version: 1, id: 'user:disc-preset:' + crypto.randomUUID(), name: name.trim(), layout }
  if (!countDiscPresetSlots(layout)) throw new Error('Include at least one item in the Disc layout first.')
  if (!isNamedDiscPreset(preset)) throw new Error('Choose a name of 1–100 characters and a valid Disc layout.')
  const db = await openCatalog()
  try {
    await new Promise<void>((resolve,reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).add({ ...preset, nameKey: preset.name.toLowerCase() })
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(new Error(transaction.error?.name === 'ConstraintError'
        ? 'A preset already uses that name. Choose a different name.' : 'The preset could not be saved on this device.'))
    })
    return preset
  } finally { db.close() }
}
