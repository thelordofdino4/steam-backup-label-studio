import { useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { findClosestPreviewEditableElement, findPreviewEditableElementsById } from '../../editor/previewElementOverlay'
import type { PreviewCommands, PreviewHit } from '../../editor/previewQuickActions'

type MenuAnchor = { hit: PreviewHit; left: number; top: number }

export function PreviewContextMenu({ previewRef, commands, selectedId }: {
  previewRef: RefObject<HTMLElement | null>
  commands: PreviewCommands
  selectedId?: string
}) {
  const [open, setOpen] = useState<MenuAnchor | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const items = open ? commands(open.hit) : []

  useLayoutEffect(() => {
    const preview = previewRef.current
    if (!preview) return
    // Editable text, the guide setup menu and other controls own their input.
    function owns(event: Event) {
      return !event.defaultPrevented && event.target instanceof Element &&
        !event.target.closest('button, textarea, input, select, [role="menu"], [contenteditable], [data-inline-preview-text-target]')
    }
    function openMenu(event: MouseEvent | KeyboardEvent) {
      if (!preview || !owns(event)) return
      const keyboard = event instanceof KeyboardEvent
      if (keyboard && (event.isComposing || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')))) return
      const bounds = preview.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const selected = keyboard && selectedId ? findPreviewEditableElementsById(preview, selectedId)[0] : null
      const anchor = selected?.getBoundingClientRect() ?? bounds
      const left = keyboard ? anchor.left + anchor.width / 2 : event.clientX
      const top = keyboard ? anchor.top + anchor.height / 2 : event.clientY
      const id = selected ? selectedId : findClosestPreviewEditableElement(event.target)?.editableElement.id
      const hit = { id, keyboard, x: (left - bounds.left) / bounds.width, y: (top - bounds.top) / bounds.height }
      if (!commands(hit).length) return
      event.preventDefault()
      event.stopPropagation()
      setOpen({ hit, left, top })
    }
    function interceptSecondary(event: PointerEvent) {
      // Legacy text hit layers start editing on pointerdown, before contextmenu.
      if (event.button === 2 && owns(event)) event.stopPropagation()
    }
    preview.addEventListener('pointerdown', interceptSecondary, true)
    preview.addEventListener('contextmenu', openMenu, true)
    preview.addEventListener('keydown', openMenu, true)
    return () => {
      preview.removeEventListener('pointerdown', interceptSecondary, true)
      preview.removeEventListener('contextmenu', openMenu, true)
      preview.removeEventListener('keydown', openMenu, true)
    }
  }, [commands, previewRef, selectedId])

  useLayoutEffect(() => {
    const panel = menu.current
    if (!open || !panel) return
    const fit = (value: number, limit: number) => Math.max(6, Math.min(value, limit - 6)) + 'px'
    panel.style.left = fit(open.left, window.innerWidth - panel.offsetWidth)
    panel.style.top = fit(open.top, window.innerHeight - panel.offsetHeight)
    panel.querySelector('button')?.focus({ preventScroll: true })
    const dismiss = () => setOpen(null)
    function outside(event: Event) {
      if (event.target instanceof Node && !panel?.contains(event.target)) dismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    window.addEventListener('resize', dismiss)
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('blur', dismiss)
    }
  }, [open])

  function close() {
    setOpen(null)
    previewRef.current?.focus({ preventScroll: true })
  }

  function navigate(event: ReactKeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.findIndex(button => button === document.activeElement)
    const key = event.key
    if (key === 'Tab') {
      close()
      return
    }
    if (key !== 'Escape' && key !== 'Home' && key !== 'End' && key !== 'ArrowDown' && key !== 'ArrowUp') return
    event.preventDefault()
    event.stopPropagation()
    if (key === 'Escape') return close()
    const next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1
      : (index + (key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  if (!open || !items.length) return null
  return createPortal(
    <div className="preview-context-menu" ref={menu} role="menu" aria-label="Preview actions"
      onKeyDown={navigate} onContextMenu={event => event.preventDefault()}>
      {items.map(item => (
        <button type="button" key={item.label} role="menuitem" tabIndex={-1} onClick={() => {
          close()
          item.run()
        }}>{item.label}</button>
      ))}
    </div>, document.body,
  )
}
