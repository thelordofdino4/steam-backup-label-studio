import { useLayoutEffect, useRef, type ChangeEvent } from 'react'
import { useEditorRoleFocus } from './editorRoleFocusContext.ts'
import type { NamedGuideId } from '../../presets/discNamedGuideSlots.ts'
import { IMPORTED_IMAGE_ACCEPT } from '../../image/importedImagePolicy.ts'

export type PresetArtworkGuide = { id: NamedGuideId; label: string; omit(): void }
export type PresetArtworkUpload = (slotId: NamedGuideId, event: ChangeEvent<HTMLInputElement>) => void

export function PresetArtworkInput({ guide, onUpload }: { guide: PresetArtworkGuide; onUpload: PresetArtworkUpload }) {
  const ref = useRef<HTMLInputElement | null>(null)
  const { registerFocusTarget } = useEditorRoleFocus()
  useLayoutEffect(() => registerFocusTarget({ focusTarget: 'disc:additional-artwork:upload', elementId: guide.id },
    { element: () => ref.current }), [guide.id, registerFocusTarget])
  const inputId = 'preset-artwork-upload-' + guide.id
  return (
    <div className="editor-control-group" data-preset-artwork-slot={guide.id}>
      <label className="secondary-button logo-upload-button" htmlFor={inputId}>Choose image for {guide.label}</label>
      <input ref={ref} id={inputId} type="file" accept={IMPORTED_IMAGE_ACCEPT} className="logo-file-input"
        onChange={event => onUpload(guide.id, event)} />
      <button type="button" className="secondary-button" aria-label={'Remove ' + guide.label + ' from layout'}
        onClick={guide.omit}>Remove from layout</button>
    </div>
  )
}

