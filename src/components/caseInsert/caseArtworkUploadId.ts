import type { CaseQuickSurface } from '../../editor/previewQuickActions'

export function caseArtworkUploadId(surface: CaseQuickSurface, id: string, index: number) {
  const prefix = surface === 'left' || surface === 'right'
    ? surface + '-spine-artwork' : surface + '-artworkSlots'
  return prefix + '-' + id + '-' + (index + 1) + '-upload'
}
