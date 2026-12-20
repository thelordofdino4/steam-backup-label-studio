import { useProjectAsyncWork } from '../../hooks/useProjectAsyncWork'
import { useState } from 'react'
import type { GuidedWorkspace } from '../../app/useGuidedStart'
import type { ActiveDiscPresetState } from '../../presets/discPresetTargetedApplication'
import type { CaseInsertNavigationSurfaceId } from '../../editor/editorNavigationShell'
import { guidedSteps, type SetupPanel } from './guidedSteps'

export function useGuidedSteps(
  workspace: GuidedWorkspace | undefined,
  changeSurface: (surface: CaseInsertNavigationSurfaceId) => void,
  preset: () => ActiveDiscPresetState | null,
  exportPng: () => Promise<void>,
  exportDisabled: boolean,
  working: boolean,
  game: string,
  feedback: string | undefined,
  clearTextSelection: () => void,
) {
  const [index, setIndex] = useState(0)
  const work = useProjectAsyncWork()
  if (!workspace) return undefined
  const busy = working || work.hasPendingImage()
  const steps = guidedSteps(workspace.kind)
  const step = steps[index]
  function go(next: number) {
    if (!workspace || workspace.pending || busy || !steps[next]) return
    clearTextSelection()
    if (workspace.kind === 'caseInsert') changeSurface(steps[next].surface ?? 'front')
    setIndex(next)
  }
  return {
    ...workspace, busy, exportPng, exportDisabled, game, feedback, index, step, steps, go,
    show: (id: SetupPanel) => step.panels.includes(id),
    placeOnBack: () => go(steps.findIndex(s => s.surface === 'back' && s.panels.includes('game-info-logos'))),
    submit: () => workspace.finish(preset()),
    changeSurface: (surface: CaseInsertNavigationSurfaceId) => {
      clearTextSelection()
      changeSurface(surface)
    },
  }
}

export type GuidedFlow = ReturnType<typeof useGuidedSteps>
