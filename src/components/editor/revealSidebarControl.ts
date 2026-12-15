// Open only the existing disclosures on the path to this control. A mark's
// placement label points at its slider, including when the card was collapsed.
export function revealSidebarControl(id: string) {
  const anchor = document.getElementById(id)
  const control = anchor instanceof HTMLLabelElement ? anchor.control : anchor
  if (!control || !control.closest('aside.sidebar') || control.matches(':disabled')) return
  for (let node = control.parentElement; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement) node.open = true
  }
  control.focus({ preventScroll: true })
  control.scrollIntoView({ block: 'center', inline: 'nearest' })
}
