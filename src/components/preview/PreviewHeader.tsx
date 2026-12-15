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

  return (
    <header className="preview-header">
      <div className="preview-pane-label">
        <span>Live Preview</span>
        <strong id={titleId}>{title}</strong>
        {movement && (
          <label className="preview-snap-control"
            title="Snap game logos and straight Disc text while dragging. Use arrows for fine movement or Shift + arrows for larger steps.">
            <input type="checkbox" checked={movement.snap}
              onChange={event => movement.setSnap(event.target.checked)} />
            Snap
          </label>
        )}
        {textSelection && <div role="status" className="preview-text-selection" title={textSelection}>
          {textSelection}
        </div>}
      </div>
      <div className="preview-inspector-host" ref={inspectorRef} />
      <ContextualTextRibbonHost
        active={contextualTextRibbonActive && Boolean(contextualTextRibbonContent)}
      >
        {contextualTextRibbonContent}
      </ContextualTextRibbonHost>
    </header>
  )
}
