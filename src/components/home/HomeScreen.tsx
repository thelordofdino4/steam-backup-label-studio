import { useLayoutEffect, useRef, useState } from 'react'
import { GuidedStart } from './GuidedStart'
import type { EditorProjectType } from '../../editor/editorTypes'
import { HomeMenuItem } from './HomeMenuItem'

export type HomeScreenProps = {
  onOpenHelp?: () => void
  helpDisabled?: boolean
  onLoadProject: () => void
  onGuidedStart: (kind: EditorProjectType) => void
  onNewDisc: () => void
  onNewCaseInsert: () => void
  onResumeProject: () => void
  resumeProject: Readonly<{
    title: string
    description: string
    status: string
  }> | null
  statusMessage?: string | null
}

export function HomeScreen({
  onOpenHelp,
  helpDisabled,
  onLoadProject,
  onGuidedStart,
  onNewDisc,
  onNewCaseInsert,
  onResumeProject,
  resumeProject,
  statusMessage,
}: HomeScreenProps) {
  const [guiding, setGuiding] = useState(false)
  const returnToGuide = useRef(false)
  useLayoutEffect(() => {
    if (!guiding && returnToGuide.current) {
      returnToGuide.current = false
      document.getElementById('home-guided-start')?.focus()
    }
  }, [guiding])

  return (
    <main
      className="home-shell"
      onFocus={event => {
        if (event.target.matches('button:focus-visible')) {
          event.target.scrollIntoView({ block: 'nearest' })
        }
      }}
    >
      <section className="home-panel" aria-labelledby="home-title">
        {guiding ? (
          <GuidedStart
            onStart={onGuidedStart}
            onCancel={() => {
              returnToGuide.current = true
              setGuiding(false)
            }}
          />
        ) : (
          <>
            <div className="home-heading">
              <p className="home-kicker">Steam Backup Label Studio</p>
              <h1 id="home-title" tabIndex={-1}>
                Start a project
              </h1>
            </div>

            <div className="home-menu-grid">
              {resumeProject ? (
                <HomeMenuItem
                  icon="RS"
                  title={resumeProject.title}
                  description={resumeProject.description}
                  status={resumeProject.status}
                  elementId="home-resume-project"
                  smokeId="home-resume-project"
                  onClick={onResumeProject}
                />
              ) : null}
              <HomeMenuItem
                icon="LD"
                title="Load Project"
                description="Open an existing Steam Backup Label Studio project."
                status="Disc and jewel case projects supported"
                smokeId="home-load-project"
                onClick={onLoadProject}
              />
              <HomeMenuItem
                icon="CD"
                title="New Disc"
                description="Create a circular Steam backup disc label."
                status="Alpha"
                smokeId="home-new-disc"
                onClick={onNewDisc}
              />
              <HomeMenuItem
                icon="CI"
                title="New Case Insert"
                description="Create a jewel case cover, tray card, and spines."
                status="Jewel case editor - in development"
                smokeId="home-new-case-insert"
                onClick={onNewCaseInsert}
              />
              <HomeMenuItem
                icon="GS"
                title="Guided Start"
                description="Choose a game, build your layout and review it before opening the editor."
                status="Disc or jewel case"
                elementId="home-guided-start"
                smokeId="home-guided-start"
                onClick={() => setGuiding(true)}
              />
            </div>

            {onOpenHelp ? <button type="button" onClick={onOpenHelp} disabled={helpDisabled}>Help and local diagnostics</button> : null}
          </>
        )}

        {statusMessage ? (
          <p
            className="home-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {statusMessage}
          </p>
        ) : null}
      </section>
    </main>
  )
}
