import { getCaseInsertPrimaryLogoKey, getCaseInsertAdditionalLogoKey } from '../caseInsert/brandingLogoSlots.ts'
import { PLATFORM_MARK_OPTIONS } from '../project/projectPlatformMarks.ts'
import { TECHNICAL_MARK_OPTIONS } from '../project/projectTechnicalMarks.ts'
import { getCaseInsertMarkLayerKind } from '../caseInsert/brandingSlotSources.ts'
import { normalizeProjectCaseInsertReservedArtworkViewport, type CaseInsertReservedArtworkViewportOwner as Face } from '../caseInsert/artworkViewportState.ts'
import { getCanonicalCaseInsertTextBlockId, getCaseInsertTextBlockDiscKey } from '../caseInsert/textContent.ts'
import { normalizeCaseInsertTextStyle, getCaseInsertTextBlockStyleRole, getCaseInsertTextListStyleRole } from '../caseInsert/textStyles.ts'
import { normalizeAdditionalArtworkFrame } from '../project/additionalArtworkFrame.ts'
import { captureNormalizedProjectSnapshot, normalizedProjectValueMatches, type NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'
import type { ProjectCaseInsertImageSlot as ImageSlot, ProjectCaseInsertLayout as Layout, ProjectCaseInsertTextBlock as Block,
  ProjectCaseInsertTextList as List, ProjectCaseInsertSurfaceState, ProjectJewelCaseSpineSideState, ProjectJewelCaseState, SavedCaseInsertProject } from '../project/projectTypes.ts'

type Surface = ProjectCaseInsertSurfaceState | ProjectJewelCaseSpineSideState
type Target = { face: Face; role: string }
function placement({ x, y, scale, rotation, width, fontSizePt }: Layout): Layout {
  return { x, y, scale, rotation, ...(width === undefined ? {} : { width }), ...(fontSizePt === undefined ? {} : { fontSizePt }) }
}
function imageStyle(item: ImageSlot, face: Face) {
  return { layout: placement(item.layout), fit: item.fit, frame: normalizeAdditionalArtworkFrame(item.frame),
    reservedArtworkViewport: normalizeProjectCaseInsertReservedArtworkViewport(item.reservedArtworkViewport, face) }
}
function textStyle(item: Block | List) {
  const styleRole = 'items' in item ? getCaseInsertTextListStyleRole(item) : getCaseInsertTextBlockStyleRole(item)
  return { layout: placement(item.layout), style: normalizeCaseInsertTextStyle(styleRole, item.style),
    avoidVisualElements: item.avoidVisualElements, ...('align' in item ? { align: item.align } : {}) }
}
function bannerStyle(banner: Surface['steamBanner']) {
  const { gradientStart, gradientEnd, accent } = banner.colors
  return { lockupLayout: placement(banner.lockupLayout), colors: { gradientStart, gradientEnd, accent } }
}
export type CaseLayoutSlot = Target & (
  | { kind: 'image'; fields: ReturnType<typeof imageStyle> }
  | { kind: 'text'; fields: ReturnType<typeof textStyle> }
  | { kind: 'banner'; fields: ReturnType<typeof bannerStyle> }
)
export type NamedCaseLayout = { version: 1; id: string; name: string; template: 'jewelCase'; slots: CaseLayoutSlot[] }

function logoRole(slot: ImageSlot) {
  const primary = getCaseInsertPrimaryLogoKey(slot)
  if (primary) return 'logo-' + primary
  return 'additional-logo-' + (getCaseInsertAdditionalLogoKey(slot) ?? 'unassigned')
}
export const caseMarkRoles = [
  'mark-media', 'mark-rating', 'mark-rating-supplemental', 'mark-platform', 'mark-technical',
  ...PLATFORM_MARK_OPTIONS.map(({ value }) => 'mark-platform-' + value),
  ...TECHNICAL_MARK_OPTIONS.flatMap(({ value }) => ['mark-technical-' + value, 'additional-mark-technical-' + value]),
]
function markRole(slot: ImageSlot) {
  const source = slot.imageSource?.sourceId
  const kind = getCaseInsertMarkLayerKind(source)
  const [, value, id] = source?.split(':') ?? []
  if (kind === 'rating' && source?.endsWith(':supplemental')) return 'mark-rating-supplemental'
  if (kind === 'platform' && PLATFORM_MARK_OPTIONS.some(option => option.value === value)) return 'mark-platform-' + value
  if (kind === 'technical' && TECHNICAL_MARK_OPTIONS.some(option => option.value === value)) {
    return (id && id !== 'primary' ? 'additional-mark-technical-' : 'mark-technical-') + value
  }
  return 'mark-' + kind
}
function blockRole(slot: Block) {
  const disc = getCaseInsertTextBlockDiscKey(slot)
  if (disc) return disc
  const id = getCanonicalCaseInsertTextBlockId(slot.id)
  if (id === 'tray-description' || id === 'tray-minimum-requirements' || id === 'tray-recommended-requirements') return id
  return 'additional-text'
}

type Visitors = {
  image(role: string, item: ImageSlot, included: boolean, available: boolean): ImageSlot
  text<T extends Block | List>(role: string, item: T): T
  banner(item: Surface['steamBanner']): Surface['steamBanner']
}
// Capture and Apply enumerate the same feature owners in their persisted order.
function visitSurface<T extends Surface>(surface: T, face: Face, v: Visitors): T {
  function image(role: string, item: ImageSlot, group = true, fallback = false) {
    const available = Boolean(item.imageDataUrl) || fallback
    return v.image(role, item, group && item.enabled && available, available)
  }
  const shared = {
    background: image('background', surface.background),
    titleArtwork: image('title-artwork', surface.titleArtwork),
    artworkSlots: surface.artworkSlots.map(item => image(face === 'tray' ? 'screenshot' : 'additional-artwork', item, surface.additionalArtworkEnabled)),
    logoSlots: surface.logoSlots.map(item => image(logoRole(item), item, true,
      Boolean(getCaseInsertPrimaryLogoKey(item) || getCaseInsertAdditionalLogoKey(item)))),
    markSlots: surface.markSlots.map(item => image(markRole(item), item)),
    steamBanner: v.banner(surface.steamBanner),
    textBlocks: surface.textBlocks.map(item => v.text(blockRole(item), item)),
  }
  return { ...surface, ...shared, ...('title' in surface
    ? { title: v.text('spine-title', surface.title) }
    : { textLists: surface.textLists.map(item => v.text(item.id === 'tray-feature-bullets' ? 'features' : 'additional-list', item)) }) }
}
function visitCase(state: ProjectJewelCaseState, visitors: (face: Face) => Visitors): ProjectJewelCaseState {
  return { ...state, templates: {
    cover: visitSurface(state.templates.cover, 'cover', visitors('cover')),
    tray: visitSurface(state.templates.tray, 'tray', visitors('tray')),
  }, spine: { ...state.spine,
    left: visitSurface(state.spine.left, 'leftSpine', visitors('leftSpine')),
    right: visitSurface(state.spine.right, 'rightSpine', visitors('rightSpine')),
  } }
}
export function captureCaseLayout(state: ProjectJewelCaseState): CaseLayoutSlot[] {
  const slots: CaseLayoutSlot[] = []
  visitCase(state, face => ({
    image(role, item, included) {
      if (included) slots.push({ kind: 'image', face, role, fields: imageStyle(item, face) })
      return item
    },
    text(role, item) {
      if (item.enabled) slots.push({ kind: 'text', face, role, fields: textStyle(item) })
      return item
    },
    banner(item) {
      if (item.enabled) slots.push({ kind: 'banner', face, role: 'steam', fields: bannerStyle(item) })
      return item
    },
  }))
  return slots
}
export function planNamedCaseLayout(project: NormalizedCaseInsertProject, preset: NamedCaseLayout) {
  if (project.caseInsert.templateType !== preset.template) return { ok: false as const, message: 'This layout needs a matching Case format.' }
  const groups = new Map<string, CaseLayoutSlot[]>()
  const key = (face: Face, kind: CaseLayoutSlot['kind'], role: string) => [face, kind, role].join('/')
  for (const slot of preset.slots) {
    const id = key(slot.face, slot.kind, slot.role)
    const group = groups.get(id)
    if (group) group.push(slot)
    else groups.set(id, [slot])
  }
  let matched = 0
  function take(face: Face, kind: CaseLayoutSlot['kind'], role: string) {
    const slot = groups.get(key(face, kind, role))?.shift()
    if (slot) matched++
    return slot
  }
  const next = visitCase(project.caseInsert as ProjectJewelCaseState, face => ({
    image(role, item, _included, available) {
      const slot = available && take(face, 'image', role)
      if (!slot || slot.kind !== 'image') return item
      const { reservedArtworkViewport, ...fields } = slot.fields
      return reservedArtworkViewport || item.reservedArtworkViewport
        ? { ...item, ...fields, reservedArtworkViewport }
        : { ...item, ...fields }
    },
    text(role, item) {
      const slot = take(face, 'text', role)
      return slot?.kind === 'text' ? { ...item, ...slot.fields } : item
    },
    banner(item) {
      const slot = item.enabled && take(face, 'banner', 'steam')
      return slot && slot.kind === 'banner' ? { ...item, ...slot.fields } : item
    },
  }))
  const skipped = preset.slots.length - matched
  if (!matched) return { ok: false as const, message: 'No matching Case slots. Skipped ' + skipped + '.' }
  const changed = !normalizedProjectValueMatches(next, project.caseInsert)
  return { ok: true as const, skipped, project: changed ? captureNormalizedProjectSnapshot(
    { ...project, caseInsert: next } as SavedCaseInsertProject, project) as NormalizedCaseInsertProject : project }
}
