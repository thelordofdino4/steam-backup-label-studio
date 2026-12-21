import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { materializeDiscProject } from '../lifecycle/canonicalProject.ts'
import type { SavedProject } from '../project/projectTypes.ts'
import { projectCaseInsertLayoutPresetProjectState } from '../project/caseInsertPresetProjectPersistence.ts'
import { createNewProjectSession } from '../lifecycle/projectSession.ts'
import type { ActiveDiscPresetState } from '../presets/discPresetTargetedApplication.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import type { EditorProjectType } from '../editor/editorTypes.ts'
import { createApplicationLifecycleRuntime } from './applicationLifecycleRuntime.ts'

export type { GuidedStartSeed } from './appProjectNewCommand.ts'
import type { GuidedStartSeed } from './appProjectNewCommand.ts'

// A draft gets the real document, feature and request owners but no native menu,
// close listener, project file commands or second webview. Home keeps the live session.
export function createGuidedDraft(kind: EditorProjectType) {
  const initialState = createNewProjectSession({
    sessionId: 'draft-' + crypto.randomUUID(),
    project: kind === 'disc' ? createBlankDiscSavedProject() : createBlankJewelCaseSavedProject(),
    lastEditorRoute: kind === 'disc' ? { workspace: 'disc' } : { workspace: 'caseInsert', surface: 'front' },
  })
  const runtime = createApplicationLifecycleRuntime({
    documentHistoryLimit: 16,
    createRoot: options => createApplicationLifecycleCompositionRoot({ ...options, initialState }),
  })
  let active = true
  return {
    kind, runtime,
    capture(preset: ActiveDiscPresetState | null): GuidedStartSeed | null {
      const snapshot = runtime.root.getStateSnapshot()
      const session = snapshot.state.activeSession
      if (!active || !session || session.id !== initialState.activeSession?.id ||
        session.kind !== kind || session.currentPath !== null || snapshot.state.visibleWorkspace !== kind ||
        snapshot.discHistoryProjectionPending || snapshot.caseSteamProjectionPending ||
        runtime.projectAsyncWork.hasPendingImage() || runtime.root.getBusyState().occupiedScopes.length) return null
      return {
        // Project the same committed image handles as Save. Case attachment
        // identity belongs to a session and must be rebound under the new ID.
        project: session.kind === 'disc' ? materializeDiscProject(session.project) : session.project as SavedProject,
        ...(session.kind === 'caseInsert' && { caseInsertPresetRecovery: {
          persistedState: projectCaseInsertLayoutPresetProjectState(session.caseInsertPresetApplication),
          recoveryStatus: session.caseInsertPresetApplication.recoveryStatus,
        } }),
        preset,
        current: () => active && runtime.root.getStateSnapshot().generation === snapshot.generation,
      }
    },
    dispose() {
      active = false
      void runtime.dispose()
    },
  }
}

export type GuidedDraft = ReturnType<typeof createGuidedDraft>
