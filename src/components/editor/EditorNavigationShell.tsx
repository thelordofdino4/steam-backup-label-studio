import type { KeyboardEvent, ReactNode } from 'react'
import { EditorInspectorDepthContext } from './editorInspectorContext'
import type {
  CaseInsertNavigationSurfaceId,
} from '../../editor/editorNavigationShell.ts'
import {
  EditorPanel,
  type EditorPanelProps,
} from './EditorPanel.tsx'
import {
  EDITOR_NAVIGATION_SHELL_SMOKE_IDS,
  getCaseInsertNavigationSurfaceTabItems,
} from './editorNavigationShellViewModel.ts'

type EditorNavigationRolePanelControlProps = Pick<
  EditorPanelProps,
  'open' | 'onOpenChange' | 'detailsRef' | 'summaryRef'
>

export type EditorNavigationRolePanelProps =
  EditorNavigationRolePanelControlProps & {
    children?: ReactNode
    label: string
    smokeId: string
  }

export type CaseInsertSurfaceTabsProps = {
  activeSurfaceId: CaseInsertNavigationSurfaceId
  onSurfaceChange: (surfaceId: CaseInsertNavigationSurfaceId) => void
  supportedSurfaceIds?: readonly CaseInsertNavigationSurfaceId[]
  trailingAction?: ReactNode
}

export function CaseInsertSurfaceTabs({
  activeSurfaceId,
  onSurfaceChange,
  supportedSurfaceIds,
  trailingAction,
}: CaseInsertSurfaceTabsProps) {
  const surfaceItems = getCaseInsertNavigationSurfaceTabItems(
    activeSurfaceId,
    supportedSurfaceIds,
  )

  function navigateWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const index = surfaceItems.findIndex(item => item.active)
    let nextIndex: number
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % surfaceItems.length
        break
      case 'ArrowLeft':
        nextIndex = (index + surfaceItems.length - 1) % surfaceItems.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = surfaceItems.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    const next = surfaceItems[nextIndex]
    const tab = event.currentTarget.querySelector<HTMLButtonElement>(`#case-surface-${next.id}`)
    tab?.focus({ preventScroll: true })
    onSurfaceChange(next.id)
  }

  if (!surfaceItems.length) return null

  return (
    <div className="case-insert-surface-tabs-shell">
      <div
        className="case-insert-surface-tabs"
        role="tablist"
        aria-label="Case insert surfaces"
        data-smoke-id={EDITOR_NAVIGATION_SHELL_SMOKE_IDS.caseInsertSurfaceTabs}
        onKeyDown={navigateWithKeyboard}
      >
        {surfaceItems.map((surface) => (
          <button
            className={`case-insert-surface-tab${surface.active ? ' is-active' : ''}`}
            data-smoke-id={surface.smokeId}
            id={`case-surface-${surface.id}`}
            type="button"
            role="tab"
            aria-selected={surface.active}
            aria-controls="case-surface-controls"
            tabIndex={surface.active ? 0 : -1}
            key={surface.id}
            onClick={() => onSurfaceChange(surface.id)}
          >
            {surface.label}
          </button>
        ))}
      </div>
      {trailingAction}
    </div>
  )
}

export function EditorNavigationRolePanel({
  children,
  label,
  smokeId,
  open,
  onOpenChange,
  detailsRef,
  summaryRef,
}: EditorNavigationRolePanelProps) {
  return (
    <EditorPanel
      title={<span role="heading" aria-level={2}>{label}</span>}
      open={open}
      onOpenChange={onOpenChange}
      detailsRef={detailsRef}
      summaryRef={summaryRef}
    >
      <EditorInspectorDepthContext.Provider value={0}>
        {children ?? (
          <p className="hint" data-smoke-id={smokeId}>
            Controls move here in #272/#274.
          </p>
        )}
      </EditorInspectorDepthContext.Provider>
    </EditorPanel>
  )
}
