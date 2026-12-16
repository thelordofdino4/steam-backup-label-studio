import type { DiscTextRangeGestures } from './discInlineTextEditorControls'
import { useEffect, useMemo, useRef, type PointerEvent } from 'react'
import {
  DISC_TEXT_KEYS,
  type DiscTextAlignment,
  type DiscTextKey,
  type DiscTextLayout,
  type DiscTextLayoutNumericField,
  type DiscTextLayoutSettings,
  type DiscTextHtmlSources,
  type DiscTextSettings,
  type DiscTextValues,
  type SteamLogoPlacement,
} from '../../discText/index'
import {
  getDiscTextFontFamilyCss,
  type DiscTextStyleField,
  type DiscTextStyleSettings,
  type DiscTextStyleValue,
} from '../../discText/styles'
import {
  createDiscNumberBadgeRenderModel,
  getEffectiveDiscTextSettingsForDiscNumberArtwork,
} from '../../discText/discNumberArtwork'
import {
  buildDiscTextSvgLayer,
  measureDiscTextWithBrowserCanvas,
} from '../../discText/svgLayer'
import type { TextContentMode } from '../../text/htmlText'
import type { DiscTextAvoidanceRegion } from '../../discText/avoidance'
import { resolveMetadataBoundDiscTextValues, type DiscTextValueSources, type MetadataBoundDiscTextKey } from '../../project/metadataDiscText'
import type { ProjectDiscNumberArtwork, ProjectMetadata } from '../../project/projectTypes'
import type { DiscTemplate } from '../../types/template'
import { createSvgDataUrl } from '../../utils/svg'
import {
  createDiscTextPreviewEditableElementId,
  createPreviewEditableAttributes,
  DISC_TEXT_KEY_ATTRIBUTE,
} from '../../editor/previewElementOverlay'
import { ContentBoundedImage } from './ContentBoundedImage'
import { DiscInlineTextEditorLayer } from './DiscInlineTextEditorLayer'
import type { InlinePreviewTextEditorDoneCommit } from './InlinePreviewTextEditor'

export type DiscTextLayerProps = {
  discTextSettings: DiscTextSettings
  discTextValues: DiscTextValues
  discTextValueSources: DiscTextValueSources
  discTextHtmlSources: DiscTextHtmlSources
  discTextStyles: DiscTextStyleSettings
  projectDiscNumberArtwork: ProjectDiscNumberArtwork
  projectMetadata: ProjectMetadata
  manualGameTitle: string
  discTextLayout: DiscTextLayoutSettings
  steamLogoPlacement: SteamLogoPlacement
  selectedDiscTemplate: DiscTemplate
  avoidanceRegions: DiscTextAvoidanceRegion[]
  getDiscTextPreviewTransform: (key: DiscTextKey, layout: DiscTextLayout) => string
  selectedDiscTextKey: DiscTextKey | null
  onSelectedDiscTextKeyChange: (key: DiscTextKey | null) => void
  onDiscTextEnabledChange: (key: DiscTextKey, enabled: boolean) => void
  onDiscTextValueChange: (
    key: DiscTextKey,
    value: string,
    options?: { sourceMode?: boolean },
  ) => void
  onDiscTextContentModeChange: (key: DiscTextKey, contentMode: TextContentMode) => void
  onUseMetadataDiscTextValue: (key: MetadataBoundDiscTextKey) => void
  onDiscTextEditComplete: (
    key: DiscTextKey,
    commit?: InlinePreviewTextEditorDoneCommit,
  ) => void
  onDiscTextStyleChange: (
    key: DiscTextKey,
    field: DiscTextStyleField,
    value: DiscTextStyleValue,
  ) => void
  onDiscTextRichTextCommand: (
    key: DiscTextKey,
    command:
      | 'bold'
      | 'italic'
      | 'underline'
      | 'color'
      | 'bulletedList'
      | 'fontFamily'
      | 'fontSizePt',
    selection: { end: number; start: number } | undefined,
    value: boolean | number | string,
  ) => { end: number; start: number } | void
  onDiscTextRichTextKeyboardCommand: (
    key: DiscTextKey,
    command: 'enter' | 'shiftEnter' | 'backspace',
    selection: { end: number; start: number },
  ) => { end: number; start: number } | null | void
  getDiscTextRichTextCommandState: (
    key: DiscTextKey,
    command:
      | 'bold'
      | 'italic'
      | 'underline'
      | 'color'
      | 'bulletedList'
      | 'fontFamily'
      | 'fontSizePt',
    selection: { end: number; start: number },
  ) => 'active' | 'inactive' | 'mixed' | {
    state: 'active' | 'inactive' | 'mixed'
    value?: number | string
  }
  onFixReadability?: import('../../discText/readability').FixDiscReadability
  onApplyDiscTextStylePreset: (key: DiscTextKey, presetId: string) => void
  rangeGestures?: DiscTextRangeGestures
  onApplyDiscTextLayoutPreset: (key: DiscTextKey, presetId: string) => void
  onResetDiscTextStyle: (key: DiscTextKey) => void
  onDiscTextLayoutChange: (
    key: DiscTextKey,
    field: DiscTextLayoutNumericField,
    value: number,
  ) => void
  onDiscTextAlignmentChange: (
    key: DiscTextKey,
    alignment: DiscTextAlignment,
  ) => void
  onDiscTextArcSideChange: (
    key: DiscTextKey,
    arcSide: DiscTextLayout['arcSide'],
  ) => void
  onDiscTextVisualAvoidanceChange: (
    key: DiscTextKey,
    avoidVisualElements: boolean,
  ) => void
  onResetDiscTextLayout: (key: DiscTextKey) => void
  handleDiscTextPointerDown: (event: PointerEvent<Element>, key: DiscTextKey) => void
  nudgeText: (key: DiscTextKey, delta: { x: number; y: number }) => void
  handleDiscTextMoveHandlePointerDown: (
    event: PointerEvent<Element>,
    key: DiscTextKey,
  ) => void
  handleDiscTextPointerMove: (event: PointerEvent<Element>) => void
  handleDiscTextPointerUp: (event: PointerEvent<Element>) => void
}

function getDiscTextKeyFromEventTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return null

  const textElement = target.closest(`[${DISC_TEXT_KEY_ATTRIBUTE}]`)
  const key = textElement?.getAttribute(DISC_TEXT_KEY_ATTRIBUTE)

  if (key && DISC_TEXT_KEYS.includes(key as DiscTextKey)) {
    return key as DiscTextKey
  }

  return null
}

export function DiscTextLayer({
  discTextSettings,
  discTextValues,
  discTextValueSources,
  discTextHtmlSources,
  discTextStyles,
  projectDiscNumberArtwork,
  projectMetadata,
  manualGameTitle,
  discTextLayout,
  steamLogoPlacement,
  selectedDiscTemplate,
  avoidanceRegions,
  selectedDiscTextKey,
  onSelectedDiscTextKeyChange,
  onDiscTextEnabledChange,
  onDiscTextValueChange,
  onDiscTextContentModeChange,
  onUseMetadataDiscTextValue,
  onDiscTextEditComplete,
  onDiscTextStyleChange,
  onDiscTextRichTextCommand,
  onDiscTextRichTextKeyboardCommand,
  getDiscTextRichTextCommandState,
  onFixReadability,
  onApplyDiscTextStylePreset,
  rangeGestures,
  onApplyDiscTextLayoutPreset,
  onResetDiscTextStyle,
  onDiscTextLayoutChange,
  onDiscTextAlignmentChange,
  onDiscTextArcSideChange,
  onDiscTextVisualAvoidanceChange,
  onResetDiscTextLayout,
  handleDiscTextPointerDown,
  nudgeText,
  handleDiscTextMoveHandlePointerDown,
  handleDiscTextPointerMove,
  handleDiscTextPointerUp,
}: DiscTextLayerProps) {
  const hitTargetRef = useRef<HTMLDivElement | null>(null)
  const safeZoneRadiusPercent =
    (selectedDiscTemplate.safeDiameterMm / selectedDiscTemplate.outerDiameterMm) * 50
  const metadataBoundDiscTextValues = useMemo(
    () => resolveMetadataBoundDiscTextValues(
      discTextValues,
      projectMetadata,
      discTextValueSources,
    ),
    [discTextValueSources, discTextValues, projectMetadata],
  )
  const effectiveSettings = useMemo(
    () => getEffectiveDiscTextSettingsForDiscNumberArtwork(
      discTextSettings,
      projectDiscNumberArtwork,
    ),
    [discTextSettings, projectDiscNumberArtwork],
  )
  const visibleTextLayerSvg = useMemo(
    () => {
      return buildDiscTextSvgLayer({
        settings: effectiveSettings,
        values: metadataBoundDiscTextValues,
        htmlSources: discTextHtmlSources,
        styles: discTextStyles,
        layoutSettings: discTextLayout,
        title: manualGameTitle,
        placement: steamLogoPlacement,
        safeZoneRadiusPercent,
        measureText: measureDiscTextWithBrowserCanvas,
        avoidanceRegions,
        width: 100,
        height: 100,
        idPrefix: 'disc-text-preview-image',
        template: selectedDiscTemplate,
      })
    },
    [
      discTextHtmlSources,
      discTextStyles,
      discTextLayout,
      effectiveSettings,
      manualGameTitle,
      metadataBoundDiscTextValues,
      steamLogoPlacement,
      safeZoneRadiusPercent,
      selectedDiscTemplate,
      avoidanceRegions,
    ],
  )
  const hitTargetTextLayerSvg = useMemo(
    () => {
      return buildDiscTextSvgLayer({
        settings: effectiveSettings,
        values: metadataBoundDiscTextValues,
        htmlSources: discTextHtmlSources,
        styles: discTextStyles,
        layoutSettings: discTextLayout,
        title: manualGameTitle,
        placement: steamLogoPlacement,
        safeZoneRadiusPercent,
        measureText: measureDiscTextWithBrowserCanvas,
        avoidanceRegions,
        width: '100%',
        height: '100%',
        idPrefix: 'disc-text-preview-hit-target',
        template: selectedDiscTemplate,
      })
    },
    [
      discTextHtmlSources,
      discTextStyles,
      discTextLayout,
      effectiveSettings,
      manualGameTitle,
      metadataBoundDiscTextValues,
      steamLogoPlacement,
      safeZoneRadiusPercent,
      selectedDiscTemplate,
      avoidanceRegions,
    ],
  )
  const visibleTextLayerDataUrl = useMemo(
    () => createSvgDataUrl(visibleTextLayerSvg),
    [visibleTextLayerSvg],
  )
  const discNumberBadgeRenderModel = useMemo(() => {
    return createDiscNumberBadgeRenderModel(
      projectDiscNumberArtwork,
      discTextSettings,
      metadataBoundDiscTextValues,
      discTextLayout,
    )
  }, [
    discTextSettings,
    discTextLayout,
    metadataBoundDiscTextValues,
    projectDiscNumberArtwork,
  ])

  function handlePointerDown(event: PointerEvent<Element>) {
    const key = getDiscTextKeyFromEventTarget(event.target)
    if (!key) return

    event.preventDefault()
    event.stopPropagation()
    onSelectedDiscTextKeyChange(key)
  }

  useEffect(() => {
    const hitTarget = hitTargetRef.current
    if (!hitTarget) {
      return undefined
    }

    function handleNativePointerDown(event: globalThis.PointerEvent) {
      const key = getDiscTextKeyFromEventTarget(event.target)
      if (!key) return

      event.preventDefault()
      event.stopPropagation()
      onSelectedDiscTextKeyChange(key)
    }

    hitTarget.addEventListener('pointerdown', handleNativePointerDown)

    return () => {
      hitTarget.removeEventListener('pointerdown', handleNativePointerDown)
    }
  }, [onSelectedDiscTextKeyChange])

  return (
    <div className="disc-text-layer" role="group" aria-label="Disc text elements">
      {discNumberBadgeRenderModel ? (
        <div
          className="disc-number-badge-layer"
          aria-label={`${discNumberBadgeRenderModel.text} disc number badge`}
          {...createPreviewEditableAttributes({
            id: createDiscTextPreviewEditableElementId('discNumber'),
            label: 'Disc number badge',
            kind: 'text',
          })}
          onPointerDown={(event) => handleDiscTextPointerDown(event, 'discNumber')}
          onPointerMove={handleDiscTextPointerMove}
          onPointerUp={handleDiscTextPointerUp}
          onPointerCancel={handleDiscTextPointerUp}
          style={{
            left: `${discNumberBadgeRenderModel.layout.x}%`,
            top: `${discNumberBadgeRenderModel.layout.y}%`,
            width: `${discNumberBadgeRenderModel.widthPercent}%`,
            height: `${discNumberBadgeRenderModel.heightPercent}%`,
            transform: `translate(-50%, -50%) scale(${discNumberBadgeRenderModel.layout.scale})`,
            color: discTextStyles.discNumber.color,
            fontFamily: getDiscTextFontFamilyCss(discTextStyles.discNumber.fontFamily),
          }}
        >
          <ContentBoundedImage
            className="disc-number-badge-image"
            imageSize={discNumberBadgeRenderModel.imageSize}
            src={discNumberBadgeRenderModel.imageDataUrl}
            alt=""
            draggable={false}
          />
          <span className="disc-number-badge-text">{discNumberBadgeRenderModel.text}</span>
        </div>
      ) : null}
      <img
        className="disc-text-layer-image"
        data-smoke-id="disc-text-layer-image"
        src={visibleTextLayerDataUrl}
        alt=""
        draggable={false}
      />
      <div
        ref={hitTargetRef}
        className="disc-text-layer-hit-target"
        data-smoke-id="disc-text-layer-hit-target"
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handleDiscTextPointerMove}
        onPointerUp={handleDiscTextPointerUp}
        onPointerCancel={handleDiscTextPointerUp}
        dangerouslySetInnerHTML={{ __html: hitTargetTextLayerSvg }}
      />
      <DiscInlineTextEditorLayer
        discTextSettings={effectiveSettings}
        discTextValues={metadataBoundDiscTextValues}
        discTextValueSources={discTextValueSources}
        discTextHtmlSources={discTextHtmlSources}
        discTextStyles={discTextStyles}
        projectMetadata={projectMetadata}
        discTextLayout={discTextLayout}
        steamLogoPlacement={steamLogoPlacement}
        title={manualGameTitle}
        selectedDiscTextKey={selectedDiscTextKey}
        selectedDiscTemplate={selectedDiscTemplate}
        avoidanceRegions={avoidanceRegions}
        measureText={measureDiscTextWithBrowserCanvas}
        onSelectedDiscTextKeyChange={onSelectedDiscTextKeyChange}
        onDiscTextEnabledChange={onDiscTextEnabledChange}
        onDiscTextValueChange={onDiscTextValueChange}
        onDiscTextContentModeChange={onDiscTextContentModeChange}
        onUseMetadataDiscTextValue={onUseMetadataDiscTextValue}
        onDiscTextEditComplete={onDiscTextEditComplete}
        onDiscTextStyleChange={onDiscTextStyleChange}
        onDiscTextRichTextCommand={onDiscTextRichTextCommand}
        onDiscTextRichTextKeyboardCommand={onDiscTextRichTextKeyboardCommand}
        getDiscTextRichTextCommandState={getDiscTextRichTextCommandState}
        onFixReadability={onFixReadability}
        onApplyDiscTextStylePreset={onApplyDiscTextStylePreset}
        rangeGestures={rangeGestures}
        onApplyDiscTextLayoutPreset={onApplyDiscTextLayoutPreset}
        onResetDiscTextStyle={onResetDiscTextStyle}
        onDiscTextLayoutChange={onDiscTextLayoutChange}
        onDiscTextAlignmentChange={onDiscTextAlignmentChange}
        onDiscTextArcSideChange={onDiscTextArcSideChange}
        onDiscTextVisualAvoidanceChange={onDiscTextVisualAvoidanceChange}
        onResetDiscTextLayout={onResetDiscTextLayout}
        nudgeText={nudgeText}
        onMoveHandlePointerDown={handleDiscTextMoveHandlePointerDown}
        onMoveHandlePointerMove={handleDiscTextPointerMove}
        onMoveHandlePointerUp={handleDiscTextPointerUp}
      />
    </div>
  )
}
