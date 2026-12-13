import { isCapturedCaseProject, type NormalizedCaseInsertProject, type DeepReadonly } from '../lifecycle/canonicalProject.ts'
import {
  createCaseInsertPresetDeterministicIdentityDigest,
} from '../presets/caseInsertPresetDeterministicIdentity.ts'
import type { ProjectJewelCaseState } from '../project/projectTypes.ts'
import { normalizeCaseInsertTemplateType, normalizeJewelCaseExportSettings, normalizeProjectJewelCaseState } from './normalization.ts'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { isProjectArtworkSourcePath } from '../lifecycle/projectArtworkProjection.ts'
import { createCaseInsertPresetIdentityDigest } from '../presets/caseInsertPresetIdentityDigest.ts'

const validatedFrozenAggregates = new WeakMap<object, Extract<CaseInsertPresetAggregateContentValidationResult, { ok: true }>>()
// Keys come only from lifecycle-owned, deeply frozen project snapshots which
// have passed the complete normalized-aggregate check. A caller-frozen value
// cannot certify its children. Weak keys do not retain removed project state.
type Section<Key extends 'templates' | 'spine'> = {
  normalized: DeepReadonly<ProjectJewelCaseState[Key]>
  identityInput: unknown
}
const validatedTemplates = new WeakMap<object, Section<'templates'>>()
const validatedSpines = new WeakMap<object, Section<'spine'>>()
// Keep the 512-square encoded control inline. The 1400-square fixture spends
// a measurable part of first adoption hashing its 7.84 million character source.
const LARGE_OPEN_SOURCE_LENGTH = 2 * 1024 * 1024
const sourceDigests = new WeakMap<ProjectArtworkReference, string>()

export const CASE_INSERT_PRESET_AGGREGATE_CONTENT_IDENTITY_PREFIX =
  'case:preset-aggregate-content:v2:' as const

export type CaseInsertPresetAggregateContentIdentity =
  `${typeof CASE_INSERT_PRESET_AGGREGATE_CONTENT_IDENTITY_PREFIX}${string}`

export type CaseInsertPresetAggregateContentValidationFailure = Readonly<{
  ok: false
  status:
    | 'invalid-aggregate-snapshot'
    | 'unsupported-aggregate-snapshot-version'
  code: string
}>

export type CaseInsertPresetAggregateContentValidationResult =
  | Readonly<{
      ok: true
      status: 'validated'
      aggregate: DeepReadonly<ProjectJewelCaseState>
      aggregateContentIdentity: CaseInsertPresetAggregateContentIdentity
    }>
  | CaseInsertPresetAggregateContentValidationFailure

type PlainValue = null | boolean | number | string | PlainValue[] | PlainRecord
type PlainRecord = { [key: string]: PlainValue }

type PlainCloneResult =
  | Readonly<{ ok: true; value: PlainValue }>
  | Readonly<{ ok: false; code: string }>

const CASE_INSERT_PRESET_AGGREGATE_MAX_DEPTH = 256

function clonePlainInput(value: unknown): PlainCloneResult {
  const ancestors = new WeakSet<object>()

  function clone(current: unknown, depth: number): PlainCloneResult {
    if (depth > CASE_INSERT_PRESET_AGGREGATE_MAX_DEPTH) {
      return { ok: false, code: 'maximum-depth-exceeded' }
    }
    if (current === null || typeof current === 'string' ||
        typeof current === 'boolean') {
      return { ok: true, value: current }
    }
    if (typeof current === 'number') {
      return Number.isFinite(current)
        ? { ok: true, value: current }
        : { ok: false, code: 'non-finite-number' }
    }
    if (typeof current !== 'object') {
      return { ok: false, code: 'non-plain-value' }
    }
    if (ancestors.has(current)) {
      return { ok: false, code: 'cyclic-input' }
    }
    ancestors.add(current)

    let prototype: object | null
    let isArray: boolean
    let descriptors: PropertyDescriptorMap
    let keys: (string | symbol)[]
    try {
      prototype = Object.getPrototypeOf(current) as object | null
      descriptors = Object.getOwnPropertyDescriptors(current)
      keys = Reflect.ownKeys(descriptors)
      isArray = Array.isArray(current)
    } catch {
      return { ok: false, code: 'input-introspection-failed' }
    }

    if (isArray) {
      if (prototype !== Array.prototype ||
          keys.some((key) => typeof key !== 'string' ||
            (key !== 'length' && !/^(0|[1-9][0-9]*)$/.test(key)))) {
        return { ok: false, code: 'array-shape-invalid' }
      }
      const lengthDescriptor = descriptors.length
      if (!lengthDescriptor || !('value' in lengthDescriptor) ||
          !Number.isSafeInteger(lengthDescriptor.value) ||
          lengthDescriptor.value < 0) {
        return { ok: false, code: 'array-length-invalid' }
      }
      const indexKeys = keys.filter((key) => key !== 'length')
      if (indexKeys.length !== lengthDescriptor.value ||
          indexKeys.some((key) => {
            if (typeof key !== 'string') return true
            const index = Number(key)
            return !Number.isSafeInteger(index) || index < 0 ||
              index >= lengthDescriptor.value || String(index) !== key
          })) {
        return { ok: false, code: 'array-shape-invalid' }
      }
      const result: PlainValue[] = []
      for (let index = 0; index < lengthDescriptor.value; index += 1) {
        const descriptor = descriptors[String(index)]
        if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
          return { ok: false, code: 'sparse-or-accessor-array' }
        }
        const child = clone(descriptor.value, depth + 1)
        if (!child.ok) return child
        result.push(child.value)
      }
      ancestors.delete(current)
      return { ok: true, value: result }
    }

    if (prototype !== Object.prototype && prototype !== null) {
      return { ok: false, code: 'record-prototype-unsupported' }
    }
    if (keys.some((key) => typeof key !== 'string')) {
      return { ok: false, code: 'symbol-key-unsupported' }
    }
    const result: PlainRecord = {}
    for (const key of keys as string[]) {
      const descriptor = descriptors[key]
      const reference = ProjectArtworkReference.forProperty(current, key)
      if (!descriptor || (!('value' in descriptor) && !reference) || !descriptor.enumerable) {
        return { ok: false, code: 'record-accessor-unsupported' }
      }
      const child = clone(reference ? ProjectArtworkReference.read(reference) : descriptor.value, depth + 1)
      if (!child.ok) return child
      if (reference) {
        ProjectArtworkReference.defineProperty(result, key, reference)
        continue
      }
      Object.defineProperty(result, key, {
        value: child.value,
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
    ancestors.delete(current)
    return { ok: true, value: result }
  }

  return clone(value, 0)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameValue(value, right[index]))
  }
  if (!isRecord(left) || !isRecord(right)) return false
  const leftKeys = Object.keys(left).sort()
  const rightKeys = Object.keys(right).sort()
  return leftKeys.length === rightKeys.length && leftKeys.every((key, index) =>
    key === rightKeys[index] && sameValue(left[key], right[key]))
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return value
  seen.add(value)
  for (const child of Object.values(value as Record<string, unknown>)) {
    deepFreeze(child, seen)
  }
  return Object.freeze(value)
}

function failure(code: string): CaseInsertPresetAggregateContentValidationFailure {
  return Object.freeze({
    ok: false,
    status: 'invalid-aggregate-snapshot',
    code,
  })
}

/** Prepare expensive encoded-source hashes while Open is still staging. Only
 * immutable lifecycle handles are keys. The synchronous validator also works
 * without a worker and still checks the complete aggregate at adoption. */
export async function prepareCaseOpenArtworkDigests(project: NormalizedCaseInsertProject) {
  if (typeof Worker !== 'function' || !isCapturedCaseProject(project)) return
  const sources = new Set<ProjectArtworkReference>()
  function collect(record: object) {
    for (const key of Object.keys(record)) {
      const reference = ProjectArtworkReference.forProperty(record, key)
      if (reference) {
        if (reference.encodedLength >= LARGE_OPEN_SOURCE_LENGTH && !sourceDigests.has(reference)) sources.add(reference)
      } else {
        const child: unknown = Reflect.get(record, key)
        if (child && typeof child === 'object') collect(child)
      }
    }
  }
  collect(project.caseInsert)
  if (!sources.size) return

  let worker: Worker | undefined
  try {
    const reader = new Worker(new URL('../presets/caseInsertPresetIdentityDigest.worker.ts', import.meta.url), { type: 'module' })
    worker = reader
    for (const reference of sources) {
      // Submit just one string at a time. The worker uses the same fixed-size
      // UTF-8 chunks as the validation path, including for legacy source text.
      const digest = await new Promise<string>((resolve, reject) => {
        reader.onmessage = (event: MessageEvent<string>) => resolve(event.data)
        reader.onerror = reader.onmessageerror = () => reject(new Error('Artwork identity worker unavailable'))
        reader.postMessage(ProjectArtworkReference.read(reference))
      })
      sourceDigests.set(reference, digest)
    }
  } catch {
    // Unavailable workers leave the lazy synchronous identity path intact.
  } finally {
    worker?.terminate()
  }
}

/** Assignment identities are reconstructed at Open, not persisted. Version 2
 * hashes each exact registered source once per live reference, then hashes the
 * canonical aggregate with compact typed source digests at those same paths. */
function projectAggregateIdentity(value: unknown, source: unknown, path: string): unknown {
  if (Array.isArray(value)) {
    return value.map((entry, index) => projectAggregateIdentity(
      entry, Array.isArray(source) ? source[index] : undefined, `${path}[${index}]`,
    ))
  }
  if (!isRecord(value)) return value
  const prior = isRecord(source) ? source : undefined
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
    const childPath = `${path}.${key.replace(/[.[\]\\]/g, '\\$&')}`
    if (typeof entry === 'string' && isProjectArtworkSourcePath(childPath)) {
      const reference = prior ? ProjectArtworkReference.forProperty(prior, key) : undefined
      let digest = reference ? sourceDigests.get(reference) : undefined
      if (digest === undefined) {
        digest = createCaseInsertPresetIdentityDigest(entry)
        if (reference) sourceDigests.set(reference, digest)
      }
      return [key, ['encoded-source-sha256', entry.length, digest]]
    }
    return [key, projectAggregateIdentity(entry, prior?.[key], childPath)]
  }))
}

function digestAggregate(input: unknown): CaseInsertPresetAggregateContentIdentity {
  return `${CASE_INSERT_PRESET_AGGREGATE_CONTENT_IDENTITY_PREFIX}${createCaseInsertPresetDeterministicIdentityDigest(input)}`
}

/** An ordinary Case setting edit can keep both previously validated sections.
 * Reuse their normalized values and compact digest inputs without reading the
 * artwork or normalizing the editor surfaces a second time. */
export function validateCapturedCasePresetAggregate(project: NormalizedCaseInsertProject): CaseInsertPresetAggregateContentValidationResult {
  if (!isCapturedCaseProject(project)) return failure('unsupported-captured-project')
  const value = project.caseInsert
  const cached = validatedFrozenAggregates.get(value)
  if (cached) return cached
  const templates = validatedTemplates.get(value.templates)
  const spine = validatedSpines.get(value.spine)
  if (!templates || !spine) return validateAggregate(value, value)
  const settings = normalizeJewelCaseExportSettings(value.export)
  if (Object.keys(value).length !== 4 || value.templateType !== normalizeCaseInsertTemplateType(value.templateType) ||
      !sameValue(value.export, settings)) return failure('aggregate-not-complete-normalized-case-state')
  const aggregate = Object.freeze({
    templateType: value.templateType, templates: templates.normalized, spine: spine.normalized, export: deepFreeze(settings),
  })
  const validated = Object.freeze({
    ok: true as const, status: 'validated' as const, aggregate,
    aggregateContentIdentity: digestAggregate({ ...aggregate, templates: templates.identityInput, spine: spine.identityInput }),
  })
  validatedFrozenAggregates.set(aggregate, validated)
  validatedFrozenAggregates.set(value, validated)
  return validated
}

export function validateCaseInsertPresetAggregateContent(value: unknown): CaseInsertPresetAggregateContentValidationResult {
  return validateAggregate(value)
}

function validateAggregate(value: unknown, captured?: NormalizedCaseInsertProject['caseInsert']): CaseInsertPresetAggregateContentValidationResult {
  if (isRecord(value)) {
    const cached = validatedFrozenAggregates.get(value)
    if (cached) return cached
  }
  const cloned = clonePlainInput(value)
  if (!cloned.ok || !isRecord(cloned.value)) {
    return failure(cloned.ok ? 'aggregate-root-invalid' : cloned.code)
  }

  let normalized: ProjectJewelCaseState
  try {
    normalized = normalizeProjectJewelCaseState(cloned.value)
  } catch {
    return failure('aggregate-normalization-failed')
  }
  if (!sameValue(cloned.value, normalized)) {
    return failure('aggregate-not-complete-normalized-case-state')
  }

  let aggregateContentIdentity: CaseInsertPresetAggregateContentIdentity
  let identityInput
  try {
    identityInput = projectAggregateIdentity(normalized, cloned.value, 'project.caseInsert')
    aggregateContentIdentity = digestAggregate(identityInput)
  } catch {
    return failure('aggregate-identity-unavailable')
  }

  const validated = deepFreeze({
    ok: true,
    status: 'validated' as const,
    aggregate: normalized,
    aggregateContentIdentity,
  } as const)
  // Ordinary validation memoizes only its detached, deeply frozen result.
  // The captured path may additionally reuse the owner's immutable source.
  validatedFrozenAggregates.set(validated.aggregate, validated)
  if (captured && isRecord(identityInput)) {
    validatedTemplates.set(captured.templates, { normalized: validated.aggregate.templates, identityInput: identityInput.templates })
    validatedSpines.set(captured.spine, { normalized: validated.aggregate.spine, identityInput: identityInput.spine })
    validatedFrozenAggregates.set(captured, validated)
  }
  return validated
}

export function isCaseInsertPresetAggregateContentIdentity(
  value: unknown,
): value is CaseInsertPresetAggregateContentIdentity {
  return typeof value === 'string' && value.startsWith(
    CASE_INSERT_PRESET_AGGREGATE_CONTENT_IDENTITY_PREFIX,
  ) && /^[0-9a-f]{64}$/.test(value.slice(CASE_INSERT_PRESET_AGGREGATE_CONTENT_IDENTITY_PREFIX.length))
}
