import { useState } from 'react'

const notices = [
  { label: 'Steam activation', text: 'Requires activation on Steam.' },
  { label: 'Account and internet', text: 'A Steam account and an internet connection are required for activation.' },
  { label: 'Early Access', text: 'Steam Early Access. This game is still in development.' },
  { label: 'Attribution', text: 'Steam and the Steam logo are trademarks of Valve Corporation.' },
]

export function DiscNoticeStarter({ role, hasCopy, onApply }: {
  role: string
  hasCopy: boolean
  onApply: (text: string) => void
}) {
  const [choice, setChoice] = useState('')
  const notice = notices.find(({ label }) => label === choice)
  return (
    <div className="editor-control-group">
      <label className="field-label">
        Steam notice starter
        <select
          aria-label={`Steam notice for ${role}`}
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
        >
          <option value="">Choose a starter…</option>
          {notices.map(({ label }) => <option key={label}>{label}</option>)}
        </select>
      </label>
      {notice && (
        <>
          <p className="hint" aria-live="polite">{notice.text}</p>
          <p className="hint">
            Check the wording for this game. Edit the result in preview.
            {hasCopy && ` This replaces the existing ${role} text and inline formatting. Metadata stays unchanged.`}
          </p>
          <button className="secondary-button" type="button" onClick={() => onApply(notice.text)}>
            {hasCopy ? `Confirm replacement of ${role}` : 'Use starter text'}
          </button>
          <button className="secondary-button" type="button" onClick={() => setChoice('')}>Cancel</button>
        </>
      )}
    </div>
  )
}
