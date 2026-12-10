import { useMemo, useRef, useState } from 'react'
import type { DiscBrandingMarkEdit } from '../lifecycle/canonicalProject.ts'
import type { DiscProjectSession } from '../lifecycle/projectSession.ts'
import type { DiscTemplate } from '../types/template.ts'
import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import { useDiscDocumentField } from './useDiscDocumentField.ts'

export type DiscMarkCommitEffects = {
  afterGuidedChange(editor: DiscProjectSession['project']['editor']): void
  finishOtherGesture(): boolean
}

/** The Disc preview may hold a draft. Case retains source choices for placement into its own slots. */
export function useDiscBrandingMark<Key extends 'mediaMark' | 'platformMarks' | 'logoAssets', Value, Completion extends true | 'developer' | 'publisher' = true>(
  key: Key, template: DiscTemplate,
  select: (raw: DiscProjectSession['project'][Key], template: DiscTemplate) => Value,
  createDefault: (template: DiscTemplate) => Value,
  operation: (value: Value, completeSlot: Completion | false) => DiscBrandingMarkEdit,
  effects: DiscMarkCommitEffects,
) {
  const field = useDiscDocumentField(key)
  const disc = field.readSession()
  const accepted = useMemo(() => select(field.value, template), [field.value, select, template])
  const [caseSource, setCaseSource] = useState<Value>(() => createDefault(template))
  const caseSourceRef = useRef(caseSource)
  const { controller: draft, value: preview } = useDiscContinuousDraft<Value>('artwork')
  const current = disc ? accepted : caseSource
  function read() {
    return disc ? select(field.readField(), template) : caseSourceRef.current
  }
  function resetCaseSource(nextTemplate = template) {
    const value = createDefault(nextTemplate)
    caseSourceRef.current = value
    setCaseSource(() => value)
  }
  function commit(value: Value, completeSlot: Completion | false = false) {
    if (!disc) {
      caseSourceRef.current = value
      setCaseSource(() => value)
      return value
    }
    if (!effects.finishOtherGesture()) return
    return field.edit((root, session) => {
      if (session.revision !== disc.revision) return
      const result = root.commitDiscEditorDocumentEdit({ ...operation(value, completeSlot), sessionId: session.id,
        expectedGeneration: root.getStateSnapshot().generation })
      const after = field.readSession()
      if ((result !== 'no-op' && result !== 'committed') || !after || after.id !== session.id ||
          after.revision !== session.revision + Number(result === 'committed')) return
      if (after.project.editor !== session.project.editor) effects.afterGuidedChange(after.project.editor)
      return select(after.project[key], template)
    })
  }
  function begin(key: string) {
    return draft.begin(key, accepted, value => commit(value) !== undefined)
  }
  return { current, visible: preview ?? current, disc: !!disc, read, commit, resetCaseSource,
    gesture: { begin, update: draft.update, finish: draft.finish, cancel: draft.cancel } }
}
