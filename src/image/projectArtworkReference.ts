/** Encoded source ownership for accepted project state. Lifetime is the union
 * of the current document, history, and pinned operations holding this handle.
 * This is not raster validation; the import and package boundaries still own it.
 */
export class ProjectArtworkReference {
  static readonly #properties = new WeakMap<object, Map<string, ProjectArtworkReference>>()
  readonly #source: string

  constructor(source: string) {
    this.#source = source
    Object.freeze(this)
  }

  static read(reference: ProjectArtworkReference): string {
    return reference.#source
  }

  static reuse(source: string, options: readonly (ProjectArtworkReference | null | undefined)[]) {
    return options.find(reference => reference && reference.#source === source) ??
      new ProjectArtworkReference(source)
  }

  static same(a: ProjectArtworkReference | null | undefined, b: ProjectArtworkReference | null | undefined): boolean {
    return a === b || (!!a && !!b && a.#source === b.#source)
  }

  get encodedLength() { return this.#source.length }

  static forProperty(record: object, key: string) {
    return ProjectArtworkReference.#properties.get(record)?.get(key)
  }

  static defineProperty(record: object, key: string, reference: ProjectArtworkReference) {
    Object.defineProperty(record, key, {
      enumerable: true,
      configurable: false,
      get: () => ProjectArtworkReference.read(reference),
    })
    let sources = ProjectArtworkReference.#properties.get(record)
    if (!sources) {
      sources = new Map()
      ProjectArtworkReference.#properties.set(record, sources)
    }
    sources.set(key, reference)
  }
}
