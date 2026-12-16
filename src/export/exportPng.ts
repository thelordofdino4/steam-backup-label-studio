import type { DiscTextLayoutSettings, DiscTextHtmlSources, DiscTextSettings, DiscTextValues, SteamLogoPlacement } from '../discText/index'
import type { DiscTextStyleSettings } from '../discText/styles'
import { EXPORT_DPI, mmToPixels } from '../disc/geometry'
import { drawBackgroundArtwork } from './drawBackgroundArtwork'
import type { ExportGuideSelection } from './exportGuides'
import type { BackgroundImageSize, ProjectAdditionalArtwork, ProjectDiscNumberArtwork, ProjectLogoAssets, ProjectMediaMark, ProjectMetadata, ProjectPlatformMarks, ProjectRatingBadge, ProjectTechnicalMarks, ProjectTitleArtwork, SteamBannerColors, SteamBannerLockupLayout } from '../project/projectTypes'
import { resolveMetadataBoundDiscTextValues, type DiscTextValueSources } from '../project/metadataDiscText'
import type { DiscTemplate } from '../types/template'
import {
  canvasToPngBytes,
  loadCanvasSafeImage,
} from './canvasImage'
import { drawDiscTextElements } from './drawDiscText'
import { drawExportGuides, drawOuterDiscExportOutline } from './drawExportGuides'
import { drawSteamBrandBanner } from './drawSteamBanner'
import { drawLogoAssets } from './drawLogoAssets'
import { drawRatingBadge } from './drawRatingBadge'
import { drawMediaMark } from './drawMediaMark'
import { drawPlatformMarks } from './drawPlatformMarks'
import { drawTechnicalMarks } from './drawTechnicalMarks'
import { drawTitleArtwork } from './drawTitleArtwork'
import { drawAdditionalArtwork } from './drawAdditionalArtwork'
import { createDiscTextOccupiedRegions } from '../layout/discTextOccupiedRegions'
import { measureDiscTextWithBrowserCanvas } from '../discText/svgLayer'
import {
  DISC_EDITOR_CLIPPED_EXPORT_LAYER_ORDER,
  DISC_EDITOR_POST_CLIP_EXPORT_LAYER_ORDER,
  type DiscEditorClippedExportLayerId,
  type DiscEditorPostClipExportLayerId,
} from '../editor/layerOrder'

type ClippedExportLayerRenderer = Record<
  DiscEditorClippedExportLayerId,
  () => void | Promise<void>
>

type PostClipExportLayerRenderer = Record<
  DiscEditorPostClipExportLayerId,
  () => void | Promise<void>
>

export type DiscRenderInput = {
  selectedDiscTemplate: DiscTemplate
  backgroundImageUrl: string | null
  backgroundImageSize: BackgroundImageSize | null
  backgroundScale: number
  backgroundOffset: { x: number; y: number }
  previewSize: number
  steamLogoPlacement: SteamLogoPlacement
  steamBannerColors: SteamBannerColors
  steamBannerLockupImageUrl: string | null
  steamBannerLockupImageSize?: BackgroundImageSize | null
  steamBannerLockupLayout: SteamBannerLockupLayout
  steamBannerUseTextFallback: boolean
  steamBannerFallbackText: string
  projectLogoAssets: ProjectLogoAssets
  projectTitleArtwork: ProjectTitleArtwork
  projectDiscNumberArtwork: ProjectDiscNumberArtwork
  projectAdditionalArtwork: ProjectAdditionalArtwork
  projectMetadata: ProjectMetadata
  projectRatingBadge: ProjectRatingBadge
  projectMediaMark: ProjectMediaMark
  projectPlatformMarks: ProjectPlatformMarks
  projectTechnicalMarks: ProjectTechnicalMarks
  discTextSettings: DiscTextSettings
  discTextValues: DiscTextValues
  discTextValueSources: DiscTextValueSources
  discTextHtmlSources: DiscTextHtmlSources
  discTextStyles: DiscTextStyleSettings
  discTextLayout: DiscTextLayoutSettings
  manualGameTitle: string
  exportGuides: ExportGuideSelection
}

// A readability check needs the exact composite underneath Disc lettering.
// Stop the same renderer before text, editor/export guides and the outline.
export async function renderDiscArtwork(input: DiscRenderInput) {
  return renderDiscCanvas(input, true)
}

async function renderDiscCanvas(params: DiscRenderInput, artworkOnly: boolean) {
  const exportOutlineWidth = 3
  const discContentSize = mmToPixels(params.selectedDiscTemplate.outerDiameterMm)
  const exportSize = discContentSize + exportOutlineWidth * 2
  const canvas = document.createElement('canvas')
  canvas.width = exportSize
  canvas.height = exportSize
  const rawContext = canvas.getContext('2d')
  if (!rawContext) throw new Error('Could not create PNG export canvas.')
  const context = rawContext
  const metadataBoundDiscTextValues = resolveMetadataBoundDiscTextValues(
    params.discTextValues,
    params.projectMetadata,
    params.discTextValueSources,
  )
  const discTextOccupiedRegions = createDiscTextOccupiedRegions({
    projectTitleArtwork: params.projectTitleArtwork,
    projectLogoAssets: params.projectLogoAssets,
    projectAdditionalArtwork: params.projectAdditionalArtwork,
    projectMetadata: params.projectMetadata,
    projectRatingBadge: params.projectRatingBadge,
    projectMediaMark: params.projectMediaMark,
    projectPlatformMarks: params.projectPlatformMarks,
    projectTechnicalMarks: params.projectTechnicalMarks,
    projectDiscNumberArtwork: params.projectDiscNumberArtwork,
    discTextSettings: params.discTextSettings,
    discTextValues: metadataBoundDiscTextValues,
    discTextHtmlSources: params.discTextHtmlSources,
    discTextLayout: params.discTextLayout,
    discTextStyles: params.discTextStyles,
    discTextTitle: params.manualGameTitle,
    measureText: measureDiscTextWithBrowserCanvas,
    selectedDiscTemplate: params.selectedDiscTemplate,
  })

  const discOrigin = exportOutlineWidth
  const center = exportSize / 2
  const outerRadius = discContentSize / 2
  const physicalCenterHoleRadius =
    (params.selectedDiscTemplate.physicalCenterHoleDiameterMm / params.selectedDiscTemplate.outerDiameterMm) * outerRadius
  const innerPrintableBoundaryRadius =
    (params.selectedDiscTemplate.innerHoleDiameterMm / params.selectedDiscTemplate.outerDiameterMm) * outerRadius
  const safeZoneRadius =
    (params.selectedDiscTemplate.safeDiameterMm / params.selectedDiscTemplate.outerDiameterMm) * outerRadius

  async function drawBackgroundLayer() {
    if (!params.backgroundImageUrl) {
      return
    }

    const image = await loadCanvasSafeImage(
      params.backgroundImageUrl,
      'background artwork image',
    )
    drawBackgroundArtwork(
      context,
      image,
      params.backgroundImageSize,
      params.backgroundScale,
      params.backgroundOffset,
      params.previewSize,
      discContentSize,
      discOrigin,
      true,
    )
  }

  context.clearRect(0, 0, exportSize, exportSize)
  context.save()
  context.beginPath()
  context.arc(center, center, outerRadius, 0, Math.PI * 2)
  context.clip()

  const clippedExportLayerRenderers: ClippedExportLayerRenderer = {
    'disc-base-fill': () => {
      context.fillStyle = '#e5e7eb'
      context.fillRect(0, 0, exportSize, exportSize)
    },
    'background-artwork': drawBackgroundLayer,
    'additional-artwork': () =>
      drawAdditionalArtwork(
        context,
        discContentSize,
        discOrigin,
        params.projectAdditionalArtwork,
      ),
    'steam-banner': () =>
      drawSteamBrandBanner(
        context,
        discContentSize,
        discOrigin,
        params.steamLogoPlacement,
        params.steamBannerColors,
        params.steamBannerLockupImageUrl,
        params.steamBannerLockupImageSize ?? null,
        params.steamBannerLockupLayout,
        params.steamBannerUseTextFallback,
        params.steamBannerFallbackText,
      ),
    'title-artwork': () =>
      drawTitleArtwork(
        context,
        discContentSize,
        discOrigin,
        params.projectTitleArtwork,
      ),
    'logo-assets': () => drawLogoAssets(context, discContentSize, discOrigin, params.projectLogoAssets),
    'rating-badge': () =>
      drawRatingBadge(
        context,
        discContentSize,
        discOrigin,
        params.projectMetadata,
        params.projectRatingBadge,
      ),
    'media-mark': () => drawMediaMark(context, discContentSize, discOrigin, params.projectMediaMark),
    'platform-marks': () =>
      drawPlatformMarks(context, discContentSize, discOrigin, params.projectPlatformMarks),
    'technical-marks': () =>
      drawTechnicalMarks(context, discContentSize, discOrigin, params.projectTechnicalMarks),
    'disc-text': () =>
      drawDiscTextElements(
        context,
        discContentSize,
        discOrigin,
        params.discTextSettings,
        metadataBoundDiscTextValues,
        params.discTextStyles,
        params.projectDiscNumberArtwork,
        params.discTextLayout,
        params.manualGameTitle,
        params.discTextHtmlSources,
        params.steamLogoPlacement,
        safeZoneRadius,
        params.selectedDiscTemplate,
        discTextOccupiedRegions,
      ),
  }

  for (const layerId of DISC_EDITOR_CLIPPED_EXPORT_LAYER_ORDER) {
    if (artworkOnly && layerId === 'disc-text') break
    await clippedExportLayerRenderers[layerId]()
  }

  context.restore()

  const postClipExportLayerRenderers: PostClipExportLayerRenderer = {
    'export-outline': () => drawOuterDiscExportOutline(context, center, outerRadius, exportOutlineWidth),
    'physical-center-hole-cutout': () => {
      context.save()
      context.globalCompositeOperation = 'destination-out'
      context.beginPath()
      context.arc(center, center, physicalCenterHoleRadius, 0, Math.PI * 2)
      context.fill()
      context.restore()
    },
    'export-guides': () =>
      drawExportGuides(
        context,
        exportSize,
        center,
        outerRadius,
        physicalCenterHoleRadius,
        innerPrintableBoundaryRadius,
        params.selectedDiscTemplate,
        params.exportGuides,
      ),
  }

  if (!artworkOnly) {
    for (const layerId of DISC_EDITOR_POST_CLIP_EXPORT_LAYER_ORDER) {
      await postClipExportLayerRenderers[layerId]()
    }
  }
  return { canvas, context, discContentSize, discOrigin, physicalCenterHoleRadius }
}

export async function exportDiscLabelPngBytes(params: DiscRenderInput) {
  const { canvas } = await renderDiscCanvas(params, false)
  const exportSize = canvas.width

  const bytes = await canvasToPngBytes(canvas, EXPORT_DPI)
  return { bytes, width: exportSize, height: exportSize }
}
