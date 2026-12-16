export type ImageCandidateTarget =
  | 'background'
  | 'logo'
  | 'screenshot'
  | 'supportingArtwork'

export type ImageCandidateQualityTone = 'good' | 'neutral' | 'warning'

export type ImageCandidateDimensionEvidence = 'measured' | 'estimated' | 'unknown'

export type ImageCandidateRankingInput = {
  baseScore?: number
  contentKind?: 'artwork' | 'logo'
  // Only decoded source pixels qualify as measured; metadata and guesses are estimates.
  dimensionEvidence?: Exclude<ImageCandidateDimensionEvidence, 'unknown'>
  height?: number | null
  isVector?: boolean
  kind?: string
  target: ImageCandidateTarget
  width?: number | null
}

export type ImageCandidateRanking = {
  dimensionEvidence: ImageCandidateDimensionEvidence
  details: string[]
  qualityLabel: string
  qualityTone: ImageCandidateQualityTone
  score: number
}

type TargetPrintProfile = {
  label: string
  aspectLabel?: string
  idealAspect?: number
  minLongEdge: number
  minShortEdge: number
}

const TARGET_PRINT_PROFILES: Record<ImageCandidateTarget, TargetPrintProfile> = {
  background: {
    label: 'Background',
    aspectLabel: '3:2',
    idealAspect: 1.5,
    minLongEdge: 1400,
    minShortEdge: 900,
  },
  logo: {
    label: 'Logo',
    minLongEdge: 512,
    minShortEdge: 256,
  },
  screenshot: {
    label: 'Screenshot',
    aspectLabel: '16:9',
    idealAspect: 16 / 9,
    minLongEdge: 900,
    minShortEdge: 600,
  },
  supportingArtwork: {
    label: 'Supporting art',
    aspectLabel: '4:3',
    idealAspect: 1.33,
    minLongEdge: 900,
    minShortEdge: 600,
  },
}

const BACKGROUND_KIND_SCORES: Record<string, number> = {
  background: 52,
  screenshot: 48,
  library: 34,
  header: 28,
  capsule: 18,
  logo: -36,
}

export function getImageCandidateRanking(
  input: ImageCandidateRankingInput,
): ImageCandidateRanking {
  const dimensions = normalizeImageCandidateDimensions(input)
  const dimensionEvidence: ImageCandidateDimensionEvidence = !dimensions
    ? 'unknown'
    : input.dimensionEvidence === 'measured' ? 'measured' : 'estimated'
  const profile = TARGET_PRINT_PROFILES[input.target]
  const isLogoLike = isCandidateLogoLike(input)
  const isTooSmall = Boolean(
    dimensions &&
    !input.isVector &&
    (
      Math.max(dimensions.width, dimensions.height) < profile.minLongEdge ||
      Math.min(dimensions.width, dimensions.height) < profile.minShortEdge
    ),
  )
  const cropsHeavily = hasHeavyCropRisk(input, dimensions)
  const printQuality = getPrintQualityLabel(input, dimensions, isTooSmall, dimensionEvidence)
  const qualityLabel = getQualityLabel({
    dimensionEvidence,
    dimensions,
    cropsHeavily,
    input,
    isLogoLike,
    isTooSmall,
  })
  const qualityTone = getQualityTone(qualityLabel)

  return {
    dimensionEvidence,
    details: [
      describeTarget(profile, dimensions, cropsHeavily, isTooSmall, dimensionEvidence),
      formatDimensions(dimensions, dimensionEvidence),
      formatAspect(dimensions, dimensionEvidence),
      `${dimensionEvidence === 'measured' && !input.isVector ? 'Print quality estimate' : 'Print quality'}: ${printQuality}`,
    ],
    qualityLabel,
    qualityTone,
    score: getCandidateScore({
      cropsHeavily,
      dimensions,
      input,
      isLogoLike,
      isTooSmall,
    }),
  }
}

export function normalizeImageCandidateDimensions(input: Pick<ImageCandidateRankingInput, 'width' | 'height'>) {
  return typeof input.width === 'number' && typeof input.height === 'number' &&
    Number.isSafeInteger(input.width) && Number.isSafeInteger(input.height) &&
    input.width > 0 && input.height > 0
    ? { width: input.width, height: input.height }
    : null
}

function isCandidateLogoLike(input: ImageCandidateRankingInput) {
  const kind = input.kind?.toLocaleLowerCase() ?? ''

  return (
    input.contentKind === 'logo' ||
    kind.includes('logo') ||
    input.isVector === true
  )
}

// These are comparison profiles, never a claim about the user's frame, fit or DPI.
function describeTarget(
  profile: TargetPrintProfile,
  dimensions: { width: number; height: number } | null,
  cropsHeavily: boolean,
  isTooSmall: boolean,
  evidence: ImageCandidateDimensionEvidence,
) {
  if (!dimensions) return `${profile.label} · size unknown`

  const hints = [profile.label]
  if (isTooSmall) {
    hints.push(evidence === 'estimated' ? 'may be low resolution' : 'low resolution')
  }
  if (profile.aspectLabel) {
    if (cropsHeavily) {
      hints.push(`heavy crop possible if filled to ${profile.aspectLabel}`)
    } else {
      hints.push(`${profile.aspectLabel} reference`)
    }
  }
  return hints.join(' · ')
}

function hasHeavyCropRisk(
  input: ImageCandidateRankingInput,
  dimensions: { width: number; height: number } | null,
) {
  const idealAspect = TARGET_PRINT_PROFILES[input.target].idealAspect

  if (!dimensions || !idealAspect) {
    return false
  }

  const aspect = dimensions.width / dimensions.height
  const mismatch = Math.abs(Math.log(aspect / idealAspect))

  return mismatch > 0.55
}

function getQualityLabel({
  dimensionEvidence,
  dimensions,
  cropsHeavily,
  input,
  isLogoLike,
  isTooSmall,
}: {
  dimensionEvidence: ImageCandidateDimensionEvidence
  dimensions: { width: number; height: number } | null
  cropsHeavily: boolean
  input: ImageCandidateRankingInput
  isLogoLike: boolean
  isTooSmall: boolean
}) {
  if (!dimensions && !input.isVector) return 'Resolution unknown'
  if (dimensionEvidence === 'estimated') return 'Resolution estimated'
  if (isTooSmall) return 'Low resolution for print'
  if (input.target === 'logo' && isLogoLike) return 'Good for logo'
  if (cropsHeavily) return 'Possible heavy crop'
  if (input.target === 'background') return 'Good for background'
  if (input.target === 'screenshot' && dimensions && dimensions.width / dimensions.height >= 1.5) {
    return 'Wide screenshot'
  }

  return 'Good for artwork'
}

function getQualityTone(label: string): ImageCandidateQualityTone {
  if (label === 'Low resolution for print' || label === 'Possible heavy crop') {
    return 'warning'
  }

  if (label === 'Wide screenshot' || label.startsWith('Good')) {
    return 'good'
  }

  return 'neutral'
}

function getCandidateScore({
  cropsHeavily,
  dimensions,
  input,
  isLogoLike,
  isTooSmall,
}: {
  cropsHeavily: boolean
  dimensions: { width: number; height: number } | null
  input: ImageCandidateRankingInput
  isLogoLike: boolean
  isTooSmall: boolean
}) {
  let score = typeof input.baseScore === 'number' && Number.isFinite(input.baseScore)
    ? input.baseScore
    : 0

  if (input.target === 'background') {
    const kind = input.kind?.toLocaleLowerCase() ?? ''
    score += BACKGROUND_KIND_SCORES[kind] ?? 10
  } else if (input.target === 'logo') {
    score += isLogoLike ? 52 : -18
  } else {
    score += isLogoLike ? -12 : 24
  }

  if (input.isVector) {
    score += input.target === 'logo' ? 18 : -12
  }

  if (dimensions) {
    const longEdge = Math.max(dimensions.width, dimensions.height)
    const shortEdge = Math.min(dimensions.width, dimensions.height)

    score += Math.min(28, longEdge / 120)
    score += Math.min(18, shortEdge / 100)
  }

  if (isTooSmall) score -= 46
  if (cropsHeavily) score -= 24

  return score
}

function getPrintQualityLabel(
  input: ImageCandidateRankingInput,
  dimensions: { width: number; height: number } | null,
  isTooSmall: boolean,
  dimensionEvidence: ImageCandidateDimensionEvidence,
) {
  if (dimensionEvidence === 'estimated') return 'unverified (estimated dimensions)'
  if (input.isVector) return 'vector'
  if (!dimensions) return 'unknown dimensions'
  if (isTooSmall) return 'low'

  const profile = TARGET_PRINT_PROFILES[input.target]
  const longEdge = Math.max(dimensions.width, dimensions.height)
  const shortEdge = Math.min(dimensions.width, dimensions.height)

  return longEdge >= profile.minLongEdge * 1.45 &&
    shortEdge >= profile.minShortEdge * 1.25
    ? 'high'
    : 'medium'
}

function formatDimensions(
  dimensions: { width: number; height: number } | null,
  evidence: ImageCandidateDimensionEvidence,
) {
  return dimensions
    ? `${evidence === 'measured' ? 'Measured' : 'Estimated'} dimensions: ${dimensions.width} x ${dimensions.height}px`
    : 'Dimensions unknown'
}

function formatAspect(
  dimensions: { width: number; height: number } | null,
  evidence: ImageCandidateDimensionEvidence,
) {
  if (!dimensions) {
    return 'Aspect ratio unknown'
  }

  return `${evidence === 'estimated' ? 'Estimated aspect ratio' : 'Aspect ratio'}: ${(dimensions.width / dimensions.height).toFixed(2)}:1`
}
