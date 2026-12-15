let active: Animation | undefined

// Briefly identify the real setup control after its disclosure has opened.
// Keep the normal focus indicator intact and don't change layout or tab order.
export function highlightGuidedTarget(control: HTMLElement) {
  if (typeof HTMLElement === 'undefined' || !(control instanceof HTMLElement)) return
  const label = control instanceof HTMLInputElement && ['checkbox', 'file'].includes(control.type)
    ? control.labels?.[0] : null
  const target = label?.offsetWidth ? label : control
  if (!target.animate) return
  active?.cancel()
  const quiet = '0 0 0 2px rgb(125 211 252 / 18%), 0 0 0 rgb(56 189 248 / 0%)'
  const bright = '0 0 0 2px rgb(125 211 252 / 95%), 0 0 12px rgb(56 189 248 / 65%)'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  active = target.animate({ boxShadow: reduced ? [bright, bright] : [quiet, bright, quiet] },
    { duration: 1800, iterations: 2, easing: 'ease-in-out' })
}
