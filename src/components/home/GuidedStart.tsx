import { useLayoutEffect, useRef } from 'react'
import type { EditorProjectType } from '../../editor/editorTypes'
import { HomeMenuItem } from './HomeMenuItem'

export function GuidedStart({ onStart, onCancel }: {
  onStart: (kind: EditorProjectType) => void
  onCancel: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { heading.current?.focus() }, [])
  return (
    <div onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) onCancel()
    }}>
      <div className="home-heading">
        <p className="home-kicker">Guided Start</p>
        <h1 id="home-title" ref={heading} tabIndex={-1}>What are you making?</h1>
        <p>Welcome to Steam Backup Label Studio. Start with a disc label or a jewel case. Choose a game, add artwork and credits, then try a layout. You can skip steps or go back at any time. When you're ready, save a PNG or open the editor to fine-tune the design and save your project.</p>
      </div>
      <div className="home-menu-grid">
        <HomeMenuItem icon="CD" title="Disc" description="Design a circular label." status="Disc face" onClick={() => onStart('disc')} />
        <HomeMenuItem icon="CI" title="Jewel Case" description="Design a cover and tray card." status="Front, back and spines" onClick={() => onStart('caseInsert')} />
      </div>
      <div className="guided-actions">
        <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
