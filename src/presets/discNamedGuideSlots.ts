import type { DiscLayoutOwners, DiscUserPresetLayout } from './discUserPresetLayout.ts'
import { getPlatformMarkLabel } from '../project/projectPlatformMarks.ts'
import { getTechnicalMarkLabel } from '../project/projectTechnicalMarks.ts'
import { getDiscTextLabel } from '../discText/index.ts'

export type NamedGuideId = `named:${string}`
export type AdditionalArtworkSourceTarget = string | { slotId: NamedGuideId; label: string }

export function isNamedArtworkGuideId(id: string): id is NamedGuideId {
  return id.startsWith('named:additionalArtwork:additionalArtwork:')
}

type Point = { x: number; y: number; scale: number }
type SlotKind = 'background' | 'titleArtwork' | 'developerLogo' | 'publisherLogo' | 'rating' | 'usk' |
  'additionalArtwork' | 'additionalDeveloperLogos' | 'additionalPublisherLogos' | 'media' |
  'platform' | 'technical' | 'technicalExtra' | 'text' | 'steamBanner'
export type NamedGuideSlot = {
  id: NamedGuideId
  kind: SlotKind
  role: string
  ordinal: number
  label: string
  center: Point
  width?: number
  // Apply this single captured placement through the same planner used for the whole preset.
  layout: DiscUserPresetLayout
  targets(owners: DiscLayoutOwners): string[]
}

const present = (value: unknown) => value ? ['primary'] : []
const populated = (items: { id: string; imageDataUrl: string | null }[]) => items.filter(item => item.imageDataUrl).map(item => item.id)

export function namedGuideSlots(layout: DiscUserPresetLayout): NamedGuideSlot[] {
  const empty: DiscUserPresetLayout = { geometry: layout.geometry, background: null, titleArtwork: null,
    rating: null, usk: null, media: null, developerLogo: null, publisherLogo: null, additionalDeveloperLogos: [],
    additionalPublisherLogos: [], additionalArtwork: [], platformMarks: [], technicalMarks: [], text: [],
    discNumber: null, steamBanner: null }
  const slots: NamedGuideSlot[] = []
  function add(kind: SlotKind, label: string, center: Point, patch: Partial<DiscUserPresetLayout>,
    targets: NamedGuideSlot['targets'], role: string = kind, ordinal = 0, width?: number) {
    slots.push({ id: `named:${kind}:${role}:${ordinal}`, kind, role, ordinal, label, center, width,
      layout: { ...empty, ...patch }, targets })
  }
  const { titleArtwork, background, rating, usk, media, developerLogo, publisherLogo, steamBanner } = layout
  if (titleArtwork) add('titleArtwork', 'Game Title Artwork', titleArtwork, { titleArtwork }, o => present(o.projectTitleArtwork.imageDataUrl))
  if (background) add('background', 'Background Image', { x: 50, y: 30, scale: 1 }, { background }, o => present(o.backgroundImageUrl))
  if (rating) add('rating', 'Rating Badge', rating, { rating }, o => present(o.projectMetadata.ratingSystem !== 'none'))
  if (usk) add('usk', 'Supplemental USK Badge', usk, { usk }, o => present(o.projectMetadata.ratingSystem === 'PEGI' && o.projectRatingBadge.uskBadge.ratingValue))
  if (media) add('media', 'Media Format Mark', media.layout, { media }, o => present(o.projectMediaMark.layout.enabled))
  if (developerLogo) add('developerLogo', 'Developer Logo', developerLogo, { developerLogo }, o => present(o.projectLogoAssets.developerLogoDataUrl))
  if (publisherLogo) add('publisherLogo', 'Publisher Logo', publisherLogo, { publisherLogo }, o => present(o.projectLogoAssets.publisherLogoDataUrl))
  for (const kind of ['additionalDeveloperLogos', 'additionalPublisherLogos'] as const) {
    const label = kind === 'additionalDeveloperLogos' ? 'Additional Developer Logo' : 'Additional Publisher Logo'
    layout[kind].forEach((slot, i) => add(kind, label + ' ' + (i + 1), slot, { [kind]: [slot] },
      o => populated(o.projectLogoAssets[kind]), kind, i))
  }
  layout.additionalArtwork.forEach((slot, i) => add('additionalArtwork', 'Additional Artwork ' + (i + 1), slot.layout,
    { additionalArtwork: [slot] }, o => populated(o.projectAdditionalArtwork.elements), 'additionalArtwork', i))
  for (const mark of layout.platformMarks) add('platform', getPlatformMarkLabel(mark.role), mark.layout, { platformMarks: [mark] },
    o => present(o.projectPlatformMarks.values.includes(mark.role)), mark.role)
  for (const mark of layout.technicalMarks) {
    const enabled = (o: DiscLayoutOwners) => o.projectTechnicalMarks.values.includes(mark.role)
    const label = getTechnicalMarkLabel(mark.role)
    if (mark.primary) add('technical', label, mark.primary, { technicalMarks: [{ ...mark, additional: [] }] }, o => present(enabled(o)), mark.role)
    mark.additional.forEach((slot, i) => add('technicalExtra', label + ' ' + (i + 2), slot,
      { technicalMarks: [{ ...mark, primary: null, additional: [slot] }] },
      o => enabled(o) ? (o.projectTechnicalMarks.additionalAssets?.[mark.role] ?? []).flatMap(item => item.id ? [item.id] : []) : [], mark.role, i))
  }
  for (const item of layout.text) add('text', getDiscTextLabel(item.role),
    { ...item.layout, x: 50 + item.layout.x }, { text: [item], discNumber: item.role === 'discNumber' ? layout.discNumber : null },
    o => present(o.hasPrintedText(item.role)), item.role, 0, item.layout.width)
  if (steamBanner) add('steamBanner', 'Steam Banner', { x: 50, y: steamBanner.placement === 'top' ? 12 : 88, scale: 1 },
    { steamBanner }, o => present(o.steamLogoPlacement !== 'none'))
  return slots
}
