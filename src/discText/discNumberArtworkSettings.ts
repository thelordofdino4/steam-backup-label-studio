import type { ProjectDiscNumberArtwork } from '../project/projectTypes.ts'

export type DiscNumberArtworkMode = ProjectDiscNumberArtwork['mode']
export type DiscNumberBadgeSet = ProjectDiscNumberArtwork['badgeSet']

export function createDefaultProjectDiscNumberArtwork(): ProjectDiscNumberArtwork {
  return {
    mode: 'text',
    badgeSet: 'starterRing',
  }
}

export function normalizeProjectDiscNumberArtwork(
  discNumberArtwork: Partial<ProjectDiscNumberArtwork> | undefined,
): ProjectDiscNumberArtwork {
  return {
    mode: discNumberArtwork?.mode === 'badge' ? 'badge' : 'text',
    badgeSet:
      discNumberArtwork?.badgeSet === 'starterRing'
        ? 'starterRing'
        : 'starterRing',
  }
}

export function updateDiscNumberArtworkMode(
  discNumberArtwork: ProjectDiscNumberArtwork,
  mode: DiscNumberArtworkMode,
): ProjectDiscNumberArtwork {
  return {
    ...discNumberArtwork,
    mode,
  }
}

export function updateDiscNumberArtworkBadgeSet(
  discNumberArtwork: ProjectDiscNumberArtwork,
  badgeSet: DiscNumberBadgeSet,
): ProjectDiscNumberArtwork {
  return {
    ...discNumberArtwork,
    badgeSet,
  }
}

export type DiscNumberArtworkEdit =
  | Readonly<{ kind: 'number-mode'; mode: DiscNumberArtworkMode }>
  | Readonly<{ kind: 'number-badge-set'; badgeSet: DiscNumberBadgeSet }>

/** Apply one control to a possibly partial legacy value. Preserve unknown
 * saved keys and the original object when the effective setting is unchanged. */
export function editDiscNumberArtwork(saved: Partial<ProjectDiscNumberArtwork> | undefined, edit: DiscNumberArtworkEdit) {
  const current = normalizeProjectDiscNumberArtwork(saved)
  if (edit.kind === 'number-mode' && (edit.mode === 'text' || edit.mode === 'badge')) {
    return current.mode === edit.mode ? saved : { ...saved, ...updateDiscNumberArtworkMode(current, edit.mode) }
  }
  if (edit.kind === 'number-badge-set' && edit.badgeSet === 'starterRing') {
    return current.badgeSet === edit.badgeSet ? saved : { ...saved, ...updateDiscNumberArtworkBadgeSet(current, edit.badgeSet) }
  }
  throw new TypeError('Invalid Disc number artwork edit.')
}
