const failures = {
  'module-load': ['startup.frontend-module-load-failed', 'Required application files could not load. Try reloading SBLS. If it keeps happening, reinstall it.'],
  'mount-root': ['startup.frontend-root-missing', 'A required startup element is missing. Try reloading SBLS. If it keeps happening, reinstall it.'],
  'lifecycle-initialization': ['startup.frontend-lifecycle-failed', 'The application session could not initialize. Try reloading SBLS.'],
  'menu-initialization': ['startup.frontend-menu-failed', 'The application menu could not initialize. Try reloading SBLS.'],
  'react-initial-render': ['startup.frontend-initial-render-failed', 'The first application screen could not render. Try reloading SBLS.'],
  'react-runtime-render': ['startup.frontend-runtime-render-failed', 'The application screen could not continue. Reload SBLS to continue.'],
  'react-mount': ['startup.frontend-mount-failed', 'The application screen could not initialize. Try reloading SBLS.'],
} as const

type StartupStage = keyof typeof failures
type MountStage = 'lifecycle-initialization' | 'menu-initialization' | 'react-mount'
export type MountApplication = (
  root: HTMLElement,
  setStage: (stage: MountStage) => void,
  observe: { rendered(): void; renderFailed(): () => void },
) => void
const monotonicNow = () => performance.now()
const maxElapsedMs = 86_400_000

function showStartupFailure(document: Document, stage: StartupStage, elapsed: number) {
  const [failureCode, userMessage] = failures[stage]
  const duration = Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0
  const report = {
    format: 'sbls-frontend-startup-diagnostics',
    version: 1,
    stage,
    failureCode,
    elapsedMs: Math.floor(Math.min(duration, maxElapsedMs)),
    elapsedCapped: duration > maxElapsedMs,
    userMessage,
  }

  const panel = document.createElement('main')
  panel.className = 'frontend-startup-failure'
  const heading = document.createElement('h1')
  heading.id = 'frontend-startup-failure-heading'
  heading.textContent = stage === 'react-runtime-render'
    ? 'Steam Backup Label Studio stopped responding'
    : 'Steam Backup Label Studio couldn’t start'
  heading.tabIndex = -1
  panel.setAttribute('aria-labelledby', heading.id)
  const message = document.createElement('p')
  message.textContent = userMessage
  const details = document.createElement('pre')
  details.setAttribute('aria-label', 'Local startup diagnostic report')
  details.tabIndex = 0
  details.textContent = JSON.stringify(report, null, 2)
  const reload = document.createElement('button')
  reload.type = 'button'
  reload.textContent = 'Reload SBLS'
  reload.addEventListener('click', () => document.defaultView?.location.reload())
  panel.append(heading, message, details, reload)
  document.body.replaceChildren(panel)
  heading.focus()
}

export function startApplication(
  document: Document,
  mount: MountApplication,
  now: () => number = monotonicNow,
  started: number = now(),
) {
  const root = document.getElementById('root')
  if (!root) {
    showStartupFailure(document, 'mount-root', now() - started)
    return
  }

  let stage: MountStage = 'lifecycle-initialization'
  let hasRendered = false
  let failed = false
  function fail(failureStage: StartupStage) {
    if (failed) return
    failed = true
    showStartupFailure(document, failureStage, now() - started)
  }

  try {
    mount(root, nextStage => { stage = nextStage }, {
      rendered: () => { hasRendered = true },
      // Classify at the time React reports the failure; replace its DOM only
      // after that callback has unwound out of React's commit.
      renderFailed: () => {
        const failureStage = hasRendered ? 'react-runtime-render' : 'react-initial-render'
        return () => fail(failureStage)
      },
    })
  } catch {
    // The exception is intentionally not passed to the diagnostic surface.
    fail(stage)
  }
}

export async function loadFrontendApplication(
  document: Document,
  load: () => Promise<{ mountFrontendApplication: MountApplication }>,
  now: () => number = monotonicNow,
) {
  const started = now()
  let app: Awaited<ReturnType<typeof load>>
  try {
    app = await load()
    if (typeof app.mountFrontendApplication !== 'function') {
      showStartupFailure(document, 'module-load', now() - started)
      return
    }
  } catch {
    showStartupFailure(document, 'module-load', now() - started)
    return
  }
  startApplication(document, app.mountFrontendApplication, now, started)
}
