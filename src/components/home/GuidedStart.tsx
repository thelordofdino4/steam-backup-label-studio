import { useLayoutEffect, useRef, useState } from 'react'
import type { EditorProjectType } from '../../editor/editorTypes'
import { HomeMenuItem } from './HomeMenuItem'

const options = [
  ['steam', 'Find a Steam game', 'Review search results before importing.'],
  ['local', 'Use a local image', 'Choose a background file in the editor.'],
  ['preset', 'Choose a layout preset', 'Review the available layouts before applying one.'],
] as const

type Source = typeof options[number][0]
export type GuidedStartChoice = Readonly<{ kind: EditorProjectType } & (
  { source: 'steam'; query: string } | { source: 'local' | 'preset' }
)>

export function GuidedStart({ onStart, onCancel }: {
  onStart: (choice: GuidedStartChoice) => Promise<void>
  onCancel: () => void
}) {
  const [kind, setKind] = useState<EditorProjectType | null>(null)
  const [source, setSource] = useState<Source>('steam')
  const [query, setQuery] = useState('')
  const [starting, setStarting] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const submit = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    heading.current?.focus()
  }, [kind])

  async function start() {
    if (!kind || starting) return
    setStarting(true)
    try {
      await onStart(source === 'steam' ? { kind, source, query: query.trim() } : { kind, source })
    } finally {
      // On a cancelled replacement the form is still mounted with its choices.
      setStarting(false)
      submit.current?.focus()
    }
  }

  return (
    <form
      className="guided-start"
      onSubmit={event => { event.preventDefault(); void start() }}
      onKeyDown={event => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing && !starting) {
          event.preventDefault()
          onCancel()
        }
      }}
    >
      <div className="home-heading">
        <p className="home-kicker">
          Guided Start &middot; {kind ? 'Step 2 of 2' : 'Step 1 of 2'}
        </p>
        <h1 id="home-title" ref={heading} tabIndex={-1}>
          {!kind ? 'What are you making?' : kind === 'disc' ? 'Start a disc label' : 'Start a jewel case insert'}
        </h1>
      </div>
      {!kind ? (
        <div className="home-menu-grid">
          <HomeMenuItem icon="CD" title="Disc" description="Design a circular label." status="Standard disc" onClick={() => setKind('disc')} />
          <HomeMenuItem icon="CI" title="Jewel Case" description="Design the front, back, and spines." status="Start on Front" onClick={() => setKind('caseInsert')} />
        </div>
      ) : (
        <fieldset disabled={starting}>
          <legend>Which tool should open first?</legend>
          {options.map(([value, title, description]) => (
            <label key={value} className="guided-choice">
              <input
                type="radio"
                name="source"
                checked={value === source}
                onChange={() => setSource(value)}
              />
              <span><strong>{title}</strong> {description}</span>
            </label>
          ))}
          {source === 'steam' && (
            <label className="guided-query">
              Game title or App ID (optional)
              <input type="text" value={query} onChange={event => setQuery(event.target.value)} />
            </label>
          )}
        </fieldset>
      )}
      <div className="guided-actions">
        {kind && <button className="secondary-button" type="button" disabled={starting} onClick={() => setKind(null)}>Back</button>}
        <button className="secondary-button" type="button" disabled={starting} onClick={onCancel}>Cancel</button>
        {kind && <button className="secondary-button" type="submit" ref={submit} aria-disabled={starting}>Open editor</button>}
      </div>
    </form>
  )
}
