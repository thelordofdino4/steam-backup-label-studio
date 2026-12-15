import { PreviewContextMenu } from './PreviewContextMenu'
import type { PreviewCommands } from '../../editor/previewQuickActions'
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
  commands?: PreviewCommands
  menuRevision?: number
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
  previewRef, movement, resolveInspector, commands,
}: PreviewElementOverlayProps) {
  const [hoveredElement, setHoveredElement] =
    useState<PreviewEditableElement | null>(null)
  const [selectedElement, setSelectedElement] =
    useState<PreviewEditableElement | null>(null)
  const [hoveredBox, setHoveredBox] = useState<OverlayBoxState | null>(null)
  const [selectedBox, setSelectedBox] = useState<OverlayBoxState | null>(null)
  const target = selectedElement && resolveInspector?.(selectedElement.id)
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
    if (selectedElement && !selection) setSelectedElement(null)
  }, [hoveredElement, previewRef, selectedElement])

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

    function canSelect({ id, kind }: PreviewEditableElement) {
      // An image can have Settings without a nudge adapter. Text retains
      // its original pointer handling for word selection and caret placement.
      return movement?.supports(id) || Boolean(resolveInspector?.(id)) ||
        (kind !== 'text' && commands?.({ id, keyboard: true, x: 0, y: 0 }).some(item => item.settings))
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary || event.defaultPrevented) return
      const match = findClosestPreviewEditableElement(event.target)
      setEditableElementState(setSelectedElement, match?.editableElement ?? null)
      if (match && canSelect(match.editableElement)) {
        event.preventDefault()
        previewElement?.focus({ preventScroll: true })
      }
      scheduleMeasure()
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || !previewElement ||
          event.target !== previewElement || document.activeElement !== previewElement ||
          !selectedElement || !canSelect(selectedElement)) return
      if (event.key === 'Escape') {
        setSelectedElement(null)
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
      if (event.type === 'pointercancel' || document.activeElement !== previewElement ||
          !selectedElement || !canSelect(selectedElement)) {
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
      if (event.target === previewElement) setSelectedElement(null)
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
  }, [commands, movement, previewRef, resolveInspector, scheduleMeasure, selectedElement])

  return { hoveredBox, selectedBox, target, selectedId: selectedElement?.id }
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
  const { inspectorHost, movement } = props
  const { hoveredBox, selectedBox, target, selectedId } = usePreviewElementOverlayState(props)
  const shouldRenderHoveredBox =
    hoveredBox && hoveredBox.element.id !== selectedBox?.element.id

  return (
    <>
      {props.commands && <PreviewContextMenu key={props.menuRevision}
        previewRef={props.previewRef} commands={props.commands} selectedId={selectedId} />}
      {target && inspectorHost && createPortal(
        <div className="preview-selection" role="status" title={target}>{target}</div>, inspectorHost)}
      {(hoveredBox || selectedBox || movement?.guides) && (
        <div className="preview-element-overlay-layer" aria-hidden="true">
          {movement?.guides?.x && <div className="preview-snap-line-x" style={{ left: movement.guides.x.percent + '%' }} />}
          {movement?.guides?.y && <div className="preview-snap-line-y" style={{ top: movement.guides.y.percent + '%' }} />}
          {shouldRenderHoveredBox ? (
            <OverlayBox box={hoveredBox} state="hovered" />
          ) : null}
          {selectedBox ? <OverlayBox box={selectedBox} state="selected" /> : null}
        </div>
      )}
    </>
  )
}
