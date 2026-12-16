import type { DiscTextRangeGestures } from './discInlineTextEditorControls'
import { useState, type CSSProperties, type PointerEvent } from 'react'
import {
  DISC_TEXT_KEYS,
  getDiscTextContent,
  getDiscTextHtmlSource,
  getDiscTextLabel,
  isDiscTextHtmlEnabled,
  isCurvedCopyrightDiscTextLayout,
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
  type DiscTextStyleField,
  type DiscTextStyleSettings,
  type DiscTextStyleValue,
} from '../../discText/styles'
import {
  getStraightDiscTextRenderLayout,
  getStraightDiscTextVisualBounds,
} from '../../discText/renderLayout'
import { getDiscInlineTextEditorGeometryLines } from '../../discText/inlineEditorGeometry'
import {
  getCurvedDiscTextEditorBounds,
  getCurvedDiscTextEditorBoundsFromPaintBoxes,
  getCurvedDiscTextCaretFrame,
  getCurvedDiscTextOffsetForClientPoint,
  getCurvedDiscTextSelectionFrames,
} from '../../discText/curvedInlineEditorGeometry'
import {
  getCurvedDiscTextLineGeometry,
  getCurvedDiscTextPaintBoxes,
} from '../../discText/svgLayer'
import {
  getRenderedCurvedDiscTextGeometry,
  getRenderedCurvedDiscTextOffsetForClientPoint,
} from '../../discText/curvedRenderedTextBoundaries'
import type { DiscTextAvoidanceRegion } from '../../discText/avoidance'
import type { TextMeasureFunction } from '../../discText/renderLayout'
import {
  parseHtmlText,
  type TextContentMode,
} from '../../text/htmlText'
import {
  getProjectMetadataDiscTextValue,
  isMetadataBoundDiscTextKey,
  type DiscTextValueSources,
  type MetadataBoundDiscTextKey,
} from '../../project/metadataDiscText'
import type { ProjectMetadata } from '../../project/projectTypes'
import {
  InlinePreviewTextEditor,
  INLINE_PREVIEW_TEXT_HOST_CLASS,
  type InlinePreviewTextEditorControls,
  type InlinePreviewTextEditorDoneCommit,
  type InlinePreviewTextEditorGeometryAdapter,
} from './InlinePreviewTextEditor'
import {
  createInlinePreviewTextTargetAttributes,
  createDiscInlineTextTargetKey,
} from '../../editor/previewEditableRegistry'
import {
  createDiscInlineTextEditorControls,
  createCurvedDiscTextEditorControls,
} from './discInlineTextEditorControls'
import type { DiscTemplate } from '../../types/template'

export type DiscInlineTextEditorLayerProps = {
  discTextSettings: DiscTextSettings
  discTextValues: DiscTextValues
  discTextValueSources: DiscTextValueSources
  discTextHtmlSources: DiscTextHtmlSources
  discTextStyles: DiscTextStyleSettings
  projectMetadata: ProjectMetadata
  discTextLayout: DiscTextLayoutSettings
  title: string
  steamLogoPlacement: SteamLogoPlacement
  selectedDiscTextKey: DiscTextKey | null
  selectedDiscTemplate: DiscTemplate
  avoidanceRegions: DiscTextAvoidanceRegion[]
  measureText: TextMeasureFunction
  onSelectedDiscTextKeyChange: (key: DiscTextKey | null) => void
  onDiscTextEnabledChange: (key: DiscTextKey, enabled: boolean) => void
  onDiscTextValueChange: (
    key: DiscTextKey,
    value: string,
    options?: { sourceMode?: boolean },
  ) => void
  onDiscTextContentModeChange: (
    key: DiscTextKey,
    contentMode: TextContentMode,
  ) => void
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
  nudgeText: (key: DiscTextKey, delta: { x: number; y: number }) => void
  onMoveHandlePointerDown: (
    event: PointerEvent<Element>,
    key: DiscTextKey,
  ) => void
  onMoveHandlePointerMove: (event: PointerEvent<Element>) => void
  onMoveHandlePointerUp: (event: PointerEvent<Element>) => void
}

function createDiscTextMetadataSourceControl({
  key,
  onUseMetadataDiscTextValue,
  projectMetadata,
  sources,
}: {
  key: DiscTextKey
  onUseMetadataDiscTextValue: (key: MetadataBoundDiscTextKey) => void
  projectMetadata: ProjectMetadata
  sources: DiscTextValueSources
}): NonNullable<InlinePreviewTextEditorControls['utilities']>['metadataSource'] {
  if (!isMetadataBoundDiscTextKey(key)) {
    return undefined
  }

  const metadataValue = getProjectMetadataDiscTextValue(key, projectMetadata)

  if (!metadataValue) {
    return {
      label: 'Game metadata',
      status: 'unavailable',
      statusLabel: 'Metadata unavailable',
    }
  }

  const isManualOverride = sources[key] === 'manual'

  return {
    actionLabel: isManualOverride ? 'Use Game metadata value' : undefined,
    label: 'Game metadata',
    onAction: isManualOverride
      ? () => onUseMetadataDiscTextValue(key)
      : undefined,
    status: isManualOverride ? 'manual' : 'metadata',
    statusLabel: isManualOverride
      ? 'Manual override'
      : 'Using Game metadata/default',
  }
}

type DiscInlineEditorBounds = {
  centerX: number
  centerY: number
  halfWidth: number
  halfHeight: number
}

const DISC_INLINE_EDITOR_MIN_WIDTH_PERCENT = 4

const DISC_TEXT_RENDERED_PREFIXES: Partial<Record<DiscTextKey, string>> = {
  backupDate: 'Backed up ',
  appId: 'Steam App ID ',
  developer: 'Developer: ',
  publisher: 'Publisher: ',
}

function getDiscInlineEditorRawValue(key: DiscTextKey, value: string) {
  const prefix = DISC_TEXT_RENDERED_PREFIXES[key]

  if (prefix && value.startsWith(prefix)) {
    return value.slice(prefix.length)
  }

  return value
}

function getDiscInlineEditorBounds(
  layout: DiscTextLayout,
  renderLayout: ReturnType<typeof getStraightDiscTextRenderLayout>,
  measureText: TextMeasureFunction,
): DiscInlineEditorBounds {
  if (renderLayout.lines.length > 0) {
    return getStraightDiscTextVisualBounds(renderLayout, measureText)
  }

  return {
    centerX: 50 + layout.x,
    centerY: layout.y,
    halfWidth: Math.max(
      DISC_INLINE_EDITOR_MIN_WIDTH_PERCENT / 2,
      Math.min(layout.width / 2, DISC_INLINE_EDITOR_MIN_WIDTH_PERCENT),
    ),
    halfHeight: renderLayout.lineHeight / 2,
  }
}

function getHostStyle({
  bounds,
  renderLayout,
}: {
  bounds: DiscInlineEditorBounds
  renderLayout: ReturnType<typeof getStraightDiscTextRenderLayout>
}) {
  const width = Math.max(0.01, bounds.halfWidth * 2)
  const height = Math.max(0.01, bounds.halfHeight * 2)

  return {
    left: `${bounds.centerX - width / 2}%`,
    top: `${bounds.centerY - height / 2}%`,
    width: `${width}%`,
    height: `${height}%`,
    fontSize: `${renderLayout.fontSize}cqw`,
    lineHeight: `${renderLayout.lineHeight}cqw`,
  } satisfies CSSProperties
}

function getBoundsHostStyle(bounds: DiscInlineEditorBounds) {
  const width = Math.max(0.01, bounds.halfWidth * 2)
  const height = Math.max(0.01, bounds.halfHeight * 2)

  return {
    left: `${bounds.centerX - width / 2}%`,
    top: `${bounds.centerY - height / 2}%`,
    width: `${width}%`,
    height: `${height}%`,
  } satisfies CSSProperties
}

export function DiscInlineTextEditorLayer({
  discTextSettings,
  discTextValues,
  discTextValueSources,
  discTextHtmlSources,
  discTextStyles,
  projectMetadata,
  discTextLayout,
  title,
  steamLogoPlacement,
  selectedDiscTextKey,
  selectedDiscTemplate,
  avoidanceRegions,
  measureText,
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
  nudgeText,
  onMoveHandlePointerDown,
  onMoveHandlePointerMove,
  onMoveHandlePointerUp,
}: DiscInlineTextEditorLayerProps) {
  const [htmlSourceEditorKey, setHtmlSourceEditorKey] =
    useState<DiscTextKey | null>(null)

  return (
    <>
      {DISC_TEXT_KEYS.map((key) => {
        const layout = discTextLayout[key]
        const isSelected = selectedDiscTextKey === key

        if (!isSelected || !discTextSettings[key]) {
          return null
        }

        const text = getDiscTextContent(key, discTextValues, title)
        const hasHtmlSource = isDiscTextHtmlEnabled(discTextHtmlSources, key)
        const htmlDocument = hasHtmlSource
          ? parseHtmlText(getDiscTextHtmlSource(discTextHtmlSources, key, text))
          : null
        const renderedText = htmlDocument?.plainText ?? text

        if (isCurvedCopyrightDiscTextLayout(key, layout)) {
          const isHtmlSourceEditing = htmlSourceEditorKey === key
          const htmlSourceValue = getDiscTextHtmlSource(
            discTextHtmlSources,
            key,
            text,
          )
          const editValue = renderedText
          const curvedPaintBoxInput = {
            key,
            layout,
            measureText,
            placement: steamLogoPlacement,
            richText: htmlDocument ?? undefined,
            safeZoneRadiusPercent:
              (selectedDiscTemplate.safeDiameterMm /
                selectedDiscTemplate.outerDiameterMm) * 50,
            styles: discTextStyles,
            template: selectedDiscTemplate,
            text: renderedText,
          }
          const fallbackBounds = getCurvedDiscTextEditorBounds({
            layout,
            placement: steamLogoPlacement,
            safeZoneRadiusPercent:
              (selectedDiscTemplate.safeDiameterMm /
                  selectedDiscTemplate.outerDiameterMm) * 50,
            template: selectedDiscTemplate,
          })
          const paintBounds = getCurvedDiscTextEditorBoundsFromPaintBoxes({
            boxes: getCurvedDiscTextPaintBoxes(curvedPaintBoxInput),
          })
          const bounds = paintBounds ?? fallbackBounds
          const controls = createCurvedDiscTextEditorControls({
            key,
            layout,
            style: discTextStyles[key],
            metadataSource: createDiscTextMetadataSourceControl({
              key,
              onUseMetadataDiscTextValue,
              projectMetadata,
              sources: discTextValueSources,
            }),
            isHtmlSourceEnabled: isHtmlSourceEditing,
            canChangeArcSide: steamLogoPlacement === 'none',
            onSelectedDiscTextKeyChange,
            onDiscTextEnabledChange,
            onDiscTextStyleChange,
            onApplyDiscTextStylePreset,
            rangeGestures,
            onApplyDiscTextLayoutPreset,
            onResetDiscTextStyle,
            onDiscTextLayoutChange,
            onDiscTextAlignmentChange,
            onDiscTextArcSideChange,
            onDiscTextContentModeChange: (nextKey, contentMode) => {
              if (contentMode === 'html') {
                onDiscTextContentModeChange(nextKey, contentMode)
                setHtmlSourceEditorKey(nextKey)
                return
              }

              setHtmlSourceEditorKey(null)
            },
            onResetDiscTextLayout,
            onDiscTextRichTextCommand,
            getDiscTextRichTextCommandState,
          })
          const targetKey = createDiscInlineTextTargetKey(key)
          const curvedLineGeometry = getCurvedDiscTextLineGeometry({
            key,
            layout,
            measureText,
            placement: steamLogoPlacement,
            richText: htmlDocument ?? undefined,
            safeZoneRadiusPercent:
              (selectedDiscTemplate.safeDiameterMm /
                selectedDiscTemplate.outerDiameterMm) * 50,
            styles: discTextStyles,
            template: selectedDiscTemplate,
            text: renderedText,
          })
          const curvedLines = curvedLineGeometry.length > 0
            ? curvedLineGeometry.map((line) => ({ text: line.text }))
            : [{ text }]
          const curvedGeometry = {
            bounds,
            lines: curvedLineGeometry,
          }
          const geometryAdapter: InlinePreviewTextEditorGeometryAdapter = {
            getInteractionElements: () => {
              if (typeof document === 'undefined') {
                return []
              }

              return Array.from(
                document.querySelectorAll(
                  `[data-smoke-id="disc-text-layer-hit-target"] text[data-disc-text-key="${key}"]`,
                ),
              )
            },
            getOffsetForClientPoint: ({
              clientX,
              clientY,
              hostHeight,
              hostRect,
              hostWidth,
            }) =>
              getRenderedCurvedDiscTextOffsetForClientPoint({
                clientX,
                clientY,
                geometry: curvedGeometry,
                key,
              }) ?? getCurvedDiscTextOffsetForClientPoint({
                clientX,
                clientY,
                geometry: curvedGeometry,
                hostHeight,
                hostRect,
                hostWidth,
              }),
            getCaretFrame: ({
              caretValue,
              hostHeight,
              hostWidth,
              lines,
              selectionFocus,
            }) =>
              getCurvedDiscTextCaretFrame({
                caretValue,
                geometry:
                  getRenderedCurvedDiscTextGeometry({
                    geometry: curvedGeometry,
                    key,
                  }) ?? curvedGeometry,
                hostHeight,
                hostWidth,
                lines,
                selectionFocus,
              }),
            getSelectionFrames: ({
              caretValue,
              hostHeight,
              hostWidth,
              lines,
              selection,
            }) =>
              getCurvedDiscTextSelectionFrames({
                caretValue,
                geometry:
                  getRenderedCurvedDiscTextGeometry({
                    geometry: curvedGeometry,
                    key,
                  }) ?? curvedGeometry,
                hostHeight,
                hostWidth,
                lines,
                selection,
              }),
          }

          return (
            <div
              key={key}
              className={[
                'disc-inline-text-host',
                'disc-inline-text-host--curved',
                INLINE_PREVIEW_TEXT_HOST_CLASS,
                'is-editing',
                isHtmlSourceEditing ? 'is-html-source' : '',
                renderedText.trim().length === 0 ? 'is-empty' : '',
              ].filter(Boolean).join(' ')}
              data-smoke-id={`disc-inline-text-${key}`}
              {...createInlinePreviewTextTargetAttributes(targetKey)}
              style={getBoundsHostStyle(bounds)}
              onPointerDown={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onSelectedDiscTextKeyChange(key)
              }}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onSelectedDiscTextKeyChange(key)
              }}
            >
              <InlinePreviewTextEditor
                ariaLabel={`Edit ${getDiscTextLabel(key)}`}
                caretValue={editValue}
                controls={controls}
                geometryAdapter={geometryAdapter}
                inputMode="adapter"
                lines={curvedLines}
                sourceValue={htmlSourceValue}
                sourceMode={isHtmlSourceEditing}
                targetKey={targetKey}
                value={editValue}
                onValueChange={(value, options) =>
                  onDiscTextValueChange(key, value, options)}
                onMoveHandlePointerDown={(event) =>
                  onMoveHandlePointerDown(event, key)}
                onMoveHandlePointerMove={onMoveHandlePointerMove}
                onMoveHandlePointerUp={onMoveHandlePointerUp}
                onDone={(commit) => {
                  onDiscTextEditComplete(key, commit)
                  onSelectedDiscTextKeyChange(null)
                  setHtmlSourceEditorKey(null)
                }}
              />
            </div>
          )
        }

        const isHtmlSourceEditing = htmlSourceEditorKey === key
        const htmlSourceValue = getDiscTextHtmlSource(
          discTextHtmlSources,
          key,
          text,
        )
        const editValue = hasHtmlSource
          ? parseHtmlText(htmlSourceValue).plainText
          : text
        const textAvoidanceRegions = avoidanceRegions.filter(
          (region) => region.sourceDiscTextKey !== key,
        )
        const renderLayout = getStraightDiscTextRenderLayout(
          key,
          renderedText,
          layout,
          measureText,
          discTextStyles,
          {
            avoidanceRegions: textAvoidanceRegions,
            richText: htmlDocument ?? undefined,
            template: selectedDiscTemplate,
          },
        )
        const bounds = getDiscInlineEditorBounds(
          layout,
          renderLayout,
          measureText,
        )
        const hostStyle = getHostStyle({ bounds, renderLayout })
        const geometryLines = getDiscInlineTextEditorGeometryLines({
          bounds,
          measureText,
          renderLayout,
        })
        const isEmptyText = renderedText.trim().length === 0
        const targetKey = createDiscInlineTextTargetKey(key)
        const controls = createDiscInlineTextEditorControls({
          fixReadability: onFixReadability && !isEmptyText && !isHtmlSourceEditing
            ? () => onFixReadability(key, renderLayout)
            : undefined,
          key,
          layout,
          style: discTextStyles[key],
          metadataSource: createDiscTextMetadataSourceControl({
            key,
            onUseMetadataDiscTextValue,
            projectMetadata,
            sources: discTextValueSources,
          }),
          onSelectedDiscTextKeyChange,
          onDiscTextEnabledChange,
          onDiscTextStyleChange,
          onDiscTextRichTextCommand,
          getDiscTextRichTextCommandState,
          onApplyDiscTextStylePreset,
          rangeGestures,
          onApplyDiscTextLayoutPreset,
          onResetDiscTextStyle,
          onDiscTextLayoutChange,
          onDiscTextAlignmentChange,
          onDiscTextVisualAvoidanceChange,
          onResetDiscTextLayout,
          isHtmlSourceEnabled: isHtmlSourceEditing,
          onDiscTextContentModeChange: (nextKey, contentMode) => {
            if (contentMode === 'html') {
              onDiscTextContentModeChange(nextKey, contentMode)
              setHtmlSourceEditorKey(nextKey)
              return
            }

            setHtmlSourceEditorKey(null)
          },
        })

        return (
          <div
            key={key}
            className={[
              'disc-inline-text-host',
              INLINE_PREVIEW_TEXT_HOST_CLASS,
              'is-editing',
              isHtmlSourceEditing ? 'is-html-source' : '',
              isEmptyText ? 'is-empty' : '',
            ].filter(Boolean).join(' ')}
            data-smoke-id={`disc-inline-text-${key}`}
            {...createInlinePreviewTextTargetAttributes(targetKey)}
            style={hostStyle}
            onPointerDown={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onSelectedDiscTextKeyChange(key)
            }}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onSelectedDiscTextKeyChange(key)
            }}
          >
            <InlinePreviewTextEditor
              ariaLabel={`Edit ${getDiscTextLabel(key)}`}
              caretValue={editValue}
              controls={controls}
              onNudge={isHtmlSourceEditing ? undefined : delta => nudgeText(key, delta)}
              geometryLines={geometryLines}
              inputMode="adapter"
              lines={renderLayout.lines}
              sourceValue={htmlSourceValue}
              sourceMode={isHtmlSourceEditing}
              targetKey={targetKey}
              value={editValue}
              onValueChange={(value, options) =>
                onDiscTextValueChange(
                  key,
                  isHtmlSourceEditing
                    ? value
                    : hasHtmlSource
                      ? value
                      : getDiscInlineEditorRawValue(key, value),
                  options,
                )}
              onMoveHandlePointerDown={(event) =>
                onMoveHandlePointerDown(event, key)}
              onMoveHandlePointerMove={onMoveHandlePointerMove}
              onMoveHandlePointerUp={onMoveHandlePointerUp}
              onRichTextKeyboardCommand={(command, selection) =>
                onDiscTextRichTextKeyboardCommand(key, command, selection)}
              onDone={(commit) => {
                onDiscTextEditComplete(key, commit)
                onSelectedDiscTextKeyChange(null)
                setHtmlSourceEditorKey(null)
              }}
            />
          </div>
        )
      })}
    </>
  )
}
