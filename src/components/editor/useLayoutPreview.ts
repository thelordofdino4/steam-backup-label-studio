import { useEffect, useRef, type MouseEvent } from 'react'

// Native popup options do not receive pointer events in WebView2. Preserve
// keyboard selection with a bounded native listbox and preview its rows.
export function useLayoutPreview(show: (id: string) => void, revision?: string) {
  const last = useRef('')
  const active = useRef(show)
  useEffect(() => { active.current = show }, [show])
  useEffect(() => () => {
    if (last.current) active.current('')
    last.current = ''
  }, [revision])
  function preview(value: string) {
    if (last.current === value) return
    last.current = value
    show(value)
  }
  function clear() { preview('') }
  return {
    clear,
    list: {
      size: 4,
      className: 'layout-preview-options',
      onMouseOver(event: MouseEvent<HTMLSelectElement>) {
        if (event.target instanceof HTMLOptionElement) preview(event.target.value)
        else clear()
      },
      onInput(event: { currentTarget: HTMLSelectElement }) { preview(event.currentTarget.value) },
      onMouseLeave: clear,
      onBlur: clear,
      onKeyDown(event: { key: string; preventDefault(): void }) {
        if (event.key === 'Escape' && last.current) {
          event.preventDefault()
          clear()
        }
      },
    },
  }
}
