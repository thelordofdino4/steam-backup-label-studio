import type { PreviewMovement } from '../../interaction/previewMovement'
import { ContextualTextRibbonHost } from './ContextualTextRibbon'
import { useContextualTextRibbonContent } from './contextualTextRibbonBridgeContext'

export type PreviewHeaderProps = {
  inspectorRef?: (node: HTMLDivElement | null) => void
  textSelection?: string
  movement?: PreviewMovement
  contextualTextRibbonActive?: boolean
  title: string
  titleId: string
}

export function PreviewHeader({
  movement,
  inspectorRef,
  textSelection,
  contextualTextRibbonActive = false,
  title,
  titleId,
}: PreviewHeaderProps) {
  const contextualTextRibbonContent = useContextualTextRibbonContent()

  const guides = movement?.guides
  return (
    <header className="preview-header">
      <div className="preview-pane-label">
        <span>Live Preview</span>
        <strong id={titleId}>{title}</strong>
        {movement && (
          <label className="preview-snap-control"
            title="Drag a game logo or straight Disc text within 1% of center or a placement limit. Disc titles and logos can align. Arrows and sliders stay free.">
            <input type="checkbox" checked={movement.snap}
              onChange={event => movement.setSnap(event.target.checked)} />
            Snap
          </label>
        )}
        {guides ? (
          <div className="preview-snap-feedback" role="status">
            {guides.x && <div>X · {guides.x.label}</div>}
            {guides.y && <div>Y · {guides.y.label}</div>}
          </div>
        ) : textSelection ? (
          <div role="status" className="preview-selection" title={textSelection}>{textSelection}</div>
        ) : <div className="preview-selection-host" ref={inspectorRef} />}
      </div>
      <ContextualTextRibbonHost
        active={contextualTextRibbonActive && Boolean(contextualTextRibbonContent)}
      >
        {contextualTextRibbonContent}
      </ContextualTextRibbonHost>
    </header>
  )
}
