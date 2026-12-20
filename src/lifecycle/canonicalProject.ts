import { DEFAULT_ARCHIVE_CODE, readArchiveCode } from '../caseInsert/archiveCode.ts'
import { captureBackgroundOffset } from '../project/backgroundOffset.ts'
import { isCompleteLogoAssets } from '../project/projectLogoAssets.ts'
import type { DeepReadonly } from '../types/deepReadonly.ts'
import { isCompletePlatformMarks } from '../project/projectPlatformMarks.ts'
import { isCompleteMediaMark } from '../project/projectMediaMark.ts'
import { isCompleteTechnicalMarks } from '../project/projectTechnicalMarks.ts'
import { CUSTOM_TITLE_ARTWORK_SOURCE_LABEL } from '../project/projectTitleArtwork.ts'
import { normalizeDiscTextStyle, type DiscTextStyle } from '../discText/styles.ts'
import { DEFAULT_DISC_TEXT_SETTINGS } from '../discText/constants.ts'
import type { DiscTextKey, DiscTextLayout } from '../discText/types.ts'
import { getDiscTextKeysForProjectMetadataField } from '../project/metadataDiscText.ts'
import { createSavedDiscGuidedLayout, restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import { DISC_GUIDED_COMPLETION_SLOT_IDS, isDiscGuidedPrimaryLogoOwnerSatisfied, isDiscGuidedPlatformMarksOwnerSatisfied, isDiscGuidedMediaMarkOwnerSatisfied } from '../guidedPresets/discGuidedCompletion.ts'
import { completeDiscGuidedSlot } from '../guidedPresets/discGuidedWorkflow.ts'
import { readDiscPointLayout, readDiscTextLayoutPatch } from './discLayoutFootprint.ts'
import { getCaseInsertTextBlockStyleRole, getCaseInsertTextListStyleRole, normalizeCaseInsertTextStyle, type CaseInsertTextStyleRole } from '../caseInsert/textStyles.ts'
import { DEFAULT_CASE_INSERT_PROJECT_TITLE } from '../caseInsert/defaults.ts'
import { readClosedDataFootprint } from './closedDocumentFootprint.ts'
import { normalizeImageSize, normalizeString } from '../project/savedProjectNormalization.ts'
import { createDefaultProjectMetadata, normalizeProjectMetadata } from '../project/projectMetadata.ts'
import {
  discBackgroundAssetsExactlyEqual, isDiscBackgroundAsset, legacyDiscBackgroundAsset,
  readDiscBackgroundAsset, reuseDiscBackgroundAsset, type DiscBackgroundAsset,
} from '../image/discBackgroundAsset.ts'
import { getJewelCaseSpineEditSides } from '../caseInsert/jewelCaseTransitions.ts'
import type { JewelCaseSpineSide } from '../caseInsert/types.ts'
import { caseTextListContent, caseTextBlockContent, spineTextRecord, type SpineTitlePlacement, type SpineTextTarget, type CaseTextBlockContent, type CaseTextListContent } from '../caseInsert/templateTextContent.ts'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces.ts'
import { editDiscBanner, type DiscBannerEdit } from '../branding/discBannerEdit.ts'
import { editDiscNumberArtwork, type DiscNumberArtworkEdit } from '../discText/discNumberArtworkSettings.ts'
import type { JewelCaseGuideId } from '../templates/caseInsertTemplates.ts'
import { JEWEL_CASE_GUIDE_IDS } from '../caseInsert/defaults.ts'
import type { EditorProjectType } from '../editor/editorTypes.ts'
import { DEFAULT_EXPORT_GUIDES, readDiscExportGuides, setExportGuideSelection, type ExportGuideKey } from '../export/exportGuides.ts'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { isProjectArtworkSourcePath, ProjectArtworkCapture } from './projectArtworkProjection.ts'
import { validateNormalizedDiscProjectRemainder, validateNormalizedProjectSchema } from '../project/projectSchema.ts'
import { resolveSavedProjectType } from '../project/projectRouting.ts'
import type {
  BackgroundImageSize, ProjectAdditionalArtwork, ProjectMetadata, ProjectLogoAssets, ProjectMediaMark, ProjectPlatformMarks, ProjectTechnicalMarks, TitleArtworkLayout, RatingBadgeLayout, RatingBadgeSource,
  SavedCaseInsertProject,
  SavedDiscProject,
  SavedProject,
} from '../project/projectTypes.ts'

type JsonPrimitive = boolean | number | string | null
type JsonValue = JsonPrimitive | readonly JsonValue[] | JsonObject
interface JsonObject {
  readonly [key: string]: JsonValue
}

export type { DeepReadonly } from '../types/deepReadonly.ts'

export type NormalizedCaseInsertProject = DeepReadonly<
  Omit<SavedCaseInsertProject, 'caseInsertLayoutPreset'>
>

export type NormalizedPersistableProject =
  | DeepReadonly<SavedDiscProject>
  | NormalizedCaseInsertProject

declare const canonicalProjectComparisonBrand: unique symbol

/** Compact comparison hint; a match requires exact snapshot equality. */
export type CanonicalProjectComparisonValue = string & {
  readonly [canonicalProjectComparisonBrand]: true
}

const OMIT_VALUE = Symbol('omit-json-value')
const PROJECT_JSON_MAX_DEPTH = 256
const capturedProjectSnapshots = new WeakSet<object>()
const canonicalComparisonValues = new WeakMap<
  object,
  CanonicalProjectComparisonValue
>()

export type CapturedSavedDiscProject = DeepReadonly<SavedDiscProject>
export type CapturedSavedDiscBackground = CapturedSavedDiscProject['background']
export type CommittedDiscBackground =
  Omit<CapturedSavedDiscBackground, 'imageDataUrl'> & Readonly<{ asset: DiscBackgroundAsset }>
export type CommittedDiscProject =
  Omit<CapturedSavedDiscProject, 'background'> & Readonly<{ background: CommittedDiscBackground }>
export type CapturedLifecycleProject = CommittedDiscProject | NormalizedCaseInsertProject

// An identity for the already validated unmigrated fields, shared by successive
// background-only revisions. Weak keys give it the lifetime of pinned snapshots.
type DiscRemainderIdentity = object
const discRemainders = new WeakMap<object, DiscRemainderIdentity>()

const FORBIDDEN_ROOT_PROJECT_KEYS = new Set([
  'caseInsertPresetApplication',
  'applicationRevision',
  'applicationStateIdentity',
  'snapshotIdentity',
  'attachmentIdentity',
  'applicationAdoptionReceipt',
  'applicationAdoptionStatus',
  'adoptionIdentity',
])

function toJsonValue(
  value: unknown,
  path: string,
  arrayItem = false,
  ancestors = new WeakSet<object>(),
  depth = 0,
  artwork?: ProjectArtworkCapture,
  previous?: unknown,
): JsonValue | typeof OMIT_VALUE {
  if (depth > PROJECT_JSON_MAX_DEPTH) {
    throw new TypeError(`${path} exceeds the maximum project nesting depth.`)
  }
  if (value === undefined) {
    return arrayItem ? null : OMIT_VALUE
  }

  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return value
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`${path} must be a finite JSON number.`)
    }
    return value
  }

  if (typeof value !== 'object') {
    throw new TypeError(`${path} must contain only JSON-compatible values.`)
  }
  if (ancestors.has(value)) {
    throw new TypeError(`${path} must not contain cycles.`)
  }
  ancestors.add(value)

  let prototype: object | null
  let descriptors: PropertyDescriptorMap
  let keys: (string | symbol)[]
  let isArray: boolean
  try {
    prototype = Object.getPrototypeOf(value) as object | null
    descriptors = Object.getOwnPropertyDescriptors(value)
    keys = Reflect.ownKeys(descriptors)
    isArray = Array.isArray(value)
  } catch {
    throw new TypeError(`${path} could not be safely inspected.`)
  }

  if (isArray) {
    if (prototype !== Array.prototype ||
        keys.some((key) => typeof key !== 'string' ||
          (key !== 'length' && !/^(0|[1-9][0-9]*)$/.test(key)))) {
      throw new TypeError(`${path} must be a plain dense JSON array.`)
    }
    const lengthDescriptor = descriptors.length
    if (!lengthDescriptor || !('value' in lengthDescriptor) ||
        !Number.isSafeInteger(lengthDescriptor.value) ||
        lengthDescriptor.value < 0 || keys.length !== lengthDescriptor.value + 1) {
      throw new TypeError(`${path} must be a plain dense JSON array.`)
    }
    const normalizedArray: JsonValue[] = []
    for (let index = 0; index < lengthDescriptor.value; index += 1) {
      const descriptor = descriptors[String(index)]
      if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
        throw new TypeError(`${path} must not contain sparse or accessor items.`)
      }
      const normalized = toJsonValue(
        descriptor.value,
        `${path}[${index}]`,
        true,
        ancestors,
        depth + 1,
        artwork,
        Array.isArray(previous) ? previous[index] : undefined,
      )
      normalizedArray.push(normalized === OMIT_VALUE ? null : normalized)
    }
    ancestors.delete(value)
    return normalizedArray
  }

  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`${path} must contain only plain JSON records.`)
  }
  if (keys.some((key) => typeof key !== 'string')) {
    throw new TypeError(`${path} must not contain symbol keys.`)
  }

  const normalizedRecord: Record<string, JsonValue> = {}
  for (const key of (keys as string[]).sort()) {
    if (path === 'project' && FORBIDDEN_ROOT_PROJECT_KEYS.has(key)) {
      throw new TypeError(`${path}.${key} is not persisted project content.`)
    }
    const descriptor = descriptors[key]
    const reference = ProjectArtworkReference.forProperty(value, key)
    if (!descriptor || (!('value' in descriptor) && !reference) || !descriptor.enumerable) {
      throw new TypeError(`${path}.${key} must be an enumerable data property.`)
    }
    const safeKey = artwork ? key.replace(/[.[\]\\]/g, '\\$&') : key
    const childPath = `${path}.${safeKey}`
    const previousReference = previous && typeof previous === 'object'
      ? ProjectArtworkReference.forProperty(previous, key) : undefined
    if (artwork && isProjectArtworkSourcePath(childPath) &&
        (reference || typeof descriptor.value === 'string')) {
      ProjectArtworkReference.defineProperty(normalizedRecord, key, reference
        ? artwork.retain(reference)
        : artwork.capture(descriptor.value, previousReference))
      continue
    }
    const normalized = toJsonValue(
      reference ? ProjectArtworkReference.read(reference) : descriptor.value,
      childPath,
      false,
      ancestors,
      depth + 1,
      artwork,
      previousReference || !previous || typeof previous !== 'object'
        ? undefined : Reflect.get(previous, key),
    )
    if (normalized !== OMIT_VALUE) {
      Object.defineProperty(normalizedRecord, key, {
        value: normalized,
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
  }

  ancestors.delete(value)
  return normalizedRecord
}

function deepFreezeJson(value: JsonValue): JsonValue {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
    return value
  }

  if (Array.isArray(value)) {
    for (const item of value) deepFreezeJson(item)
  } else {
    for (const key of Object.keys(value)) {
      if (!ProjectArtworkReference.forProperty(value, key)) deepFreezeJson((value as JsonObject)[key]!)
    }
  }

  return Object.freeze(value)
}

function cloneProjectJson(project: SavedProject, previous?: CapturedLifecycleProject): JsonObject {
  const value = toJsonValue(project, 'project', false, new WeakSet(), 0, new ProjectArtworkCapture(), previous)

  if (value === OMIT_VALUE || Array.isArray(value) || value === null) {
    throw new TypeError('project must be a JSON object.')
  }

  return value as JsonObject
}

/** An explicit compatibility projection for persistence and legacy mirrors.
 * Metadata is kept immutable by its existing snapshot owner; this only
 * replaces the source accessor with an own saved-schema value. */
function materializeArtworkFields(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    const next = value.map(materializeArtworkFields)
    return next.every((field, index) => field === value[index]) ? value : Object.freeze(next)
  }
  if (!isJsonObject(value)) return value
  let changed = false
  const entries = Object.keys(value).map(key => {
    const reference = ProjectArtworkReference.forProperty(value, key)
    if (reference) {
      changed = true
      return [key, ProjectArtworkReference.read(reference)] as const
    }
    const current = value[key]!
    const field = materializeArtworkFields(current)
    changed ||= field !== current
    return [key, field] as const
  })
  return changed ? Object.freeze(Object.fromEntries(entries)) : value
}

function removeCaseInsertPresetPersistence(project: JsonObject): JsonObject {
  if (project.projectType !== 'caseInsert') return project
  const content = cloneRecord(project)
  delete content.caseInsertLayoutPreset
  return content
}

function cloneRecord(record: JsonObject): Record<string, JsonValue> {
  return Object.fromEntries(Object.entries(record))
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sameJsonValue(first: JsonValue, second: JsonValue): boolean {
  if (first === second) return true
  if (Array.isArray(first) || Array.isArray(second)) {
    return Array.isArray(first) && Array.isArray(second) &&
      first.length === second.length &&
      first.every((value, index) => sameJsonValue(value, second[index]!))
  }
  if (!isJsonObject(first) || !isJsonObject(second)) return false
  const firstKeys = Object.keys(first).sort()
  const secondKeys = Object.keys(second).sort()
  return firstKeys.length === secondKeys.length &&
    firstKeys.every((key, index) => {
      if (key !== secondKeys[index]) return false
      const a = ProjectArtworkReference.forProperty(first, key)
      const b = ProjectArtworkReference.forProperty(second, key)
      return a && b ? ProjectArtworkReference.same(a, b) :
        sameJsonValue(first[key]!, second[key]!)
    })
}

/** Cold, scoped comparison for accepted compound mirror values. The candidate
 * may still contain omitted optional properties in its presentation shape. */
export function normalizedProjectValueMatches(candidate: unknown, captured: unknown): boolean {
  const a = toJsonValue(candidate, 'candidate')
  const b = toJsonValue(captured, 'captured')
  if (a === OMIT_VALUE || b === OMIT_VALUE) return a === b
  return sameJsonValue(a, b)
}

function createComparisonProjection(
  project: NormalizedPersistableProject | CapturedLifecycleProject,
  kind: EditorProjectType,
): JsonObject {
  const projection = cloneRecord(project as unknown as JsonObject)

  delete projection.savedAt

  if (isCommittedDiscProject(project)) {
    const { asset, ...background } = project.background
    // This internal comparison hint only rejects unequal lengths. It is
    // representation-neutral so equivalent reference and compatibility
    // sources match, and exact snapshot equality always checks the source.
    const assetEncodedLength = readDiscBackgroundAsset(asset)?.length ?? null
    projection.background = sortedFrozen({ ...background, assetEncodedLength }) as unknown as JsonValue
  }

  if (kind === 'caseInsert') {
    const editor = projection.editor

    if (editor && isJsonObject(editor)) {
      const projectedEditor = cloneRecord(editor)
      delete projectedEditor.activeCaseInsertTemplatePane
      projection.editor = projectedEditor
    }
  }

  return projection
}

function projectArtworkComparisonJson(value: JsonValue): unknown {
  if (Array.isArray(value)) return value.map(projectArtworkComparisonJson)
  if (!isJsonObject(value)) return value
  return Object.fromEntries(Object.keys(value).map(key => {
    const reference = ProjectArtworkReference.forProperty(value, key)
    return [key, reference ? { assetEncodedLength: reference.encodedLength } :
      projectArtworkComparisonJson(value[key]!)]
  }))
}

/**
 * Captures an immutable, validated project snapshot. Callers remain responsible
 * for producing the complete snapshot through the existing Disc or Case owner.
 */
export function captureNormalizedProjectSnapshot(
  project: SavedProject,
  previous?: CapturedLifecycleProject,
): NormalizedPersistableProject {
  if (typeof project === 'object' && project !== null &&
      capturedProjectSnapshots.has(project)) {
    return project as unknown as NormalizedPersistableProject
  }
  const clone = removeCaseInsertPresetPersistence(cloneProjectJson(project, previous))
  validateNormalizedProjectSchema(clone)
  const captured = deepFreezeJson(
    clone,
  ) as unknown as NormalizedPersistableProject
  capturedProjectSnapshots.add(captured as object)
  return captured
}

export function isCapturedCaseProject(value: unknown): value is NormalizedCaseInsertProject {
  return typeof value === 'object' && value !== null && capturedProjectSnapshots.has(value) &&
    getNormalizedProjectKind(value as NormalizedPersistableProject) === 'caseInsert'
}

export function caseDocumentOwnersMatch(previous: NormalizedCaseInsertProject, next: NormalizedCaseInsertProject, acceptsGameChange = false) {
  const same = (a: unknown, b: unknown) => sameJsonValue(a as JsonValue, b as JsonValue)
  if (!same(previous.game.selectedSteamGame, next.game.selectedSteamGame)) return false
  if (!acceptsGameChange && (previous.title !== next.title || previous.game.manualTitle !== next.game.manualTitle ||
      !same(previous.metadata, next.metadata))) return false
  const before = previous.caseInsert
  const after = next.caseInsert
  const matches = (expected: typeof before) => sameJsonValue(expected as unknown as JsonValue, after as unknown as JsonValue)
  if (previous.title === next.title || next.title !== next.game.manualTitle || next.title !== next.metadata?.title) {
    return matches(before)
  }

  // Legacy metadata renames may materialize the new title in the cover and
  // spine title records. This compatibility path requires the source revision.
  function renamedTitle<T extends { readonly source: string; readonly value: string }>(old: T, proposed?: T): T {
    return old.source === 'metadata' && old.value === previous.title && proposed?.value === next.title
      ? { ...old, value: next.title } : old
  }
  const { cover } = before.templates
  const { left, right } = before.spine
  return matches({
    ...before,
    templates: { ...before.templates, cover: {
      ...cover,
      textBlocks: cover.textBlocks.map((block, index) => block.id === 'cover-title-text'
        ? renamedTitle(block, after.templates.cover.textBlocks[index]) : block),
    } },
    spine: {
      ...before.spine,
      left: { ...left, title: renamedTitle(left.title, after.spine.left.title) },
      right: { ...right, title: renamedTitle(right.title, after.spine.right.title) },
    },
  })
}

function validTextSource(next: DeepReadonly<CaseTextListContent | CaseTextBlockContent>) {
  return typeof next.enabled === 'boolean' && typeof next.avoidVisualElements === 'boolean' && ['manual', 'metadata', 'steam', 'steam-selected'].includes(next.source) &&
    (next.contentMode === undefined || ['plain', 'html', 'markdown'].includes(next.contentMode)) &&
    (next.htmlSource === undefined || typeof next.htmlSource === 'string') &&
    (next.markdownSource === undefined || typeof next.markdownSource === 'string')
}

function withoutRichSource<T extends { contentMode?: string; htmlSource?: string; markdownSource?: string }>(previous: T) {
  const record = { ...previous }
  delete record.contentMode
  delete record.htmlSource
  delete record.markdownSource
  return record
}

function replaceCapturedCaseTemplateSurface(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId,
  surface: NormalizedCaseInsertProject['caseInsert']['templates']['tray']) {
  const { caseInsert } = project
  const templates = sortedFrozen({ ...caseInsert.templates, [pane]: sortedFrozen(surface) })
  const captured = sortedFrozen({ ...project, caseInsert: sortedFrozen({ ...caseInsert, templates }) })
  capturedProjectSnapshots.add(captured)
  return captured
}

type CapturedCaseSlot = NormalizedCaseInsertProject['caseInsert']['templates']['tray']['background']

function captureCaseSlot(slot: CapturedCaseSlot, path: string, capture: ProjectArtworkCapture, existing?: CapturedCaseSlot) {
  if (existing === slot) return existing
  const value = toJsonValue(slot, path, false, new WeakSet(), 0, capture, existing)
  if (value === OMIT_VALUE || !isJsonObject(value) || typeof value.label !== 'string' || typeof value.enabled !== 'boolean' ||
      !(value.imageDataUrl === null || typeof value.imageDataUrl === 'string') || !isJsonObject(value.layout) || !isJsonObject(value.frame)) {
    throw new TypeError('Invalid Case artwork slot.')
  }
  if (existing && sameJsonValue(value, existing as unknown as JsonValue)) return existing
  return deepFreezeJson(value) as unknown as CapturedCaseSlot
}

export function replaceCapturedCasePrimaryArtwork(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId,
  key: import('../caseInsert/templateSurfaceTransitions.ts').CaseInsertPrimaryImageSlotKey, slot: CapturedCaseSlot) {
  if (!isCapturedCaseProject(project) || (pane !== 'cover' && pane !== 'tray') || (key !== 'background' && key !== 'titleArtwork')) {
    throw new TypeError('Invalid Case primary artwork target.')
  }
  const surface = project.caseInsert.templates[pane]
  const previous = surface[key]
  const next = capturePrimarySlot(previous, slot, `project.caseInsert.templates.${pane}.${key}`, new ProjectArtworkCapture())
  return next === previous ? project : replaceCapturedCaseTemplateSurface(project, pane, { ...surface, [key]: next })
}

function capturePrimarySlot(previous: CapturedCaseSlot, slot: CapturedCaseSlot | undefined, path: string, capture: ProjectArtworkCapture) {
  if (!slot || slot.id !== previous.id) throw new TypeError('Invalid Case primary artwork slot.')
  for (const owner of [previous, previous.defaultSteamLogo]) {
    const ref = owner && ProjectArtworkReference.forProperty(owner, 'imageDataUrl')
    if (ref) capture.retain(ref)
  }
  return captureCaseSlot(slot, path, capture, previous)
}

type CaseArtworkGroup = DeepReadonly<import('../caseInsert/templateArtworkGroup.ts').CaseTemplateArtwork>

/** Capture changed artwork records at their registered package paths. Unchanged slots,
 * including their image handles, remain shared by the current and preceding revisions. */
function captureCaseArtworkGroup(before: CaseArtworkGroup, group: CaseArtworkGroup, path: string, capture: ProjectArtworkCapture) {
  if (typeof group.additionalArtworkEnabled !== 'boolean' || !Array.isArray(group.artworkSlots)) {
    throw new TypeError('Invalid Case artwork group.')
  }
  const slots = captureCaseSlots(before.artworkSlots, group.artworkSlots, `${path}.artworkSlots`, capture)
  if (slots === before.artworkSlots && group.additionalArtworkEnabled === before.additionalArtworkEnabled) return null
  return { additionalArtworkEnabled: group.additionalArtworkEnabled, artworkSlots: slots }
}

function captureCaseSlots(before: readonly CapturedCaseSlot[], proposed: readonly CapturedCaseSlot[], path: string, capture: ProjectArtworkCapture) {
  return captureArtworkSlots(before, proposed, path, capture, captureCaseSlot)
}

function captureArtworkSlots<T extends Readonly<{ id?: string }>>(before: readonly T[], proposed: readonly T[],
  path: string, capture: ProjectArtworkCapture,
  captureSlot: (slot: T, path: string, capture: ProjectArtworkCapture, existing?: T) => T) {
  if (!Array.isArray(proposed)) throw new TypeError('Invalid artwork slots.')
  const previous = new Map(before.map(slot => [slot.id, slot]))
  for (const slot of before) {
    const reference = ProjectArtworkReference.forProperty(slot, 'imageDataUrl')
    if (reference) capture.retain(reference)
  }
  const seen = new Set<string>()
  const slots = proposed.map((slot, index) => {
    if (!slot || typeof slot.id !== 'string' || !slot.id || seen.has(slot.id)) throw new TypeError('Invalid artwork slot ID.')
    seen.add(slot.id)
    const existing = previous.get(slot.id)
    return captureSlot(slot, `${path}[${index}]`, capture, existing)
  })
  return slots.length === before.length && slots.every((slot, index) => slot === before[index]) ? before : Object.freeze(slots)
}

type CaseMarkSurface = CaseInsertTemplatePaneId | JewelCaseSpineSide
export type CaseMarkChanges = Partial<Record<CaseMarkSurface, readonly CapturedCaseSlot[]>>

const metadataKeys = new Set(Object.keys(createDefaultProjectMetadata()))

export function replaceCapturedCaseMetadata(project: NormalizedCaseInsertProject, input: Partial<ProjectMetadata>) {
  const fields = readClosedDataFootprint(input, metadataKeys)
  if (!isCapturedCaseProject(project) || !fields || Object.values(fields).some(value => typeof value !== 'string') ||
      ('ratingSystem' in fields && !['none', 'ESRB', 'PEGI', 'USK', 'custom'].includes(String(fields.ratingSystem)))) {
    throw new TypeError('Invalid Case metadata edit.')
  }
  const before = project.metadata ?? normalizeProjectMetadata(undefined, project.title, project.game.selectedSteamGame?.appId)
  const title = typeof fields.title === 'string' ? normalizeString(fields.title, DEFAULT_CASE_INSERT_PROJECT_TITLE) : project.title
  const game = typeof fields.title === 'string' && title !== project.game.manualTitle
    ? sortedFrozen({ ...project.game, manualTitle: title }) : project.game
  const metadata = Object.entries(fields).some(([key, value]) => before[key as keyof ProjectMetadata] !== value)
    ? sortedFrozen({ ...before, ...fields } as ProjectMetadata) : project.metadata
  if (metadata === project.metadata && title === project.title && game === project.game) return project
  const next = sortedFrozen({ ...project, ...(metadata && { metadata }), title, game })
  capturedProjectSnapshots.add(next)
  return next
}

export type CaseMarkRating = Pick<import('../project/projectTypes.ts').ProjectMetadata, 'ratingSystem' | 'ratingValue'>

export function replaceCapturedCaseMarks(project: NormalizedCaseInsertProject, changes: CaseMarkChanges, rating?: CaseMarkRating) {
  if (!isCapturedCaseProject(project) || !changes || Object.keys(changes).some(key => !['cover', 'tray', 'left', 'right'].includes(key))) {
    throw new TypeError('Invalid Case mark target.')
  }
  const capture = new ProjectArtworkCapture()
  const current = project.caseInsert
  let templates = current.templates
  let spine = current.spine
  for (const key of ['cover', 'tray', 'left', 'right'] as const) {
    if (!Object.hasOwn(changes, key)) continue
    const proposed = changes[key]
    if (!proposed) throw new TypeError('Missing Case mark collection.')
    if (key === 'cover' || key === 'tray') {
      const before = templates[key]
      const markSlots = captureCaseSlots(before.markSlots, proposed, `project.caseInsert.templates.${key}.markSlots`, capture)
      if (markSlots !== before.markSlots) templates = sortedFrozen({ ...templates, [key]: sortedFrozen({ ...before, markSlots }) })
    } else {
      const before = spine[key]
      const markSlots = captureCaseSlots(before.markSlots, proposed, `project.caseInsert.spine.${key}.markSlots`, capture)
      if (markSlots !== before.markSlots) spine = sortedFrozen({ ...spine, [key]: sortedFrozen({ ...before, markSlots }) })
    }
  }
  let metadata = project.metadata
  if (rating) {
    if (!['none', 'ESRB', 'PEGI', 'USK', 'custom'].includes(rating.ratingSystem) || typeof rating.ratingValue !== 'string') {
      throw new TypeError('Invalid Case rating metadata.')
    }
    if (metadata?.ratingSystem !== rating.ratingSystem || metadata?.ratingValue !== rating.ratingValue) {
      const before = metadata ?? normalizeProjectMetadata(undefined, project.title, project.game.selectedSteamGame?.appId)
      metadata = sortedFrozen({ ...before, ratingSystem: rating.ratingSystem, ratingValue: rating.ratingValue })
    }
  }
  if (templates === current.templates && spine === current.spine && metadata === project.metadata) return project
  const caseInsert = templates === current.templates && spine === current.spine ? current : sortedFrozen({ ...current, templates, spine })
  const result = sortedFrozen({ ...project, ...(metadata ? { metadata } : {}), caseInsert })
  capturedProjectSnapshots.add(result)
  return result
}

type CaseBanner = NormalizedCaseInsertProject['caseInsert']['spine']['left']['steamBanner']

export type CaseBannerEdit =
  | { pane: CaseInsertTemplatePaneId; banner: CaseBanner }
  | { side: JewelCaseSpineSide; banners: Partial<Record<JewelCaseSpineSide, CaseBanner>> }

function captureCaseBanner(previous: CaseBanner, proposed: CaseBanner, path: string, capture: ProjectArtworkCapture) {
  if (previous === proposed) return previous
  const value = toJsonValue(proposed, path, false, new WeakSet(), 0, capture, previous)
  if (value === OMIT_VALUE || !isJsonObject(value) || typeof value.enabled !== 'boolean' ||
      typeof value.useTextFallback !== 'boolean' || typeof value.fallbackText !== 'string' ||
      !(typeof value.lockupImageDataUrl === 'string' || value.lockupImageDataUrl === null)) {
    throw new TypeError('Invalid Case Steam banner.')
  }
  const { colors, lockupLayout, lockupImageSize } = value
  if (!isJsonObject(colors) || !['gradientStart', 'gradientEnd', 'accent'].every(key => typeof colors[key] === 'string') ||
      !isJsonObject(lockupLayout) || !['scale', 'x', 'y', 'rotation'].every(key => typeof lockupLayout[key] === 'number') ||
      !(lockupImageSize === null || (isJsonObject(lockupImageSize) && typeof lockupImageSize.width === 'number' && typeof lockupImageSize.height === 'number'))) {
    throw new TypeError('Invalid Case Steam banner appearance.')
  }
  return sameJsonValue(value, previous as unknown as JsonValue) ? previous : deepFreezeJson(value) as unknown as CaseBanner
}

export function replaceCapturedArchiveCode(project: NormalizedCaseInsertProject, value: unknown) {
  const code = readArchiveCode(value)
  if (!isCapturedCaseProject(project) || !code) throw new TypeError('Invalid Case archive code.')
  const tray = project.caseInsert.templates.tray
  const previous = tray.archiveCode ?? DEFAULT_ARCHIVE_CODE
  if (code.mode === previous.mode && code.hiddenStyle === previous.hiddenStyle &&
      code.source === previous.source && code.archiveId === previous.archiveId &&
      code.x === previous.x && code.y === previous.y) return project
  return replaceCapturedCaseTemplateSurface(project, 'tray', { ...tray, archiveCode: sortedFrozen(code) })
}

export function replaceCapturedCaseBanner(project: NormalizedCaseInsertProject, edit: CaseBannerEdit) {
  if (!isCapturedCaseProject(project)) throw new TypeError('Expected a captured Case project.')
  const capture = new ProjectArtworkCapture()
  if ('pane' in edit) {
    if (edit.pane !== 'cover' && edit.pane !== 'tray') throw new TypeError('Invalid Case banner pane.')
    const surface = project.caseInsert.templates[edit.pane]
    const steamBanner = captureCaseBanner(surface.steamBanner, edit.banner, `project.caseInsert.templates.${edit.pane}.steamBanner`, capture)
    return steamBanner === surface.steamBanner ? project : replaceCapturedCaseTemplateSurface(project, edit.pane, { ...surface, steamBanner })
  }
  if (edit.side !== 'left' && edit.side !== 'right') throw new TypeError('Invalid Case banner side.')
  const current = project.caseInsert.spine
  const sides = getJewelCaseSpineEditSides(current, edit.side)
  if (Object.keys(edit.banners).length !== sides.length) throw new TypeError('Mismatched spine banner sides.')
  let spine = current
  for (const side of sides) {
    const proposed = edit.banners[side]
    if (!proposed) throw new TypeError('Missing spine banner.')
    const steamBanner = captureCaseBanner(current[side].steamBanner, proposed, `project.caseInsert.spine.${side}.steamBanner`, capture)
    if (steamBanner !== current[side].steamBanner) spine = sortedFrozen({ ...spine, [side]: sortedFrozen({ ...current[side], steamBanner }) })
  }
  return replaceCapturedSpine(project, spine)
}

export function replaceCapturedTemplateLogoSlots(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId, proposed: readonly CapturedCaseSlot[]) {
  if (!isCapturedCaseProject(project) || (pane !== 'cover' && pane !== 'tray')) throw new TypeError('Invalid Case logo pane.')
  const before = project.caseInsert.templates[pane]
  const slots = captureCaseSlots(before.logoSlots, proposed, `project.caseInsert.templates.${pane}.logoSlots`, new ProjectArtworkCapture())
  return slots === before.logoSlots ? project : replaceCapturedCaseTemplateSurface(project, pane, { ...before, logoSlots: slots })
}

export function replaceCapturedCaseArtworkGroup(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId, group: CaseArtworkGroup) {
  if (!isCapturedCaseProject(project) || (pane !== 'tray' && pane !== 'cover')) throw new TypeError('Invalid Case artwork pane.')
  const before = project.caseInsert.templates[pane]
  const next = captureCaseArtworkGroup(before, group, `project.caseInsert.templates.${pane}`, new ProjectArtworkCapture())
  return next ? replaceCapturedCaseTemplateSurface(project, pane, { ...before, ...next }) : project
}

export type SpineArtworkEdit = { logos: Partial<Record<JewelCaseSpineSide, readonly CapturedCaseSlot[]>> } |
  { groups: Partial<Record<JewelCaseSpineSide, CaseArtworkGroup>> } |
  { key: import('../caseInsert/templateSurfaceTransitions.ts').CaseInsertPrimaryImageSlotKey; slots: Partial<Record<JewelCaseSpineSide, CapturedCaseSlot>> }

export function replaceCapturedSpineArtwork(project: NormalizedCaseInsertProject, requested: JewelCaseSpineSide, edit: SpineArtworkEdit) {
  if (!isCapturedCaseProject(project) || (requested !== 'left' && requested !== 'right')) throw new TypeError('Invalid spine artwork target.')
  const current = project.caseInsert.spine
  const sides = getJewelCaseSpineEditSides(current, requested)
  const primary = 'slots' in edit
  if (primary && edit.key !== 'background' && edit.key !== 'titleArtwork') throw new TypeError('Invalid spine primary artwork target.')
  const records = primary ? edit.slots : 'logos' in edit ? edit.logos : edit.groups
  if (Object.keys(records).length !== sides.length) throw new TypeError('Mismatched spine artwork sides.')
  const capture = new ProjectArtworkCapture()
  let spine = current
  for (const side of sides) {
    const before = current[side], path = `project.caseInsert.spine.${side}`
    if (primary) {
      const next = capturePrimarySlot(before[edit.key], edit.slots[side], `${path}.${edit.key}`, capture)
      if (before[edit.key] !== next) spine = sortedFrozen({ ...spine, [side]: sortedFrozen({ ...before, [edit.key]: next }) })
    } else if ('logos' in edit) {
      const proposed = edit.logos[side]
      if (!proposed) throw new TypeError('Missing spine company-logo side.')
      const logos = captureCaseSlots(before.logoSlots, proposed, `${path}.logoSlots`, capture)
      if (logos !== before.logoSlots) spine = sortedFrozen({ ...spine, [side]: sortedFrozen({ ...before, logoSlots: logos }) })
    } else {
      const group = edit.groups[side]
      if (!group) throw new TypeError('Missing spine artwork side.')
      const next = captureCaseArtworkGroup(before, group, path, capture)
      if (next) spine = sortedFrozen({ ...spine, [side]: sortedFrozen({ ...before, ...next }) })
    }
  }
  return replaceCapturedSpine(project, spine)
}

type SpineDocument = NormalizedCaseInsertProject['caseInsert']['spine']
type BlockRecord = SpineDocument['left']['title']
export type CaseSpineTextEdit = { kind: 'mirror'; mirrored: boolean } |
  { kind: 'title-placement'; side: JewelCaseSpineSide; sides: Partial<Record<JewelCaseSpineSide, SpineTitlePlacement>> } |
  { kind: 'content'; target: SpineTextTarget; sides: Partial<Record<JewelCaseSpineSide, CaseTextBlockContent>> }

function captureCaseTextStyle(previous: BlockRecord['style'], proposed: CaseTextBlockContent['style'], role: CaseInsertTextStyleRole) {
  if (proposed === undefined || proposed === previous) return previous
  const normalized = normalizeCaseInsertTextStyle(role, proposed)
  if (!normalizedProjectValueMatches(proposed, normalized)) throw new TypeError('Invalid Case text style.')
  return normalizedProjectValueMatches(previous, normalized) ? previous : sortedFrozen(normalized)
}

function captureCaseTextLayout(previous: BlockRecord['layout'], proposed: CaseTextBlockContent['layout']) {
  if (proposed === undefined || proposed === previous) return previous
  if (!proposed || !['x', 'y', 'scale', 'rotation'].every(key => Object.hasOwn(proposed, key)) ||
      !Object.entries(proposed).every(([key, value]) =>
        ['x', 'y', 'scale', 'rotation', 'width', 'fontSizePt'].includes(key) && Number.isFinite(value))) {
    throw new TypeError('Invalid Case text layout.')
  }
  return normalizedProjectValueMatches(previous, proposed) ? previous : sortedFrozen({ ...proposed })
}

function replaceBlockContent(previous: BlockRecord, content: CaseTextBlockContent) {
  const style = captureCaseTextStyle(previous.style, content.style, getCaseInsertTextBlockStyleRole(previous))
  const layout = captureCaseTextLayout(previous.layout, content.layout)
  const align = content.align === undefined ? previous.align : content.align
  if (!['left', 'center', 'right'].includes(align)) throw new TypeError('Invalid Case text alignment.')
  const next = caseTextBlockContent({ ...content, style, layout, align,
    avoidVisualElements: content.avoidVisualElements === undefined ? previous.avoidVisualElements : content.avoidVisualElements,
  })
  if (typeof next.value !== 'string' || !validTextSource(next)) throw new TypeError('Invalid Case text content.')
  return normalizedProjectValueMatches(caseTextBlockContent(previous), next) ? previous : sortedFrozen({ ...withoutRichSource(previous), ...next, style, layout, align })
}

export function replaceCapturedCaseSpineText(project: NormalizedCaseInsertProject, edit: CaseSpineTextEdit) {
  if (!isCapturedCaseProject(project)) throw new TypeError('Invalid Case target.')
  const current = project.caseInsert.spine
  let spine: SpineDocument = current
  if (edit.kind === 'mirror') {
    if (typeof edit.mirrored !== 'boolean') throw new TypeError('Invalid spine mirror state.')
    if (edit.mirrored !== current.mirrored) spine = sortedFrozen({ ...current, mirrored: edit.mirrored })
  } else if (edit.kind === 'title-placement') {
    if (edit.side !== 'left' && edit.side !== 'right') throw new TypeError('Invalid spine side.')
    const sides = getJewelCaseSpineEditSides(current, edit.side)
    if (Object.keys(edit.sides).length !== sides.length) throw new TypeError('Mismatched spine title placements.')
    for (const side of sides) {
      const placement = edit.sides[side]
      if (!placement || !['left', 'center', 'right'].includes(placement.align)) throw new TypeError('Invalid spine title alignment.')
      const original = current[side]
      if (!placement.layout) throw new TypeError('Missing spine title layout.')
      const layout = captureCaseTextLayout(original.title.layout, placement.layout)
      if (original.title.align === placement.align && layout === original.title.layout) continue
      const title = sortedFrozen({ ...original.title, align: placement.align, layout })
      spine = sortedFrozen({ ...spine, [side]: sortedFrozen({ ...original, title }) })
    }
  } else {
    const { target } = edit
    if (edit.kind !== 'content' || !['spineTitle', 'spineTextBlock'].includes(target.scope) || !['left', 'right'].includes(target.side))
      throw new TypeError('Invalid spine text target.')
    const sides = getJewelCaseSpineEditSides(current, target.side).filter(side => spineTextRecord(current[side], side, target))
    if (!sides.includes(target.side) || Object.keys(edit.sides).length !== sides.length) throw new TypeError('Mismatched spine edit sides.')
    for (const side of sides) {
      const original = current[side]
      const previous = spineTextRecord(original, side, target), content = edit.sides[side]
      if (!previous || !content) throw new TypeError('Missing spine text.')
      const next = replaceBlockContent(previous, content)
      if (next === previous) continue
      const nextSide = target.scope === 'spineTitle' ? { ...original, title: next }
        : { ...original, textBlocks: Object.freeze(original.textBlocks.map(block => block === previous ? next : block)) }
      spine = sortedFrozen({ ...spine, [side]: sortedFrozen(nextSide) })
    }
  }
  return replaceCapturedSpine(project, spine)
}

function replaceCapturedSpine(project: NormalizedCaseInsertProject, spine: SpineDocument) {
  if (spine === project.caseInsert.spine) return project
  const captured = sortedFrozen({ ...project, caseInsert: sortedFrozen({ ...project.caseInsert, spine }) })
  capturedProjectSnapshots.add(captured)
  return captured
}

export function replaceCapturedCaseTextBlockContent(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId,
  id: string, content: CaseTextBlockContent) {
  if (!isCapturedCaseProject(project) || (pane !== 'cover' && pane !== 'tray')) throw new TypeError('Invalid Case text target.')
  const surface = project.caseInsert.templates[pane]
  const index = surface.textBlocks.findIndex(block => block.id === id)
  if (index < 0) throw new TypeError('Unknown Case text block.')
  const previous = surface.textBlocks[index]
  const next = replaceBlockContent(previous, content)
  if (next === previous) return project
  const blocks = [...surface.textBlocks]
  blocks[index] = next
  return replaceCapturedCaseTemplateSurface(project, pane, { ...surface, textBlocks: Object.freeze(blocks) })
}

export function replaceCapturedCaseTextListContent(project: NormalizedCaseInsertProject, pane: CaseInsertTemplatePaneId,
  id: string, content: DeepReadonly<CaseTextListContent>) {
  if (!isCapturedCaseProject(project) || (pane !== 'cover' && pane !== 'tray')) throw new TypeError('Invalid Case list target.')
  const { caseInsert } = project
  const surface = caseInsert.templates[pane]
  const index = surface.textLists.findIndex(list => list.id === id)
  if (index < 0) throw new TypeError('Unknown Case text list.')
  const previous = surface.textLists[index]
  const style = captureCaseTextStyle(previous.style, content.style, getCaseInsertTextListStyleRole(previous))
  const layout = captureCaseTextLayout(previous.layout, content.layout)
  const next = caseTextListContent({ ...content, style, layout,
    avoidVisualElements: content.avoidVisualElements === undefined ? previous.avoidVisualElements : content.avoidVisualElements,
  })
  if (!Array.isArray(next.items) || !next.items.every(item => typeof item === 'string') ||
      !validTextSource(next)) {
    throw new TypeError('Invalid Case list content.')
  }
  if (normalizedProjectValueMatches(caseTextListContent(previous), next)) return project
  const lists = [...surface.textLists]
  lists[index] = sortedFrozen({ ...withoutRichSource(previous), ...next, style, layout, items: Object.freeze([...next.items]) })
  return replaceCapturedCaseTemplateSurface(project, pane, { ...surface, textLists: Object.freeze(lists) })
}

/** A guide toggle changes only the Case export selection. Trusted sibling
 * records, including the image references on all surfaces, keep their identity. */
export function replaceCapturedCaseExportGuides(project: NormalizedCaseInsertProject, ids: readonly JewelCaseGuideId[], checked: boolean) {
  if (!capturedProjectSnapshots.has(project) || project.projectType !== 'caseInsert' || typeof checked !== 'boolean' ||
      !Array.isArray(ids) || !ids.length || ids.some(id => !JEWEL_CASE_GUIDE_IDS.includes(id))) {
    throw new TypeError('Invalid Case export guide edit.')
  }
  const settings = project.caseInsert.export
  const selection = new Set(settings.guideIds)
  if (ids.every(id => selection.has(id) === checked)) return project
  for (const id of ids) {
    if (checked) selection.add(id)
    else selection.delete(id)
  }
  const nextSettings = sortedFrozen({ ...settings, guideIds: Object.freeze([...selection]) })
  const next = sortedFrozen({ ...project, caseInsert: sortedFrozen({ ...project.caseInsert, export: nextSettings }) })
  capturedProjectSnapshots.add(next)
  return next
}

export function isCommittedDiscProject(value: unknown): value is CommittedDiscProject {
  return typeof value === 'object' && value !== null && discRemainders.has(value)
}

function sortedFrozen<T extends object>(value: T): Readonly<T> {
  const ordered = Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  return Object.freeze({ ...ordered, ...value })
}

/** Only already captured lifecycle records bypass saved JSON ingress. */
export function captureLifecycleProjectSnapshot(
  value: unknown,
  stagedAsset?: DiscBackgroundAsset,
  previous?: CapturedLifecycleProject,
): CapturedLifecycleProject {
  if (isCommittedDiscProject(value)) {
    if (stagedAsset !== undefined) throw new TypeError('A committed Disc project cannot be restaged.')
    return value
  }
  const saved = captureNormalizedProjectSnapshot(value as SavedProject, previous)
  if (!isCapturedSavedDiscProject(saved)) return saved
  const { imageDataUrl, ...background } = saved.background
  if (stagedAsset !== undefined &&
      (!isDiscBackgroundAsset(stagedAsset) || readDiscBackgroundAsset(stagedAsset) !== imageDataUrl)) {
    throw new TypeError('Staged Disc background no longer matches the saved projection.')
  }
  const committed = Object.freeze({
    ...saved,
    background: sortedFrozen({ ...background, asset: stagedAsset ?? legacyDiscBackgroundAsset(imageDataUrl) }),
  })
  discRemainders.set(committed, {})
  return committed
}

export function isCapturedSavedDiscProject(value: NormalizedPersistableProject): value is CapturedSavedDiscProject {
  return value.template.type === 'disc'
}

export function materializeDiscProject(project: CommittedDiscProject): SavedDiscProject {
  if (!isCommittedDiscProject(project)) throw new TypeError('A committed Disc snapshot is required.')
  const { asset, ...background } = project.background
  const { background: reserved, ...remainder } = project
  void reserved
  const projected = sortedFrozen({
    ...(materializeArtworkFields(remainder as unknown as JsonObject) as JsonObject),
    background: sortedFrozen({ ...background, imageDataUrl: readDiscBackgroundAsset(asset) }),
  })
  // The older writer API declares mutable arrays although it only reads them.
  return projected as unknown as SavedDiscProject
}

/** Resolve only from the revision selected at export capture. The immutable
 * input retains its exact source through rendering, even if the editor advances. */
export function captureDiscBackgroundExportInput(background: CommittedDiscBackground) {
  const enabled = background.enabled ?? true
  return Object.freeze({
    backgroundImageUrl: enabled ? readDiscBackgroundAsset(background.asset) : null,
    backgroundImageSize: enabled ? background.imageSize ?? null : null,
    backgroundScale: background.scale,
    backgroundOffset: background.offset,
  })
}

export function getNormalizedProjectKind(
  project: NormalizedPersistableProject | CapturedLifecycleProject,
): EditorProjectType {
  return resolveSavedProjectType(project)
}

export function createCanonicalProjectComparisonValue(
  project: NormalizedPersistableProject | CapturedLifecycleProject,
): CanonicalProjectComparisonValue {
  const cached = canonicalComparisonValues.get(project as object)
  if (cached !== undefined) return cached
  const projection = createComparisonProjection(
    project,
    getNormalizedProjectKind(project),
  )
  // Same-length references may collide in this compact hint. The lifecycle
  // always verifies exact snapshot content separately before accepting a match.
  const comparison = JSON.stringify(projectArtworkComparisonJson(projection)) as CanonicalProjectComparisonValue
  if (capturedProjectSnapshots.has(project as object) || isCommittedDiscProject(project)) {
    canonicalComparisonValues.set(project as object, comparison)
  }
  return comparison
}

/** Exact structural equality for already normalized immutable project data. */
export function normalizedProjectSnapshotsAreExactlyEqual(
  first: NormalizedPersistableProject | CapturedLifecycleProject,
  second: NormalizedPersistableProject | CapturedLifecycleProject,
): boolean {
  if (first === second) return true
  if (isCommittedDiscProject(first) && isCommittedDiscProject(second)) {
    if (!committedDiscBackgroundsAreExactlyEqual(first.background, second.background)) return false
    const restA = { ...first, background: null }
    const restB = { ...second, background: null }
    return sameJsonValue(restA as unknown as JsonValue, restB as unknown as JsonValue)
  }
  if (isCommittedDiscProject(first) || isCommittedDiscProject(second)) return false
  return sameJsonValue(first as unknown as JsonValue, second as unknown as JsonValue)
}

/** Compare exact semantic content without encoding artwork just to compare it. */
export function projectContentsAreSemanticallyEqual(
  first: CapturedLifecycleProject,
  second: CapturedLifecycleProject,
): boolean {
  if (first === second) return true
  if (!isCommittedDiscProject(first) || !isCommittedDiscProject(second)) {
    if (isCommittedDiscProject(first) || isCommittedDiscProject(second)) return false
    // Case history retains multiple committed projects. A structural check
    // prevents a cached JSON copy of their unchanged encoded artworks.
    const kind = getNormalizedProjectKind(first)
    if (kind !== getNormalizedProjectKind(second)) return false
    return sameJsonValue(createComparisonProjection(first, kind), createComparisonProjection(second, kind))
  }
  if (!committedDiscBackgroundsAreExactlyEqual(first.background, second.background)) return false
  const a = discRemainders.get(first)!
  const b = discRemainders.get(second)!
  if (a === b) return true

  // The first two checks retain the constant-time path for Background-only
  // transitions. Independent remainders compare canonical values directly
  // rather than retaining a second complete JSON copy of imported artwork.
  const firstRemainder = cloneRecord(first as unknown as JsonObject)
  const secondRemainder = cloneRecord(second as unknown as JsonObject)
  delete firstRemainder.savedAt
  delete secondRemainder.savedAt
  delete firstRemainder.background
  delete secondRemainder.background
  return sameJsonValue(firstRemainder, secondRemainder)
}

function committedDiscBackgroundsAreExactlyEqual(
  first: CommittedDiscBackground,
  second: CommittedDiscBackground,
): boolean {
  if (first === second) return true
  if (Object.keys(first).length !== Object.keys(second).length ||
      !discBackgroundAssetsExactlyEqual(first.asset, second.asset)) return false
  return Object.entries(first).every(([key,value]) =>
    key === 'asset' || Object.hasOwn(second,key) &&
      sameJsonValue(value as JsonValue, Reflect.get(second,key) as JsonValue))
}

export function savedDiscBackgroundMatches(
  saved: CapturedSavedDiscBackground,
  committed: CommittedDiscBackground,
): boolean {
  const { imageDataUrl, ...rest } = saved
  return committedDiscBackgroundsAreExactlyEqual({ ...rest, asset: legacyDiscBackgroundAsset(imageDataUrl) }, committed)
}

export const discSettingKeys = ['export', 'discNumberArtwork', 'steamBackupLogo'] as const

export const discGameFields = ['title', 'game', 'metadata'] as const

export function discGameFieldsMatch(echo: object, current: CommittedDiscProject, partial = false) {
  return discGameFields.every(key => (partial && !Object.hasOwn(echo, key)) ||
    normalizedProjectValueMatches(Reflect.get(echo, key), current[key]))
}

export function discSettingsMatch(echo: object, owned: CommittedDiscProject, partial = false) {
  const banner = Object.getOwnPropertyDescriptor(echo, 'steamBackupLogo')
  if (!banner && !partial) return false
  if (banner && (!('value' in banner) || !discBannerMatches(banner.value, owned.steamBackupLogo))) return false
  return discSettingKeys.every(key => key === 'steamBackupLogo' || (partial && !Object.hasOwn(echo, key)) ||
    normalizedProjectValueMatches(Reflect.get(echo, key), owned[key]))
}

type DiscBanner = CommittedDiscProject['steamBackupLogo']

function discBannerMatches(candidate: unknown, owned: DiscBanner) {
  if (candidate === owned) return true
  if (!candidate || typeof candidate !== 'object') return false
  for (const key of new Set([...Object.keys(candidate), ...Object.keys(owned)])) {
    const descriptor = Object.getOwnPropertyDescriptor(candidate, key)
    if (!descriptor || !Object.hasOwn(owned, key)) return false
    const reference = ProjectArtworkReference.forProperty(candidate, key)
    if (reference && ProjectArtworkReference.same(reference, ProjectArtworkReference.forProperty(owned, key))) continue
    if (!reference && !('value' in descriptor)) return false
    const value = reference ? ProjectArtworkReference.read(reference) : descriptor.value
    const current = Reflect.get(owned, key)
    if (value !== current && !normalizedProjectValueMatches(value, current)) return false
  }
  return true
}

function replaceArtworkRecordFields<T extends object>(record: T, fields: Partial<T>) {
  const next = {} as T
  for (const key of [...new Set([...Object.keys(record), ...Object.keys(fields)])].sort()) {
    const owner = Object.hasOwn(fields, key) ? fields : record
    const reference = ProjectArtworkReference.forProperty(owner, key)
    if (reference) ProjectArtworkReference.defineProperty(next, key, reference)
    else Object.defineProperty(next, key, { enumerable: true, value: Reflect.get(owner, key) })
  }
  return Object.freeze(next)
}

export function flipCapturedDiscBanner(project: CommittedDiscProject, placement: 'top' | 'bottom') {
  if (!isCommittedDiscProject(project) || (placement !== 'top' && placement !== 'bottom') ||
      project.steamBackupLogo.placement === 'none' || project.steamBackupLogo.placement === placement) {
    throw new TypeError('A banner flip requires two opposite visible sides.')
  }
  const next = sortedFrozen({ ...project, steamBackupLogo: replaceArtworkRecordFields(project.steamBackupLogo, { placement }) })
  discRemainders.set(next, {})
  return next
}

function retainedDiscSettings(owned: CommittedDiscProject) {
  return {
    ...(owned.export === undefined ? {} : { export: owned.export }),
    ...(owned.discNumberArtwork === undefined ? {} : { discNumberArtwork: owned.discNumberArtwork }),
  }
}

export const discArtworkKeys = ['additionalArtwork', 'titleArtwork'] as const

export function discArtworkMatches(candidate: Record<string, unknown>, current: CommittedDiscProject, partial = false) {
  return discArtworkKeys.every(key => (partial && !Object.hasOwn(candidate, key)) ||
    candidate[key] === current[key] || normalizedProjectValueMatches(candidate[key], current[key]))
}

// Older partial clients can echo the text leaves they rendered. The active
// editor omits the entire owner, including unknown fields on older projects.
export function discTextProjectionMatches(input: unknown, current: CommittedDiscProject['discText']) {
  if (input === undefined || input === current) return true
  const fields = readClosedDataFootprint(input, new Set(Object.keys(current ?? {})))
  return fields !== null && Object.entries(fields).every(([key, value]) =>
    normalizedProjectValueMatches(value, current && Reflect.get(current, key)))
}

/** Full compatibility input must agree with the document-owned Disc fields. */
export function preserveCapturedDiscOwners(
  project: CommittedDiscProject,
  current: CommittedDiscProject,
): CommittedDiscProject {
  if (!discSettingsMatch(project, current) || !discGameFieldsMatch(project, current) || !normalizedProjectValueMatches(project.technicalMarks, current.technicalMarks) ||
      !normalizedProjectValueMatches(project.platformMarks, current.platformMarks) || !normalizedProjectValueMatches(project.mediaMark, current.mediaMark) || !normalizedProjectValueMatches(project.ratingBadge, current.ratingBadge) || !normalizedProjectValueMatches(project.template, current.template) ||
      !discArtworkMatches(project, current)) {
    throw new TypeError('A legacy projection cannot change document-owned Disc fields.')
  }
  if (!normalizedProjectValueMatches(project.discText, current.discText)) throw new TypeError('A legacy projection cannot change Disc text.')
  if (project.background === current.background && discSettingKeys.every(key => project[key] === current[key])) return project
  const remainder = discRemainders.get(project)
  if (!remainder || !discRemainders.has(current)) throw new TypeError('Committed Disc snapshots are required.')
  if (!committedDiscBackgroundsAreExactlyEqual(project.background, current.background)) {
    throw new TypeError('A legacy projection cannot change Disc background.')
  }
  const next = Object.freeze({
    ...project, background: current.background, ...retainedDiscSettings(current),
    steamBackupLogo: current.steamBackupLogo,
  })
  discRemainders.set(next, remainder)
  return next
}

/** Validate disjoint sibling data, then rejoin the already-captured owner.
 * Sorting root keys preserves the existing canonical saved projection order. */
export function captureDiscRemainderWithOwnedBackground(
  remainder: unknown,
  owned: CommittedDiscProject,
): CommittedDiscProject {
  if (!discRemainders.has(owned)) {
    throw new TypeError('A captured Disc project is required.')
  }
  if (typeof remainder === 'object' && remainder !== null &&
      Object.hasOwn(remainder, 'background')) {
    throw new TypeError('A Disc remainder cannot write Background.')
  }
  const normalized = toJsonValue(remainder, 'project', false, new WeakSet(), 0,
    new ProjectArtworkCapture(), owned)
  if (normalized === OMIT_VALUE || !isJsonObject(normalized)) {
    throw new TypeError('A Disc remainder must be a JSON object.')
  }
  if (!discSettingsMatch(normalized, owned, true)) {
    throw new TypeError('A legacy remainder cannot change Disc settings.')
  }
  validateNormalizedDiscProjectRemainder(normalized)
  deepFreezeJson(normalized)
  const captured = sortedFrozen({
    ...normalized,
    steamBackupLogo: owned.steamBackupLogo,
    ...retainedDiscSettings(owned),
    background: owned.background,
  }) as CommittedDiscProject
  discRemainders.set(captured, {})
  return captured
}

function completeCapturedDiscSlot(editor: CommittedDiscProject['editor'], slot: Parameters<typeof completeDiscGuidedSlot>[1]) {
  const workflow = restoreSavedDiscGuidedWorkflow(editor)
  const next = completeDiscGuidedSlot(workflow, slot).state
  if (next === workflow) return editor
  const saved = createSavedDiscGuidedLayout(next)
  if (!saved) throw new TypeError('Invalid completed guided layout.')
  return sortedFrozen({ ...editor, guidedLayout: sortedFrozen({ ...saved,
    omittedSlotIds: Object.freeze(saved.omittedSlotIds), completedSlotIds: Object.freeze(saved.completedSlotIds) }) })
}

export type DiscPrimaryRatingEdit = Readonly<{
  kind: 'primary-rating'
  system: ProjectMetadata['ratingSystem']
  value: string
  layout: RatingBadgeLayout
  uskLayout: RatingBadgeLayout
  completeSlot: boolean
}>

type DiscArtworkGroup = DeepReadonly<ProjectAdditionalArtwork>
type DiscArtworkElement = NonNullable<NonNullable<CommittedDiscProject['additionalArtwork']>['elements']>[number]
export type DiscAdditionalArtworkEdit = Readonly<{ kind: 'additional-artwork'; group: DiscArtworkGroup }>

function captureDiscArtworkElement(slot: DiscArtworkElement, path: string, capture: ProjectArtworkCapture, existing?: DiscArtworkElement) {
  if (existing === slot) return slot
  const value = toJsonValue(slot, path, false, new WeakSet(), 0, capture, existing)
  if (value === OMIT_VALUE || !isJsonObject(value) || typeof value.label !== 'string' || typeof value.sourceLabel !== 'string' ||
      (value.sourceId !== null && typeof value.sourceId !== 'string') ||
      !['custom', 'steam-artwork', 'web-artwork', 'local-steam-screenshot'].includes(String(value.source)) ||
      !(value.imageDataUrl === null || typeof value.imageDataUrl === 'string') ||
      (value.imageSize !== null && !normalizeImageSize(value.imageSize)) || !isJsonObject(value.frame)) {
    throw new TypeError('Invalid Disc artwork element.')
  }
  const layout = readDiscPointLayout(value.layout)
  if (typeof layout?.enabled !== 'boolean') throw new TypeError('Invalid Disc artwork layout.')
  if (existing && sameJsonValue(value, existing as unknown as JsonValue)) return existing
  return deepFreezeJson(value) as unknown as DiscArtworkElement
}

export function replaceCapturedDiscAdditionalArtwork(project: CommittedDiscProject, group: DiscArtworkGroup) {
  if (!isCommittedDiscProject(project) || !group || typeof group.enabled !== 'boolean') throw new TypeError('Invalid Disc artwork group.')
  const before = project.additionalArtwork
  const elements = captureArtworkSlots(before?.elements ?? [], group.elements, 'project.additionalArtwork.elements',
    new ProjectArtworkCapture(), captureDiscArtworkElement)
  if ((!before && !group.enabled && !elements.length) || (before?.elements === elements && before.enabled === group.enabled)) return project
  const next = sortedFrozen({ ...project, additionalArtwork: sortedFrozen({ ...before, enabled: group.enabled, elements }) })
  discRemainders.set(next, {})
  return next
}

export type DiscBrandingMarkEdit =
  | Readonly<{ kind: 'media-mark'; mark: ProjectMediaMark; completeSlot: boolean }>
  | Readonly<{ kind: 'company-logos'; logos: ProjectLogoAssets; completeRole: false | 'developer' | 'publisher' }>
  | Readonly<{ kind: 'platform-marks'; marks: ProjectPlatformMarks; completeSlot: boolean }>

export function replaceCapturedDiscBrandingMark(project: CommittedDiscProject, edit: DiscBrandingMarkEdit) {
  const key = edit.kind === 'media-mark' ? 'mediaMark' : edit.kind === 'platform-marks' ? 'platformMarks' : 'logoAssets'
  const before = project[key]
  const input = edit.kind === 'media-mark' ? edit.mark : edit.kind === 'platform-marks' ? edit.marks : edit.logos
  const value = toJsonValue(input, 'project.' + key, false, new WeakSet(), 0, new ProjectArtworkCapture(), before)
  if (value === OMIT_VALUE || !isJsonObject(value)) throw new TypeError('Invalid Disc mark.')
  let editor = project.editor
  if (edit.kind === 'company-logos') {
    const role = edit.completeRole
    if (!isCompleteLogoAssets(value) || (role !== false &&
      ((role !== 'developer' && role !== 'publisher') || !isDiscGuidedPrimaryLogoOwnerSatisfied(value, role)))) throw new TypeError('Invalid Disc company logos.')
    if (role) editor = completeCapturedDiscSlot(editor, role === 'developer'
      ? DISC_GUIDED_COMPLETION_SLOT_IDS.developerLogo : DISC_GUIDED_COMPLETION_SLOT_IDS.publisherLogo)
  } else {
    const media = edit.kind === 'media-mark'
    if (typeof edit.completeSlot !== 'boolean' || (media
      ? !isCompleteMediaMark(value) || (edit.completeSlot && !isDiscGuidedMediaMarkOwnerSatisfied(value))
      : !isCompletePlatformMarks(value) || (edit.completeSlot && !isDiscGuidedPlatformMarksOwnerSatisfied(value)))) throw new TypeError('Invalid Disc mark content.')
    if (edit.completeSlot) editor = completeCapturedDiscSlot(editor, media
      ? DISC_GUIDED_COMPLETION_SLOT_IDS.mediaFormatMark : DISC_GUIDED_COMPLETION_SLOT_IDS.operatingSystemMarks)
  }
  const mark = before && sameJsonValue(value, before as unknown as JsonValue) ? before : deepFreezeJson(value)
  if (mark === before && editor === project.editor) return project
  const next = sortedFrozen({ ...project, [key]: mark, ...(editor && { editor }) })
  discRemainders.set(next, {})
  return next
}

export function replaceCapturedDiscTechnicalMarks(project: CommittedDiscProject, marks: ProjectTechnicalMarks) {
  const before = project.technicalMarks
  const value = toJsonValue(marks, 'project.technicalMarks', false, new WeakSet(), 0, new ProjectArtworkCapture(), before)
  if (value === OMIT_VALUE || !isJsonObject(value) || !isCompleteTechnicalMarks(value)) throw new TypeError('Invalid Disc technical marks.')
  if (before && sameJsonValue(value, before as unknown as JsonValue)) return project
  const next = sortedFrozen({ ...project, technicalMarks: deepFreezeJson(value) as unknown as ProjectTechnicalMarks })
  discRemainders.set(next, {})
  return next
}

export type DiscTitleArtworkEdit = Readonly<{
  kind: 'title-artwork'
  change: { kind: 'layout' | 'restore' } | { kind: 'upload'; url: string; size: BackgroundImageSize }
  layout: TitleArtworkLayout
  completeSlot: boolean
}>

export function replaceCapturedDiscTitleArtwork(project: CommittedDiscProject, edit: DiscTitleArtworkEdit) {
  const before = project.titleArtwork
  const point = readDiscPointLayout(edit.layout)
  if (!before?.layout || typeof point?.enabled !== 'boolean' || typeof edit.completeSlot !== 'boolean') {
    throw new TypeError('Invalid title artwork edit.')
  }
  let artwork = before
  const change = edit.change
  if (change.kind === 'upload' || change.kind === 'restore') {
    const remembered = before.defaultSteamLogo
    const source = change.kind === 'upload'
      ? { source: 'custom', steamArtworkAssetId: null, sourceLabel: CUSTOM_TITLE_ARTWORK_SOURCE_LABEL,
          imageDataUrl: change.url, imageSize: normalizeImageSize(change.size) }
      : remembered && { source: 'steam', steamArtworkAssetId: remembered.steamArtworkAssetId,
          sourceLabel: remembered.sourceLabel, imageDataUrl: remembered.imageDataUrl, imageSize: remembered.imageSize }
    if (!source?.imageSize || typeof source.imageDataUrl !== 'string' || !source.imageDataUrl.startsWith('data:image/')) {
      throw new TypeError('Invalid title artwork image.')
    }
    if (!Object.entries(source).every(([key, value]) => normalizedProjectValueMatches(value, Reflect.get(before, key)))) {
      const fields = toJsonValue(source, 'project.titleArtwork', false, new WeakSet(), 0, new ProjectArtworkCapture(), before)
      if (fields === OMIT_VALUE || !isJsonObject(fields)) throw new TypeError('Invalid title artwork source.')
      artwork = replaceArtworkRecordFields(before, deepFreezeJson(fields) as Partial<typeof before>)
    }
  } else if (change.kind !== 'layout') throw new TypeError('Unknown title artwork edit.')
  if (!normalizedProjectValueMatches(before.layout, point)) {
    artwork = replaceArtworkRecordFields(artwork, { layout: sortedFrozen({ ...point, enabled: point.enabled }) })
  }
  if (edit.completeSlot && (!point.enabled || !artwork.imageDataUrl)) throw new TypeError('A hidden game logo cannot complete its slot.')
  const editor = edit.completeSlot ? completeCapturedDiscSlot(project.editor, DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle) : project.editor
  if (artwork === before && editor === project.editor) return project
  const next = sortedFrozen({ ...project, titleArtwork: artwork, ...(editor && { editor }) })
  discRemainders.set(next, {})
  return next
}

export type DiscRatingAppearanceChange =
  | Readonly<{ kind: 'source'; source: RatingBadgeSource }>
  | Readonly<{ kind: 'upload'; url: string; size: BackgroundImageSize }>
  | Readonly<{ kind: 'clear' | 'usk-layout' }>

export type DiscRatingAppearanceEdit = Readonly<{
  kind: 'rating-appearance'
  change: DiscRatingAppearanceChange
  layout: RatingBadgeLayout
  uskLayout: RatingBadgeLayout
  completeSlot: boolean
}>

type DiscBadge = NonNullable<CommittedDiscProject['ratingBadge']>

function captureRatingAppearance(badge: DiscBadge, change: DiscRatingAppearanceChange) {
  if (change.kind === 'usk-layout') return badge
  if (change.kind === 'source') {
    if (change.source !== 'placeholder' && change.source !== 'custom') throw new TypeError('Invalid rating source.')
    return badge.source === change.source ? badge : replaceArtworkRecordFields(badge, { source: change.source })
  }
  if (change.kind === 'clear') {
    if (badge.source === 'placeholder' && badge.customImageDataUrl === null && badge.customImageSize === null) return badge
    return replaceArtworkRecordFields(badge, { source: 'placeholder', customImageDataUrl: null, customImageSize: null })
  }
  if (change.kind !== 'upload' || typeof change.url !== 'string' || !change.url.startsWith('data:image/')) {
    throw new TypeError('Invalid rating image.')
  }
  const size = normalizeImageSize(change.size)
  if (!size) throw new TypeError('Invalid rating image dimensions.')
  if (badge.source === 'custom' && badge.customImageDataUrl === change.url &&
      normalizedProjectValueMatches(size, badge.customImageSize)) return badge
  const fields = toJsonValue({ source: 'custom', customImageDataUrl: change.url, customImageSize: size },
    'project.ratingBadge', false, new WeakSet(), 0, new ProjectArtworkCapture(), badge)
  if (fields === OMIT_VALUE || !isJsonObject(fields)) throw new TypeError('Invalid rating image fields.')
  return replaceArtworkRecordFields(badge, deepFreezeJson(fields) as Partial<DiscBadge>)
}

function capturedRatingLayout(previous: Readonly<RatingBadgeLayout>, proposed: RatingBadgeLayout) {
  const layout = readDiscPointLayout(proposed)
  if (!layout || typeof layout.enabled !== 'boolean') throw new TypeError('Invalid rating placement.')
  return normalizedProjectValueMatches(previous, layout) ? previous : sortedFrozen({ ...layout, enabled: layout.enabled })
}

export function replaceCapturedDiscRating(project: CommittedDiscProject, edit: DiscPrimaryRatingEdit | DiscRatingAppearanceEdit) {
  const badge = project.ratingBadge
  if (!isCommittedDiscProject(project) || !badge?.layout || !badge.uskBadge?.layout ||
      typeof edit.completeSlot !== 'boolean') throw new TypeError('Invalid rating edit.')
  let metadata = project.metadata
  let appearance = badge
  if (edit.kind === 'primary-rating') {
    if (!['none', 'ESRB', 'PEGI', 'USK', 'custom'].includes(edit.system) || typeof edit.value !== 'string') {
      throw new TypeError('Invalid primary rating.')
    }
    const before = metadata ?? normalizeProjectMetadata(undefined, project.title, project.game.selectedSteamGame?.appId)
    if (before.ratingSystem !== edit.system || before.ratingValue !== edit.value) {
      metadata = sortedFrozen({ ...before, ratingSystem: edit.system, ratingValue: edit.value })
    }
  } else {
    appearance = captureRatingAppearance(badge, edit.change)
    if (edit.change.kind !== 'upload' && edit.layout.enabled !== badge.layout.enabled ||
        edit.change.kind === 'upload' && !edit.layout.enabled ||
        (edit.change.kind === 'clear' || edit.change.kind === 'usk-layout') && edit.completeSlot) {
      throw new TypeError('Invalid companion to rating appearance.')
    }
  }
  const layout = capturedRatingLayout(badge.layout, edit.layout)
  const uskLayout = capturedRatingLayout(badge.uskBadge.layout, edit.uskLayout)
  if (uskLayout.enabled !== badge.uskBadge.layout.enabled && (edit.kind !== 'rating-appearance' || edit.change.kind !== 'usk-layout')) {
    throw new TypeError('Only the supplemental layout control may toggle the additional USK badge.')
  }
  const uskBadge = uskLayout === badge.uskBadge.layout ? badge.uskBadge : sortedFrozen({ ...badge.uskBadge, layout: uskLayout })
  const ratingBadge = layout === badge.layout && uskBadge === badge.uskBadge ? appearance :
    replaceArtworkRecordFields(appearance, { layout, uskBadge })
  if (edit.completeSlot && (!layout.enabled || !metadata || metadata.ratingSystem === 'none')) throw new TypeError('A hidden rating cannot complete its guided slot.')
  const editor = edit.completeSlot ? completeCapturedDiscSlot(project.editor, DISC_GUIDED_COMPLETION_SLOT_IDS.ratingBadge) : project.editor
  if (metadata === project.metadata && ratingBadge === badge && editor === project.editor) return project
  const next = sortedFrozen({ ...project, ratingBadge, ...(metadata && { metadata }), ...(editor && { editor }) })
  discRemainders.set(next, {})
  return next
}

export type DiscTextVisibilityEdit = Readonly<{
  kind: 'text-visibility'
  key: DiscTextKey
  enabled: boolean
  fittedLayout?: DiscTextLayout
  completeSlot: boolean
}>

export type DiscTextContentEdit = Readonly<{
  kind: 'text-content'
  key: DiscTextKey
  value: string
  source?: 'manual' | 'metadata'
  html: string | null
  fittedLayout?: DiscTextLayout
  completeSlot: boolean
}>

export type DiscTextAppearanceEdit = Readonly<{
  kind: 'text-appearance'
  alignBannerToArc?: true
  key: DiscTextKey
  fittedLayout: DiscTextLayout
  style?: DiscTextStyle
}>

type SavedDiscText = NonNullable<SavedDiscProject['discText']>

function captureDiscTextContentFields(text: CommittedDiscProject['discText'], edit: DiscTextContentEdit): SavedDiscText {
  const { key, value, source, html } = edit
  if (typeof value !== 'string' || (html !== null && typeof html !== 'string') ||
      (key === 'customNote' ? source !== undefined : source !== 'manual' && source !== 'metadata')) {
    throw new TypeError('Invalid Disc text content.')
  }
  const changes: SavedDiscText = {}
  if (key === 'title') {
    if ((text?.titleValue ?? '') !== value) changes.titleValue = value
  } else if (text?.values?.[key] !== value) {
    changes.values = sortedFrozen({ ...text?.values, [key]: value })
  }
  if (key !== 'customNote' && source !== undefined && text?.valueSources?.[key] !== source) {
    changes.valueSources = sortedFrozen({ ...text?.valueSources, [key]: source })
  }
  if ((text?.htmlSources?.[key] ?? null) !== html) {
    const sources = { ...text?.htmlSources }
    if (html === null) delete sources[key]
    else sources[key] = html
    changes.htmlSources = sortedFrozen(sources)
  }
  // A legacy Markdown source would otherwise restore formatting on the next Open.
  if (html === null && text?.markdownSources?.[key] !== undefined) {
    const markdown = { ...text.markdownSources }
    delete markdown[key]
    changes.markdownSources = sortedFrozen(markdown)
  }
  return changes
}

/** Only the named text, its fitted geometry and its guided slot can change. */
export function replaceCapturedDiscPrintedText(project: CommittedDiscProject, edit: DiscTextVisibilityEdit | DiscTextContentEdit | DiscTextAppearanceEdit) {
  const { key } = edit
  const completeSlot = edit.kind === 'text-appearance' ? false : edit.completeSlot
  if (!isCommittedDiscProject(project) || !Object.hasOwn(DEFAULT_DISC_TEXT_SETTINGS, key) ||
      typeof completeSlot !== 'boolean') throw new TypeError('Invalid Disc text edit.')
  const text = project.discText
  const enabled = text?.settings?.[key] ?? DEFAULT_DISC_TEXT_SETTINGS[key]
  const changes = edit.kind === 'text-content' ? captureDiscTextContentFields(text, edit) : {}
  if (edit.kind === 'text-appearance') {
    if (edit.fittedLayout === undefined) throw new TypeError('Missing text placement.')
    if (edit.style !== undefined) {
      const fields = toJsonValue(edit.style, 'project.discText.style')
      if (fields === OMIT_VALUE || !isJsonObject(fields)) throw new TypeError('Invalid text style.')
      const style = normalizeDiscTextStyle(key, fields)
      if (!normalizedProjectValueMatches(fields, style)) throw new TypeError('Invalid text style.')
      if (!normalizedProjectValueMatches(text?.styles?.[key], style)) changes.styles = sortedFrozen({ ...text?.styles, [key]: sortedFrozen(style) })
    }
  }
  if (edit.kind === 'text-visibility') {
    if (typeof edit.enabled !== 'boolean' || (edit.fittedLayout !== undefined &&
        !(key === 'copyright' || key === 'title' && edit.enabled))) throw new TypeError('Invalid Disc text visibility.')
    if (enabled !== edit.enabled) changes.settings = sortedFrozen({ ...text?.settings, [key]: edit.enabled })
  }
  if (edit.fittedLayout !== undefined) {
    const patch = readDiscTextLayoutPatch(edit.fittedLayout)
    if (!patch) throw new TypeError('Invalid fitted text layout.')
    const fitted = sortedFrozen({ ...text?.layout?.[key], ...patch })
    if (!normalizedProjectValueMatches(text?.layout?.[key], fitted)) changes.layout = sortedFrozen({ ...text?.layout, [key]: fitted })
  }
  let editor = project.editor
  if (completeSlot) {
    const slot = key === 'title' ? DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle :
      key === 'copyright' ? DISC_GUIDED_COMPLETION_SLOT_IDS.legalText : undefined
    if (!slot || !(edit.kind === 'text-visibility' ? edit.enabled : enabled)) throw new TypeError('This text cannot complete a guided slot.')
    editor = completeCapturedDiscSlot(editor, slot)
  }
  const discText = Object.keys(changes).length ? sortedFrozen({ ...text, ...changes }) : text
  // Only an explicit arc choice may move the banner. Preserve all other placements.
  if (edit.kind === 'text-appearance' && edit.alignBannerToArc && key === 'copyright' &&
      edit.fittedLayout.mode === 'curved' && project.steamBackupLogo.placement === edit.fittedLayout.arcSide) {
    project = flipCapturedDiscBanner(project, edit.fittedLayout.arcSide === 'top' ? 'bottom' : 'top')
  }
  if (discText === text && editor === project.editor) return project
  const next = sortedFrozen({ ...project, ...(discText && { discText }), ...(editor && { editor }) })
  discRemainders.set(next, {})
  return next
}

export type DiscGameTextFieldEdit = Readonly<{
  kind: 'game-text-field'
  field: keyof ProjectMetadata
  value: string
  textLayout?: DiscTextLayout
  completeSlot: boolean
}>

/** A Game text edit touches its field, its bound layout and the guided text slot. */
export function replaceCapturedDiscGameTextField(project: CommittedDiscProject, edit: DiscGameTextFieldEdit) {
  const { field, value, completeSlot } = edit
  if (!isCommittedDiscProject(project) || !metadataKeys.has(field) || field === 'ratingValue' || field === 'ratingSystem' ||
      typeof value !== 'string' || typeof completeSlot !== 'boolean') throw new TypeError('Invalid Disc Game text field.')
  const before = project.metadata ?? normalizeProjectMetadata(undefined, project.title, project.game.selectedSteamGame?.appId)
  const metadata = before[field] === value ? project.metadata : sortedFrozen({ ...before, [field]: value })
  const title = field === 'title' ? value : project.title
  const game = field === 'title' && project.game.manualTitle !== value
    ? sortedFrozen({ ...project.game, manualTitle: value }) : project.game
  let discText = project.discText
  if (edit.textLayout !== undefined) {
    const [key] = getDiscTextKeysForProjectMetadataField(field)
    const current = key && discText?.layout?.[key]
    const patch = readDiscTextLayoutPatch(edit.textLayout)
    if (!key || !current || discText?.valueSources?.[key] === 'manual' || !patch) throw new TypeError('Invalid bound text layout.')
    const layout = sortedFrozen({ ...current, ...patch })
    if (!normalizedProjectValueMatches(current, layout)) {
      discText = sortedFrozen({ ...discText, layout: sortedFrozen({ ...discText?.layout, [key]: layout }) })
    }
  }
  let editor = project.editor
  if (completeSlot) {
    const slot = field === 'title' ? DISC_GUIDED_COMPLETION_SLOT_IDS.gameTitle :
      field === 'copyrightText' ? DISC_GUIDED_COMPLETION_SLOT_IDS.legalText : null
    if (!slot) throw new TypeError('This Game field has no guided text slot.')
    editor = completeCapturedDiscSlot(editor, slot)
  }
  if (metadata === project.metadata && title === project.title && game === project.game &&
      discText === project.discText && editor === project.editor) return project
  const next = sortedFrozen({ ...project, title, game, ...(metadata && { metadata }), ...(discText && { discText }), ...(editor && { editor }) })
  discRemainders.set(next, {})
  return next
}

export type DiscMetadataSuggestionsEdit = Readonly<{
  kind: 'metadata-suggestions'
  rating?: Omit<DiscPrimaryRatingEdit, 'kind'>
  legal?: Readonly<{ text: string; layout: DiscTextLayout; completeSlot: boolean }>
}>

/** Accept the selected candidates together. Manual text and rich sources remain available. */
export function replaceCapturedDiscMetadataSuggestions(project: CommittedDiscProject, edit: DiscMetadataSuggestionsEdit) {
  if (!edit.legal && !edit.rating) throw new TypeError('Empty Disc suggestion.')
  let next = edit.rating ? replaceCapturedDiscRating(project, { ...edit.rating, kind: 'primary-rating' }) : project
  if (!edit.legal) return next
  const { text, layout, completeSlot } = edit.legal
  if (typeof text !== 'string' || !text.trim() || layout?.mode !== 'curved') throw new TypeError('Invalid legal suggestion.')
  next = replaceCapturedDiscGameTextField(next, { kind: 'game-text-field', field: 'copyrightText', value: text, completeSlot: false })
  next = replaceCapturedDiscPrintedText(next, { kind: 'text-visibility', key: 'copyright', enabled: true, fittedLayout: layout, completeSlot })
  if (next.discText?.valueSources?.copyright === 'metadata') return next
  const valueSources = sortedFrozen({ ...next.discText?.valueSources, copyright: 'metadata' as const })
  const result = sortedFrozen({ ...next, discText: sortedFrozen({ ...next.discText, valueSources }) })
  discRemainders.set(result, {})
  return result
}

export type DiscSettingEdit =
  | Readonly<{ kind: 'export-guide'; guide: ExportGuideKey; checked: boolean }>
  | DiscBannerEdit
  | DiscNumberArtworkEdit

export function replaceCapturedDiscSetting(project: CommittedDiscProject, edit: DiscSettingEdit) {
  if (!isCommittedDiscProject(project)) throw new TypeError('A captured Disc project is required.')
  let next: CommittedDiscProject
  if (edit.kind === 'export-guide') {
    if (!Object.hasOwn(DEFAULT_EXPORT_GUIDES, edit.guide) || typeof edit.checked !== 'boolean') {
      throw new TypeError('Invalid Disc export guide edit.')
    }
    const current = readDiscExportGuides(project.export)
    if (current[edit.guide] === edit.checked) return project
    const guides = sortedFrozen(setExportGuideSelection(current, edit.guide, edit.checked))
    next = sortedFrozen({ ...project, export: sortedFrozen({ ...project.export, guides }) })
  } else if (edit.kind === 'number-mode' || edit.kind === 'number-badge-set') {
    const artwork = editDiscNumberArtwork(project.discNumberArtwork, edit)
    if (artwork === project.discNumberArtwork || artwork === undefined) return project
    next = sortedFrozen({ ...project, discNumberArtwork: sortedFrozen(artwork) })
  } else {
    const banner = project.steamBackupLogo
    const changes = editDiscBanner(banner, edit)
    if (!changes) return project
    const fields = toJsonValue(changes, 'project.steamBackupLogo', false, new WeakSet(), 0, new ProjectArtworkCapture(), banner)
    if (fields === OMIT_VALUE || !isJsonObject(fields)) throw new TypeError('Invalid Disc banner fields.')
    if (Object.keys(fields).every(key => sameJsonValue(fields[key]!, Reflect.get(banner, key) as JsonValue))) return project
    const updated = replaceArtworkRecordFields(banner, deepFreezeJson(fields) as Partial<DiscBanner>)
    next = sortedFrozen({ ...project, steamBackupLogo: updated })
  }
  // The remainder identity includes these settings for exact dirty comparison.
  discRemainders.set(next, {})
  return next
}

/** Scoped fast path: geometry changes reuse the existing owned asset handle. */
export function replaceCapturedDiscBackground(
  project: CommittedDiscProject,
  background: CommittedDiscBackground,
): CommittedDiscProject {
  const remainder = discRemainders.get(project)
  if (!remainder) throw new TypeError('A captured Disc project is required.')
  const current = project.background
  const { x, y } = background.offset
  if (!Number.isFinite(background.scale) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      (background.enabled !== undefined && typeof background.enabled !== 'boolean') ||
      !isDiscBackgroundAsset(background.asset)) {
    throw new TypeError('Invalid Disc background fields.')
  }
  function captureChangedMetadata<T>(candidate: T, previous: T, path: string): T {
    if (candidate === previous) return previous
    const normalized = toJsonValue(candidate ?? null, path) as JsonValue
    if (previous !== undefined && sameJsonValue(previous as JsonValue, normalized)) return previous
    return deepFreezeJson(normalized) as T
  }
  const imageSize = captureChangedMetadata(background.imageSize, current.imageSize, 'background.imageSize')
  const imageSource = captureChangedMetadata(background.imageSource, current.imageSource, 'background.imageSource')
  const updatedBackground: CommittedDiscBackground = {
    ...current,
    ...(background.enabled === undefined ? {} : { enabled: background.enabled }),
    scale: background.scale,
    offset: background.offset === current.offset ? current.offset :
      captureBackgroundOffset(background.offset),
    asset: reuseDiscBackgroundAsset(background.asset, current.asset),
    ...(imageSource === undefined ? {} : { imageSource }),
    ...(imageSize === undefined ? {} : { imageSize }),
  }
  if (committedDiscBackgroundsAreExactlyEqual(current, updatedBackground)) return project
  // Keep the captured snapshot's canonical key order even when upgrading an
  // older input which lacked one of these optional fields.
  const nextBackground = sortedFrozen(updatedBackground)
  const next = Object.freeze({ ...project, background: nextBackground })
  discRemainders.set(next, remainder)
  return next
}
