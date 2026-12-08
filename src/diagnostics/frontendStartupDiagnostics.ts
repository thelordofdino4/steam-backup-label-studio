const failures = {
  'mount-root': ['startup.frontend-root-missing', 'A required startup element is missing. Try reloading SBLS. If it keeps happening, reinstall it.'],
  'lifecycle-initialization': ['startup.frontend-lifecycle-failed', 'The application session could not initialize. Try reloading SBLS.'],
  'menu-initialization': ['startup.frontend-menu-failed', 'The application menu could not initialize. Try reloading SBLS.'],
  'react-mount': ['startup.frontend-mount-failed', 'The application screen could not initialize. Try reloading SBLS.'],
} as const

type StartupStage = keyof typeof failures
type MountStage = Exclude<StartupStage, 'mount-root'>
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
  heading.textContent = 'Steam Backup Label Studio couldn’t start'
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
  mount: (root: HTMLElement, setStage: (stage: MountStage) => void) => void,
  now: () => number = () => performance.now(),
) {
  const started = now()
  const root = document.getElementById('root')
  if (!root) {
    showStartupFailure(document, 'mount-root', now() - started)
    return
  }

  let stage: MountStage = 'lifecycle-initialization'
  try {
    mount(root, nextStage => { stage = nextStage })
  } catch {
    // The exception is intentionally not passed to the diagnostic surface.
    showStartupFailure(document, stage, now() - started)
  }
}
