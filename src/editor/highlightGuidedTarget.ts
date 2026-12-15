let active: Animation | undefined

// Briefly identify the real setup control after its disclosure has opened.
// Keep the normal focus indicator intact and don't change layout or tab order.
export function highlightGuidedTarget(control: HTMLElement) {
  if (typeof HTMLElement === 'undefined' || !(control instanceof HTMLElement)) return
  const label = control instanceof HTMLInputElement && ['checkbox', 'file'].includes(control.type)
    ? control.labels?.[0] : null
  const target = label?.offsetWidth ? label : control
  // Opening a long role scrolls its heading into view. The actual picker
  // (or its visible label) can still be several screens below that heading.
  const viewport = target.closest('aside')?.getBoundingClientRect()
  const box = target.getBoundingClientRect()
  if (box.top < Math.max(0, viewport?.top ?? 0) ||
    box.bottom > Math.min(window.innerHeight, viewport?.bottom ?? window.innerHeight)) {
    target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
  }
  if (!target.animate) return
  active?.cancel()
  const quiet = '0 0 0 2px rgb(125 211 252 / 18%), 0 0 0 rgb(56 189 248 / 0%)'
  const bright = '0 0 0 2px rgb(125 211 252 / 95%), 0 0 12px rgb(56 189 248 / 65%)'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  active = target.animate({ boxShadow: reduced ? [bright, bright] : [quiet, bright, quiet] },
    { duration: 1800, iterations: 2, easing: 'ease-in-out' })
}
