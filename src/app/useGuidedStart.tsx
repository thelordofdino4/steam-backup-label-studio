import { useReducer, useRef } from 'react'
import { resolveApplicationMenuWorkflow } from '../applicationMenu/applicationMenuWorkflowRouting'
import { caseBackgroundUploadId } from '../components/caseInsert/caseArtworkUploadId'
import { EditorHandoff } from './EditorHandoff'
import { canDeliverGuidedStart, type GuidedStartSession } from './guidedStartSession'
import { revealSidebarControl } from '../components/editor/revealSidebarControl'
import type { GuidedStartChoice } from '../components/home/GuidedStart'
import type { EditorWorkflowNavigationPort } from '../editor/editorNavigationRouter'
import type { EditorRoleFocusController } from '../editor/editorRoleFocusController'
import type { ApplicationCommandDispatchResult } from '../lifecycle/applicationCommandTypes'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot'

type GuidedStartPorts = {
  root: ApplicationLifecycleCompositionRoot
  dispatch: (id: 'project.new-disc' | 'project.new-case') => Promise<ApplicationCommandDispatchResult>
  navigation: EditorWorkflowNavigationPort
  setGameSearchQuery: (query: string) => void
  announceStatus: (message: string) => void
  modalActive: boolean
}

type Handoff = { choice: GuidedStartChoice; destination: GuidedStartSession }

export function useGuidedStart({
  root, dispatch, navigation, setGameSearchQuery, announceStatus, modalActive,
}: GuidedStartPorts) {
  const pending = useRef<Handoff | null>(null)
  const [sequence, notify] = useReducer((count: number) => count + 1, 0)

  async function start(choice: GuidedStartChoice) {
    pending.current = null
    const before = root.getLifecycleState().activeSession?.id
    const result = await dispatch(choice.kind === 'disc' ? 'project.new-disc' : 'project.new-case')
    if (result.disposition !== 'executed' || result.result.status !== 'success') return
    const { state, generation } = root.getStateSnapshot()
    const session = state.activeSession
    if (!session || session.id === before) return
    pending.current = { choice, destination: { kind: choice.kind, sessionId: session.id, generation } }
    notify()
  }

  function deliver(controller: EditorRoleFocusController | null) {
    const request = pending.current
    pending.current = null
    if (!request || modalActive) return
    const { choice, destination } = request
    const current = () => canDeliverGuidedStart(root.getStateSnapshot(), destination)
    if (!current()) return
    if (choice.source === 'local') {
      if (choice.kind === 'caseInsert') {
        revealSidebarControl(caseBackgroundUploadId('cover'))
      } else {
        controller?.requestRoleFocus({
          surfaceId: 'disc-label', behavior: 'focus',
          destination: { roleId: 'background-artwork', focusTarget: 'disc:background-image:local-upload' },
        })
      }
      return
    }

    const disc = choice.kind === 'disc'
    const route = resolveApplicationMenuWorkflow(
      choice.source === 'steam' ? 'menu.tools.game'
        : disc ? 'menu.tools.disc-layout-presets' : 'menu.tools.case-layout-presets',
      disc ? 'disc' : 'case-cover',
    )
    function unavailable() {
      if (current()) announceStatus('Project created. Open the tool from the Tools menu.')
    }
    if (route.status !== 'resolved') return unavailable()
    if (choice.source === 'steam' && choice.query) setGameSearchQuery(choice.query)
    void navigation.navigate(route.intent).then(result => {
      if (result.status !== 'completed') unavailable()
    }, unavailable)
  }

  return { start, handoff: sequence > 0 ? <EditorHandoff sequence={sequence} deliver={deliver} /> : null }
}
