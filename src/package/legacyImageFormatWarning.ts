import type { SavedProject } from '../project/projectTypes.ts'
import { isSupportedImportedImageMime } from '../image/importedImagePolicy.ts'
import { locateProjectPackageCaptures } from './projectPackageCapturePlan.ts'

/** Compatibility notice, not a new legacy decoder or a mutation/rejection rule. */
export function legacyImageFormatWarning(project: SavedProject): string {
  const unsupported = locateProjectPackageCaptures(project).some(({ capture, container, key }) => {
    if (capture.decision.kind !== 'project-owned-data-url') return false
    const value = (container as Record<string, unknown> | undefined)?.[key]
    if (typeof value !== 'string') return false
    // A match against the entire URL can pin its payload as the engine's last
    // RegExp input after the project closes. Only the media type is needed.
    const start = 'data:'.length
    let end = start
    while (end < value.length && value[end] !== ';' && value[end] !== ',') end++
    return !isSupportedImportedImageMime(value.slice(start, end))
  })
  return unsupported
    ? ' This legacy project contains SVG or another image format that cannot be saved as .sbls. Replace those images with PNG, JPEG, WebP, GIF, or BMP before saving. The original legacy file is preserved.'
    : ''
}
