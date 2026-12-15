import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'

type Props = {
  editor: 'disc' | 'case'
  presets: readonly { name: string }[]
  disabled: boolean
  onSave(name: string): Promise<void>
}

function nextName(presets: Props['presets']) {
  let highest = 0n
  for (const { name } of presets) {
    const match = /^Untitled preset (\d+)$/i.exec(name)
    if (match && BigInt(match[1]) > highest) highest = BigInt(match[1])
  }
  const next = 'Untitled preset ' + (highest + 1n)
  return next.length <= 100 ? next : ''
}

export function SaveLayoutPresetButton({ editor, presets, disabled, onSave }: Props) {
  const [open, setOpen] = useState(false)
  return <>
    <button className="secondary-button" type="button" disabled={disabled}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>Save current layout as preset</button>
    {open && <PresetNameDialog id={editor + '-preset-name'} initialName={nextName(presets)}
      onSave={onSave} dismiss={() => setOpen(false)} />}
  </>
}

function PresetNameDialog({ id, initialName, onSave, dismiss }: {
  id: string
  initialName: string
  onSave: Props['onSave']
  dismiss(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initialName)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    input.current?.select()
    return () => element.close()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || saving) return
    setSaving(true)
    try {
      await onSave(name.trim())
      dismiss()
    } catch (cause) {
      setSaving(false)
      setError(cause instanceof Error ? cause.message : 'The preset could not be saved on this device.')
      input.current?.select()
    }
  }

  return (
    <dialog ref={dialog} className="project-replacement-dialog preset-name-dialog"
      aria-modal="true" aria-labelledby={id + '-heading'}
      onCancel={event => { event.preventDefault(); if (!saving) dismiss() }}>
      <form onSubmit={submit}>
        <h2 id={id + '-heading'}>Save current layout as preset</h2>
        <label className="field-label" htmlFor={id}>Preset name</label>
        <input id={id} ref={input} maxLength={100} value={name} readOnly={saving}
          onChange={event => { setName(event.target.value); setError('') }} />
        {error && <p role="alert">{error}</p>}
        <div className="project-replacement-actions">
          <button type="button" className="secondary-button" disabled={saving} onClick={dismiss}>Cancel</button>
          <button type="submit" className="primary-button" disabled={saving || !name.trim()}>Save</button>
        </div>
      </form>
    </dialog>
  )
}
