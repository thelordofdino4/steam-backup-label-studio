import { createPortal } from 'react-dom'
import type { InspectorResolver } from '../../editor/previewInspector'
import { previewNudgeDelta, type PreviewMovement } from '../../interaction/previewMovement'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import {
  findClosestPreviewEditableElement,
  findPreviewEditableElementsById,
  getPreviewElementOverlayUnionRect,
  type PreviewEditableElement,
  type PreviewElementOverlayRect,
} from '../../editor/previewElementOverlay'

export type PreviewElementOverlayProps = {
  inspectorHost?: HTMLDivElement | null
  resolveInspector?: InspectorResolver
  movement?: PreviewMovement
  previewRef: RefObject<HTMLElement | null>
}

type OverlayBoxState = {
  element: PreviewEditableElement
  rect: PreviewElementOverlayRect
}

function isSameEditableElement(
  left: PreviewEditableElement | null,
  right: PreviewEditableElement | null,
) {
  return left?.id === right?.id &&
    left?.label === right?.label &&
    left?.kind === right?.kind
}

function setEditableElementState(
  setter: (updater: (current: PreviewEditableElement | null) => PreviewEditableElement | null) => void,
  nextElement: PreviewEditableElement | null,
) {
  setter((current) =>
    isSameEditableElement(current, nextElement) ? current : nextElement)
}

function toOverlayBoxState(
  previewElement: HTMLElement,
  editableElement: PreviewEditableElement | null,
): OverlayBoxState | null {
  if (!editableElement) {
    return null
  }

  const elements = findPreviewEditableElementsById(
    previewElement,
    editableElement.id,
  )
  const rect = getPreviewElementOverlayUnionRect(
    previewElement.getBoundingClientRect(),
    elements.map((element) => element.getBoundingClientRect()),
    {
      width: previewElement.offsetWidth,
      height: previewElement.offsetHeight,
    },
  )

  return rect ? { element: editableElement, rect } : null
}

function sameBox(left: OverlayBoxState | null, right: OverlayBoxState | null) {
  return left?.element.id === right?.element.id && left?.rect.left === right?.rect.left &&
    left?.rect.top === right?.rect.top && left?.rect.width === right?.rect.width && left?.rect.height === right?.rect.height
}

function usePreviewElementOverlayState({
  previewRef, movement, inspectorHost, resolveInspector,
}: PreviewElementOverlayProps) {
  const [hoveredElement, setHoveredElement] =
    useState<PreviewEditableElement | null>(null)
  const [selectedElement, setSelectedElement] =
    useState<PreviewEditableElement | null>(null)
  const [hoveredBox, setHoveredBox] = useState<OverlayBoxState | null>(null)
  const [selectedBox, setSelectedBox] = useState<OverlayBoxState | null>(null)
  const target = selectedElement && resolveInspector?.(selectedElement.id)
  const hidden = target?.visible === false
  const animationFrameRef = useRef<number | null>(null)

  const measureActiveElements = useCallback(() => {
    const previewElement = previewRef.current

    if (!previewElement) {
      setHoveredBox(null)
      setSelectedBox(null)
      return
    }

    const hover = toOverlayBoxState(previewElement, hoveredElement)
    const selection = toOverlayBoxState(previewElement, selectedElement)
    setHoveredBox(current => sameBox(current, hover) ? current : hover)
    setSelectedBox(current => sameBox(current, selection) ? current : selection)
    // Keep Show reachable when the selection's owner intentionally stops rendering it.
    if (selectedElement && !selection && !hidden) setSelectedElement(null)
  }, [hidden, hoveredElement, previewRef, selectedElement])

  const scheduleMeasure = useCallback(() => {
    if (typeof window === 'undefined') {
      return
    }

    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
    }

    animationFrameRef.current = window.requestAnimationFrame(() => {
      animationFrameRef.current = null
      measureActiveElements()
    })
  }, [measureActiveElements])

  useLayoutEffect(() => {
    scheduleMeasure()
  })

  useEffect(
    () => () => {
      if (
        typeof window !== 'undefined' &&
        animationFrameRef.current !== null
      ) {
        window.cancelAnimationFrame(animationFrameRef.current)
      }
    },
    [],
  )

  useEffect(() => {
    const previewElement = previewRef.current

    if (!previewElement) {
      return undefined
    }

    function handlePointerOver(event: PointerEvent | MouseEvent) {
      const match = findClosestPreviewEditableElement(event.target)

      setEditableElementState(setHoveredElement, match?.editableElement ?? null)
      scheduleMeasure()
    }

    function handlePointerOut(event: PointerEvent | MouseEvent) {
      const currentMatch = findClosestPreviewEditableElement(event.target)
      if (!currentMatch) {
        return
      }

      if (
        event.relatedTarget instanceof Node &&
        currentMatch.element.contains(event.relatedTarget)
      ) {
        return
      }

      setEditableElementState(setHoveredElement, null)
      scheduleMeasure()
    }

    function canSelect(id: string) {
      return movement?.supports(id) || Boolean(resolveInspector?.(id))
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary || event.defaultPrevented) return
      const match = findClosestPreviewEditableElement(event.target)
      setEditableElementState(setSelectedElement, match?.editableElement ?? null)
      if (match && canSelect(match.editableElement.id)) {
        event.preventDefault()
        previewElement?.focus({ preventScroll: true })
      }
      scheduleMeasure()
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || !previewElement ||
          event.target !== previewElement || document.activeElement !== previewElement ||
          !selectedElement || !canSelect(selectedElement.id)) return
      if (event.key === 'Escape') {
        setSelectedElement(null)
        return
      }
      if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const action = inspectorHost?.querySelector('button')
        if (action) {
          event.preventDefault()
          action.focus({ preventScroll: true })
        }
        return
      }
      if (!movement?.supports(selectedElement.id)) return
      const delta = previewNudgeDelta(event)
      if (!delta || !findPreviewEditableElementsById(previewElement, selectedElement.id).length) return
      event.preventDefault()
      event.stopPropagation()
      movement.nudge(selectedElement.id, delta)
    }

    function clearPointerInteraction(event: PointerEvent) {
      setEditableElementState(setHoveredElement, null)
      setHoveredBox(null)
      if (event.type !== 'pointercancel' && inspectorHost?.contains(document.activeElement)) return
      if (event.type === 'pointercancel' || document.activeElement !== previewElement ||
          !selectedElement || !canSelect(selectedElement.id)) {
        setSelectedElement(null)
        setSelectedBox(null)
      }
    }

    function handlePointerMove(event: PointerEvent | MouseEvent) {
      const match = findClosestPreviewEditableElement(event.target)

      setEditableElementState(setHoveredElement, match?.editableElement ?? null)
      scheduleMeasure()
    }

    function handleFocusIn(event: FocusEvent) {
      const match = findClosestPreviewEditableElement(event.target)

      if (match) {
        setEditableElementState(setHoveredElement, match.editableElement)
        scheduleMeasure()
      }
    }

    function handleFocusOut(event: FocusEvent) {
      if (event.target === previewElement &&
          !(event.relatedTarget instanceof Node && inspectorHost?.contains(event.relatedTarget))) {
        setSelectedElement(null)
      }
      const currentMatch = findClosestPreviewEditableElement(event.target)
      if (!currentMatch) {
        return
      }

      if (
        event.relatedTarget instanceof Node &&
        currentMatch.element.contains(event.relatedTarget)
      ) {
        return
      }

      setEditableElementState(setHoveredElement, null)
      scheduleMeasure()
    }

    previewElement.addEventListener('pointerover', handlePointerOver)
    previewElement.addEventListener('pointerout', handlePointerOut)
    previewElement.addEventListener('mouseover', handlePointerOver)
    previewElement.addEventListener('mouseout', handlePointerOut)
    previewElement.addEventListener('pointerdown', handlePointerDown, true)
    previewElement.addEventListener('pointermove', handlePointerMove, true)
    previewElement.addEventListener('mousemove', handlePointerMove, true)
    previewElement.addEventListener('pointerup', clearPointerInteraction, true)
    previewElement.addEventListener('pointercancel', clearPointerInteraction, true)
    window.addEventListener('pointerup', clearPointerInteraction, true)
    window.addEventListener('pointercancel', clearPointerInteraction, true)
    previewElement.addEventListener('keydown', handleKeyDown)
    previewElement.addEventListener('focusin', handleFocusIn)
    previewElement.addEventListener('focusout', handleFocusOut)
    window.addEventListener('resize', scheduleMeasure)

    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleMeasure)
    resizeObserver?.observe(previewElement)

    return () => {
      previewElement.removeEventListener('pointerover', handlePointerOver)
      previewElement.removeEventListener('pointerout', handlePointerOut)
      previewElement.removeEventListener('mouseover', handlePointerOver)
      previewElement.removeEventListener('mouseout', handlePointerOut)
      previewElement.removeEventListener('pointerdown', handlePointerDown, true)
      previewElement.removeEventListener('pointermove', handlePointerMove, true)
      previewElement.removeEventListener('mousemove', handlePointerMove, true)
      previewElement.removeEventListener('pointerup', clearPointerInteraction, true)
      previewElement.removeEventListener('pointercancel', clearPointerInteraction, true)
      window.removeEventListener('pointerup', clearPointerInteraction, true)
      window.removeEventListener('pointercancel', clearPointerInteraction, true)
      previewElement.removeEventListener('keydown', handleKeyDown)
      previewElement.removeEventListener('focusin', handleFocusIn)
      previewElement.removeEventListener('focusout', handleFocusOut)
      window.removeEventListener('resize', scheduleMeasure)
      resizeObserver?.disconnect()
    }
  }, [inspectorHost, movement, previewRef, resolveInspector, scheduleMeasure, selectedElement])

  return { hoveredBox, selectedBox, target, clearSelection: () => setSelectedElement(null) }
}

function OverlayBox({
  box,
  state,
}: {
  box: OverlayBoxState
  state: 'hovered' | 'selected'
}) {
  return (
    <div
      className={`preview-element-outline preview-element-outline--${state}`}
      data-preview-element-outline-id={box.element.id}
      data-preview-element-outline-kind={box.element.kind}
      style={{
        height: `${box.rect.height}px`,
        left: `${box.rect.left}px`,
        top: `${box.rect.top}px`,
        width: `${box.rect.width}px`,
      }}
    />
  )
}

export function PreviewElementOverlay(props: PreviewElementOverlayProps) {
  const { inspectorHost, previewRef } = props
  const { hoveredBox, selectedBox, target, clearSelection } = usePreviewElementOverlayState(props)
  const shouldRenderHoveredBox =
    hoveredBox && hoveredBox.element.id !== selectedBox?.element.id

  return (
    <>
      {target && inspectorHost && createPortal(
        <div className="preview-inspector" role="group" aria-label="Selected element"
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== previewRef.current) {
              clearSelection()
            }
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault()
              clearSelection()
              previewRef.current?.focus({ preventScroll: true })
            }
          }}>
          <div role="status" title={target.breadcrumb}>{target.breadcrumb}</div>
          <button type="button" onClick={() => target.setVisible(!target.visible)}>
            {target.visible ? 'Hide' : 'Show'}
          </button>
          {target.reset && (
            <button type="button" disabled={!target.visible} onClick={target.reset}>Reset placement</button>
          )}
        </div>, inspectorHost)}
      {(hoveredBox || selectedBox) && (
        <div className="preview-element-overlay-layer" aria-hidden="true">
          {shouldRenderHoveredBox ? (
            <OverlayBox box={hoveredBox} state="hovered" />
          ) : null}
          {selectedBox ? <OverlayBox box={selectedBox} state="selected" /> : null}
        </div>
      )}
    </>
  )
}
