import { useId } from 'react'
import type {
  DiscGuidedPlaceholderViewModel,
} from '../../guidedPresets/discGuidedPlaceholderViewModel'
import {
  fitGuideLabel,
  getDiscGuidedPlaceholderLabelLines,
} from './discGuidedPlaceholderLabels.ts'

type DiscGuidedPlaceholderOverlayProps = {
  placeholders: readonly DiscGuidedPlaceholderViewModel[]
  physicalCenterHolePercent: number
}

type DiscGuidedPlaceholderVisualLayerProps = {
  layer: DiscGuidedPlaceholderViewModel['visualLayer']
  placeholders: readonly DiscGuidedPlaceholderViewModel[]
  physicalCenterHolePercent: number
}

function getGeometryBounds(
  geometry: DiscGuidedPlaceholderViewModel['visualGeometry'],
) {
  return {
    x: geometry.centerXPercent - geometry.widthPercent / 2,
    y: geometry.centerYPercent - geometry.heightPercent / 2,
  }
}

export function DiscGuidedPlaceholderVisualLayer({
  layer,
  placeholders,
  physicalCenterHolePercent,
}: DiscGuidedPlaceholderVisualLayerProps) {
  const maskId = `disc-guided-placeholder-${layer}-mask-${useId().replaceAll(':', '')}`

  if (placeholders.length === 0) {
    return null
  }

  return (
    <svg
      aria-hidden="true"
      className={`disc-guided-placeholder-overlay disc-guided-placeholder-overlay--${layer}`}
      focusable="false"
      viewBox="0 0 100 100"
    >
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="100"
          height="100"
        >
          <rect x="0" y="0" width="100" height="100" fill="black" />
          <circle cx="50" cy="50" r="50" fill="white" />
          <circle
            cx="50"
            cy="50"
            r={physicalCenterHolePercent / 2}
            fill="black"
          />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`}>
        {placeholders.map(({
          actionGeometry,
          label,
          lifecycle,
          slotId,
          visualGeometry,
        }) => {
          const visualBounds = getGeometryBounds(visualGeometry)
          const visualRotation = visualGeometry.rotationDegrees ?? 0
          const labelRotation = actionGeometry.rotationDegrees ?? 0
          const labelLines = getDiscGuidedPlaceholderLabelLines(label)
          const { fontSize, lineHeight, firstOffset } = fitGuideLabel(labelLines, lifecycle === 'suggested',
            actionGeometry.widthPercent, actionGeometry.heightPercent)

          return (
            <g key={slotId} data-guided-slot-id={slotId}>
              <rect
                x={visualBounds.x}
                y={visualBounds.y}
                width={visualGeometry.widthPercent}
                height={visualGeometry.heightPercent}
                transform={`rotate(${visualRotation} ${visualGeometry.centerXPercent} ${visualGeometry.centerYPercent})`}
                rx={layer === 'background' && visualGeometry.widthPercent === 100 ? 50 : 0.7}
                className={[
                    'disc-guided-placeholder-shape',
                    lifecycle === 'suggested'
                      ? 'disc-guided-placeholder-shape--suggested'
                      : '',
                  ].filter(Boolean).join(' ')}
              />
              <text
                className="disc-guided-placeholder-label"
                fontSize={fontSize}
                ref={node => {
                  if (!node || !node.getBBox) return
                  // Check the actual installed font, including wide glyphs. SVG
                  // coordinates are independent of WebView zoom and display DPI.
                  node.setAttribute('font-size', String(fontSize))
                  const bounds = node.getBBox()
                  const halfWidth = Math.max(actionGeometry.centerXPercent - bounds.x,
                    bounds.x + bounds.width - actionGeometry.centerXPercent)
                  const halfHeight = Math.max(actionGeometry.centerYPercent - bounds.y,
                    bounds.y + bounds.height - actionGeometry.centerYPercent)
                  const fit = Math.min(1, actionGeometry.widthPercent * 0.44 / halfWidth,
                    actionGeometry.heightPercent * 0.43 / halfHeight)
                  if (fit < 1) node.setAttribute('font-size', String(fontSize * fit))
                }}
                x={actionGeometry.centerXPercent}
                y={actionGeometry.centerYPercent}
                transform={`rotate(${labelRotation} ${actionGeometry.centerXPercent} ${actionGeometry.centerYPercent})`}
              >
                {labelLines.map((line, index) => (
                  <tspan
                    key={line}
                    x={actionGeometry.centerXPercent}
                    dy={String((index === 0 ? firstOffset : lineHeight) / fontSize) + 'em'}
                  >
                    {line}
                  </tspan>
                ))}
                {lifecycle === 'suggested' ? (
                  <tspan
                    className="disc-guided-placeholder-suggested-label"
                    x={actionGeometry.centerXPercent}
                    dy={String(lineHeight / (fontSize * 0.85)) + 'em'}
                  >
                    Suggested
                  </tspan>
                ) : null}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}

export function DiscGuidedPlaceholderOverlay({
  placeholders,
  physicalCenterHolePercent,
}: DiscGuidedPlaceholderOverlayProps) {
  if (placeholders.length === 0) {
    return null
  }

  const backgroundPlaceholders = placeholders.filter(
    ({ visualLayer }) => visualLayer === 'background',
  )
  const foregroundPlaceholders = placeholders.filter(
    ({ visualLayer }) => visualLayer === 'foreground',
  )

  return (
    <>
      <DiscGuidedPlaceholderVisualLayer
        layer="background"
        placeholders={backgroundPlaceholders}
        physicalCenterHolePercent={physicalCenterHolePercent}
      />
      <DiscGuidedPlaceholderVisualLayer
        layer="foreground"
        placeholders={foregroundPlaceholders}
        physicalCenterHolePercent={physicalCenterHolePercent}
      />
    </>
  )
}
