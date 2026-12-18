import { resolveArchiveCode } from '../../layout/caseArchiveCode.ts'
import { useCasePreviewCommands, type CaseMenuOwners } from './useCasePreviewCommands'
import {
  Fragment,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useMemo,
  useState,
} from 'react'
import {
  CASE_INSERT_EDITOR_PREVIEW_LAYER_ORDER,
  type CaseInsertEditorPreviewLayerId,
} from '../../editor/layerOrder'
import {
  createJewelCasePreviewLayout,
  type CaseInsertPreviewLayout,
} from '../../layout/caseInsertPreviewLayout'
import {
  createCaseInsertGuideLayout,
} from '../../layout/caseInsertGuideLayout'
import type { JewelCasePixelRect } from '../../layout/jewelCaseLayout'
import type { ProjectJewelCaseState } from '../../project/projectTypes'
import type {
  CaseInsertBrandingSourceCatalog,
} from '../../caseInsert/brandingSlotSources'
import {
  getCaseInsertTemplatePaneConfig,
  type CaseInsertTemplatePaneId,
} from '../../caseInsert/templateSurfaces'
import {
  CaseInsertTemplateArtworkLayer,
  CaseInsertTemplateBackgroundLayer,
  CaseInsertTemplateLogoLayer,
  CaseInsertTemplateMarkLayer,
  CaseInsertTemplateTextLayer,
} from './CaseInsertTemplatePreviewLayers'
import { CaseInsertSteamBannerPreviewLayer } from './CaseInsertSteamBannerPreviewLayer'
import { CaseInsertSpinePreviewLayer } from './CaseInsertSpinePreviewLayer'
import { CaseInsertGuideOverlay } from './CaseInsertGuideOverlay'
import { PreviewToastStack, type PreviewToast } from './PreviewToastStack'
import { PreviewDesignCheckPanel } from './PreviewDesignCheckPanel'
import { CaseInsertGuideLegendPreviewPanel } from './PreviewGuideLegendPanel'
import { PreviewElementOverlay } from './PreviewElementOverlay'
import { PreviewHeader } from './PreviewHeader'
import { PreviewViewport } from './PreviewViewport'
import { caseInspector, caseTextBreadcrumb } from '../../editor/previewInspector'
import { ContextualTextRibbonProvider } from './ContextualTextRibbonBridge'
import { usePreviewGuideLegendPlacement } from './usePreviewGuideLegendPlacement'
import type {
  CaseInsertPreviewPointerHandlers,
} from '../../interaction/useCaseInsertPreviewPointerDrag'
import { buildCaseInsertDesignCheckSummary } from '../../export/caseInsertDesignCheck'
import type {
  CaseInsertPreviewTextTarget,
} from '../../caseInsert/previewTextSelection'
import type {
  CaseInsertPreviewTextControlHandlers,
} from './caseInsertInlineTextEditorControls'

export type CaseInsertPreviewProps = {
  inspectorKey: string
  menuOwners?: CaseMenuOwners
  menuRevision?: number
  caseInsert: ProjectJewelCaseState
  activeTemplatePane: CaseInsertTemplatePaneId
  brandingSources: CaseInsertBrandingSourceCatalog
  selectedTextTarget: CaseInsertPreviewTextTarget | null
  caseInsertPreviewRef: RefObject<HTMLDivElement | null>
  pointerHandlers: CaseInsertPreviewPointerHandlers
  statusToasts: PreviewToast[]
  onSelectedTextTargetChange: (
    target: CaseInsertPreviewTextTarget | null,
  ) => void
  onTextTargetValueChange: (
    target: CaseInsertPreviewTextTarget,
    value: string,
    options?: { sourceMode?: boolean },
  ) => void
  onTextTargetEditComplete: (target: CaseInsertPreviewTextTarget) => void
  previewTextControlHandlers: CaseInsertPreviewTextControlHandlers
}

type PreviewLayerMap = Record<CaseInsertEditorPreviewLayerId, ReactNode>

function getRectStyle(rect: JewelCasePixelRect, layout: CaseInsertPreviewLayout) {
  return {
    left: `${rect.x / layout.width * 100}%`,
    top: `${rect.y / layout.height * 100}%`,
    width: `${rect.width / layout.width * 100}%`,
    height: `${rect.height / layout.height * 100}%`,
  }
}

function CaseInsertSurfaceBaseLayer({
  layout,
}: {
  layout: CaseInsertPreviewLayout
}) {
  const visibleRegions = useMemo(
    () => layout.regions.filter(({ role }) =>
      role === 'front' || role === 'printable' || role === 'spine',
    ),
    [layout.regions],
  )

  return (
    <div className="case-insert-surface-base-layer" aria-hidden="true">
      {layout.surfaces.map((surface) => (
        <div
          className={`case-insert-surface case-insert-surface-${surface.surfaceId}`}
          key={surface.surfaceId}
          style={getRectStyle(surface.bounds, layout)}
        />
      ))}
      {visibleRegions.map((region) => (
        <div
          className={[
            'case-insert-region-fill',
            `case-insert-region-fill-${region.role}`,
            `case-insert-region-fill-${region.regionId}`,
          ].join(' ')}
          key={region.regionId}
          style={getRectStyle(region.bounds, layout)}
        />
      ))}
    </div>
  )
}

function EmptyCaseLayer() {
  return null
}

export function CaseInsertPreview({
  inspectorKey,
  menuOwners,
  menuRevision,
  caseInsert,
  activeTemplatePane,
  brandingSources,
  selectedTextTarget,
  caseInsertPreviewRef,
  pointerHandlers,
  statusToasts,
  onSelectedTextTargetChange,
  onTextTargetValueChange,
  onTextTargetEditComplete,
  previewTextControlHandlers,
}: CaseInsertPreviewProps) {
  const [inspectorHost, setInspectorHost] = useState<HTMLDivElement | null>(null)
  const [isDesignCheckOpen, setIsDesignCheckOpen] = useState(false)
  const [isGuideLegendOpen, setIsGuideLegendOpen] = useState(false)
  const { guideLegendClosedSize, previewAreaRef } =
    usePreviewGuideLegendPlacement({
      closedButtonCount: 2,
      isOpen: isDesignCheckOpen || isGuideLegendOpen,
      previewRef: caseInsertPreviewRef,
    })

  function handleDesignCheckOpenChange(isOpen: boolean) {
    setIsDesignCheckOpen(isOpen)
    if (isOpen) {
      setIsGuideLegendOpen(false)
    }
  }

  function handleGuideLegendOpenChange(isOpen: boolean) {
    setIsGuideLegendOpen(isOpen)
    if (isOpen) {
      setIsDesignCheckOpen(false)
    }
  }
  const activePaneConfig = getCaseInsertTemplatePaneConfig(activeTemplatePane)
  const activeTemplateState = caseInsert.templates[activeTemplatePane]
  const layout = useMemo(
    () => createCaseInsertGuideLayout(
      createJewelCasePreviewLayout(
        caseInsert.templateType,
        activePaneConfig.surfaceId,
      ),
      caseInsert,
    ),
    [activePaneConfig.surfaceId, caseInsert],
  )
  const archive = useMemo(() => resolveArchiveCode(
    activeTemplateState.archiveCode, brandingSources.projectMetadata.steamAppId, layout,
  ), [activeTemplateState.archiveCode, brandingSources.projectMetadata.steamAppId, layout])
  const commands = useCasePreviewCommands(
    caseInsert, activeTemplatePane, layout, onSelectedTextTargetChange,
    previewTextControlHandlers.onEnabledChange, selectedTextTarget ? undefined : menuOwners,
  )
  const previewStyle = useMemo(
    () => ({
      '--case-insert-preview-aspect': `${layout.width} / ${layout.height}`,
      '--case-insert-preview-width-ratio': `${layout.width / layout.height}`,
    }) as CSSProperties,
    [layout.height, layout.width],
  )
  const designCheckSummary = useMemo(
    () => buildCaseInsertDesignCheckSummary({
      caseInsert,
      activeTemplatePane,
      brandingSources,
    }),
    [activeTemplatePane, brandingSources, caseInsert],
  )
  const previewLayers: PreviewLayerMap = {
    'case-surface-base': <CaseInsertSurfaceBaseLayer layout={layout} />,
    'case-background-artwork': (
      <CaseInsertTemplateBackgroundLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-screenshot-artwork': (
      <CaseInsertTemplateArtworkLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-steam-banner': activeTemplatePane === 'cover' ? (
      <CaseInsertSteamBannerPreviewLayer
        banner={activeTemplateState.steamBanner}
        layout={layout}
        target={{ kind: 'cover' }}
      />
    ) : <EmptyCaseLayer />,
    'case-artwork': <EmptyCaseLayer />,
    'case-title-artwork': <EmptyCaseLayer />,
    'case-logo-assets': (
      <CaseInsertTemplateLogoLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-rating-badges': (
      <CaseInsertTemplateMarkLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        kind="rating"
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-media-marks': (
      <CaseInsertTemplateMarkLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        kind="media"
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-platform-marks': (
      <CaseInsertTemplateMarkLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        kind="platform"
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-technical-marks': (
      <CaseInsertTemplateMarkLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        kind="technical"
        brandingSources={brandingSources}
        pointerHandlers={pointerHandlers.template}
      />
    ),
    'case-text': (
      <CaseInsertTemplateTextLayer
        paneId={activeTemplatePane}
        templateState={activeTemplateState}
        layout={layout}
        brandingSources={brandingSources}
        selectedTextTarget={selectedTextTarget}
        pointerHandlers={pointerHandlers.template}
        onSelectedTextTargetChange={onSelectedTextTargetChange}
        onTextTargetValueChange={onTextTargetValueChange}
        onTextTargetEditComplete={onTextTargetEditComplete}
        previewTextControlHandlers={previewTextControlHandlers}
      />
    ),
    'case-spine-content': (
      <CaseInsertSpinePreviewLayer
        spine={caseInsert.spine}
        layout={layout}
        brandingSources={brandingSources}
        selectedTextTarget={selectedTextTarget}
        pointerHandlers={pointerHandlers.spine}
        onSelectedTextTargetChange={onSelectedTextTargetChange}
        onTextTargetValueChange={onTextTargetValueChange}
        onTextTargetEditComplete={onTextTargetEditComplete}
        previewTextControlHandlers={previewTextControlHandlers}
      />
    ),
    'case-archive-code': archive && 'symbol' in archive ? (
      <svg
        className="case-insert-archive-code" role="img"
        aria-label={'Archive code: ' + archive.symbol.payload}
        viewBox={[0, 0, layout.width, layout.height].join(' ')}
        shapeRendering="crispEdges"
      >
        <rect {...archive.symbol.paper} fill="#fff" />
        <path fill="#000" d={archive.symbol.ink.map(({ x, y, width, height }) =>
          'M' + x + ' ' + y + 'h' + width + 'v' + height + 'h-' + width + 'Z').join('')} />
      </svg>
    ) : null,
    'case-editor-guide-overlay': <CaseInsertGuideOverlay layout={layout} />,
  }

  return (
    <ContextualTextRibbonProvider>
      <section
        ref={previewAreaRef}
        className={[
          'preview-area',
          selectedTextTarget ? 'has-contextual-text-ribbon-active' : '',
        ].filter(Boolean).join(' ')}
        aria-labelledby="case-insert-preview-title"
      >
        <PreviewHeader
          inspectorRef={setInspectorHost}
          textSelection={selectedTextTarget ? caseTextBreadcrumb(caseInsert, selectedTextTarget) : undefined}
          movement={pointerHandlers.movement}
          contextualTextRibbonActive={Boolean(selectedTextTarget)}
          title={`${activePaneConfig.label} Preview`}
          titleId="case-insert-preview-title"
        />

        <PreviewToastStack statusToasts={statusToasts} />

        <div className="preview-workspace">
          <PreviewViewport label={`${activePaneConfig.label} preview`}>
            <div
              ref={caseInsertPreviewRef}
              role="group"
              tabIndex={0}
              aria-haspopup={commands ? 'menu' : undefined}
              aria-keyshortcuts={commands ? 'Shift+F10' : undefined}
              className="case-insert-preview"
              data-smoke-id={`case-preview-${activeTemplatePane}`}
              style={previewStyle}
              aria-label={`${activePaneConfig.label} live preview`}
            >
              {CASE_INSERT_EDITOR_PREVIEW_LAYER_ORDER.map((layerId) => (
                <Fragment key={layerId}>{previewLayers[layerId]}</Fragment>
              ))}
              <PreviewElementOverlay
                menuRevision={menuRevision}
                commands={commands}
                key={inspectorKey}
                movement={pointerHandlers.movement}
                previewRef={caseInsertPreviewRef}
                inspectorHost={inspectorHost}
                resolveInspector={caseInspector(activeTemplatePane, caseInsert)}
              />
            </div>
          </PreviewViewport>

          <PreviewDesignCheckPanel
            closedOffset={guideLegendClosedSize + 4}
            closedSize={guideLegendClosedSize}
            isOpen={isDesignCheckOpen}
            label="Case insert design check"
            onOpenChange={handleDesignCheckOpenChange}
            summary={designCheckSummary}
          />

          <CaseInsertGuideLegendPreviewPanel
            closedSize={guideLegendClosedSize}
            isOpen={isGuideLegendOpen}
            onOpenChange={handleGuideLegendOpenChange}
          />
        </div>
      </section>
    </ContextualTextRibbonProvider>
  )
}
