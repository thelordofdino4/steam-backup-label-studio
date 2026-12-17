import { DISC_TEXT_KEYS } from '../discText/constants.ts'
import { normalizeDiscTextStyle, type DiscTextStyle } from '../discText/styles.ts'
import type { DiscTextKey, SteamLogoPlacement } from '../discText/types.ts'
import { readDiscExportGuides, type ExportGuideSelection } from '../export/exportGuides.ts'
import { getEnabledPlatformMarkValues } from '../project/projectPlatformMarks.ts'
import { isDiscTechnicalMarkGroupEnabled } from '../project/projectTechnicalMarks.ts'
import type { SelectedDiscTemplateId, SteamBannerColors } from '../project/projectTypes.ts'
import { createDiscGeometryRawDraft, validateDiscGeometryDraft, type DiscGeometryRawDraft } from '../templates/discGeometryDraft.ts'
import { readSavedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import type { DiscLayoutOwners } from './discUserPresetLayout.ts'

/** Device-local defaults. No project identity, slot bindings, words, or images. */
export type DiscStyleProfile = {
  variant: SelectedDiscTemplateId
  dimensions: DiscGeometryRawDraft | null
  placement: SteamLogoPlacement
  colors: SteamBannerColors
  text: { role: DiscTextKey; style: DiscTextStyle; fontSizePt: number }[]
  marks: { media: boolean; platforms: boolean; technical: boolean }
  guides: ExportGuideSelection
}

export function captureDiscStyleProfile(project: {
  template: Parameters<typeof readSavedDiscTemplate>[0]
  export?: Parameters<typeof readDiscExportGuides>[0]
}, owners: DiscLayoutOwners): DiscStyleProfile {
  const { variant } = project.template
  const { gradientStart, gradientEnd, accent } = owners.steamBannerColors
  const { centerHole, outerEdge, safeZone, printableArea } = readDiscExportGuides(project.export)
  return {
    variant,
    dimensions: variant === 'custom' ? createDiscGeometryRawDraft(readSavedDiscTemplate(project.template).selectedDiscTemplate) : null,
    placement: owners.steamLogoPlacement,
    colors: { gradientStart, gradientEnd, accent },
    text: DISC_TEXT_KEYS.filter(role => owners.discTextSettings[role]).map(role => ({
      role, style: normalizeDiscTextStyle(role, owners.discTextStyles[role]),
      fontSizePt: owners.discTextLayout[role].fontSizePt,
    })),
    marks: {
      media: owners.projectMediaMark.layout.enabled,
      platforms: getEnabledPlatformMarkValues(owners.projectPlatformMarks).length > 0,
      technical: isDiscTechnicalMarkGroupEnabled(owners.projectTechnicalMarks),
    },
    guides: { centerHole, outerEdge, safeZone, printableArea },
  }
}

export function profileTemplate({ variant, dimensions }: DiscStyleProfile) {
  if (variant !== 'custom') return readSavedDiscTemplate({ variant })
  if (!dimensions) return null
  const draft = validateDiscGeometryDraft(dimensions)
  return draft.status === 'valid' ? readSavedDiscTemplate({ variant, customDimensions: draft.candidate }) : null
}
