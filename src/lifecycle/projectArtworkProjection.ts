import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'

// Closed saved-field paths, matching the v1 package owners. Disc Background
// already has a separate typed owner. No user-authored text is inspected.
const discSourcePaths = [
  /^project\.steamBackupLogo\.lockupImageDataUrl$/,
  /^project\.logoAssets\.(developer|publisher)LogoDataUrl$/,
  /^project\.logoAssets\.additional(Developer|Publisher)Logos\[\d+\]\.imageDataUrl$/,
  /^project\.titleArtwork(\.defaultSteamLogo)?\.imageDataUrl$/,
  /^project\.additionalArtwork\.elements\[\d+\]\.imageDataUrl$/,
  /^project\.(ratingBadge|mediaMark)\.customImageDataUrl$/,
  /^project\.platformMarks\.assets\.(pc|windows|linux|steamDeck|macos)\.customImageDataUrl$/,
  /^project\.technicalMarks\.assets\.(audio|surround|codec|middleware|technology)\.customImageDataUrl$/,
  /^project\.technicalMarks\.additionalAssets\.(audio|surround|codec|middleware|technology)\[\d+\]\.customImageDataUrl$/,
]
const caseSourcePath = /^project\.caseInsert\.(templates\.(cover|tray)|spine\.(left|right))\.(steamBanner\.lockupImageDataUrl|(background|titleArtwork(\.defaultSteamLogo)?|(?:artwork|logo|mark)Slots\[\d+\])\.imageDataUrl)$/

export function isProjectArtworkSourcePath(path: string) {
  return caseSourcePath.test(path) || discSourcePaths.some(pattern => pattern.test(path))
}

/** Operation-local deduplication. Nothing indexes encoded source strings or
 * keeps removed artwork alive after its last revision is released. */
export class ProjectArtworkCapture {
  // Bound the amount of speculative equality work on many unequal, same-size
  // assets. Same-role reuse and package-v1 exact dedup remain independent.
  static readonly #maxBucketLength = 8
  readonly #byLength = new Map<number, ProjectArtworkReference[]>()

  retain(reference: ProjectArtworkReference) {
    const length = reference.encodedLength
    const bucket = this.#byLength.get(length)
    if (!bucket) this.#byLength.set(length, [reference])
    else if (bucket.length < ProjectArtworkCapture.#maxBucketLength && !bucket.includes(reference)) bucket.push(reference)
    return reference
  }

  capture(source: string, previous?: ProjectArtworkReference) {
    if (previous && ProjectArtworkReference.read(previous) === source) return this.retain(previous)
    return this.retain(ProjectArtworkReference.reuse(source, this.#byLength.get(source.length) ?? []))
  }
}
