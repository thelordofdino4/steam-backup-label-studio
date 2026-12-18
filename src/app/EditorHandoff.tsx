import { useEffect, useEffectEvent } from 'react'
import { useOptionalEditorRoleFocus } from '../components/editor/editorRoleFocusContext'
import type { EditorRoleFocusController } from '../editor/editorRoleFocusController'

// Run inside the destination editor, after the sidebar and Tools registrations
// have mounted. A Home render never owns an editor focus controller.
export function EditorHandoff({ sequence, deliver }: {
  sequence: number
  deliver: (controller: EditorRoleFocusController | null) => void
}) {
  const controller = useOptionalEditorRoleFocus()
  const consume = useEffectEvent(() => deliver(controller))
  useEffect(() => { consume() }, [sequence])
  return null
}
