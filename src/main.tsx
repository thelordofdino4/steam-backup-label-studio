import { createInteractionPerformanceObserver, isInteractionTimingEnabled } from './diagnostics/interactionPerformanceObserver.ts'
import { InteractionPerformanceContext } from './diagnostics/InteractionPerformanceContext.ts'
import { InteractionPerformanceReport } from './diagnostics/InteractionPerformanceReport.tsx'
import { bindInteractionSession } from './diagnostics/interactionPerformanceSession.ts'
import { createLifecyclePerformanceObserver, isLifecycleTimingEnabled } from './lifecycle/lifecyclePerformanceObserver.ts'
import { LifecyclePerformanceReport } from './diagnostics/LifecyclePerformanceReport.tsx'
import type { MountApplication } from './diagnostics/frontendStartupDiagnostics.ts'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ApplicationLifecycleBoundary,
} from './app/ApplicationLifecycleBoundary.tsx'
import { ApplicationMenuBoundary } from './app/ApplicationMenuBoundary.tsx'
import {
  createApplicationLifecycleRuntime,
} from './app/applicationLifecycleRuntime.ts'
import {
  createApplicationMenuRuntime,
} from './applicationMenu/applicationMenuRuntime.ts'
import './styles/index.css'
import './styles/layoutFix.css'
import App from './app/App.tsx'

export const mountFrontendApplication: MountApplication = (root, setStage, observe) => {
  const performanceObserver = isLifecycleTimingEnabled(
    import.meta.env.DEV, import.meta.env.VITE_SBLS_LIFECYCLE_TIMING,
  )
    ? createLifecyclePerformanceObserver() : undefined
  const interactionObserver = isInteractionTimingEnabled(
    import.meta.env.DEV, import.meta.env.VITE_SBLS_INTERACTION_TIMING,
  ) ? createInteractionPerformanceObserver() : undefined
  const lifecycleRuntime = createApplicationLifecycleRuntime({
    performanceObserver, casePresetProjection: true, documentHistoryLimit: 16,
  })
  const unbindInteractionSession = bindInteractionSession(interactionObserver, lifecycleRuntime.root)
  setStage('menu-initialization')
  const menuRuntime = createApplicationMenuRuntime(lifecycleRuntime.root, {
    observeStartup: lifecycleRuntime.diagnostics.observeMenuStartup,
    onDiagnostic: lifecycleRuntime.diagnostics.recordMenuDiagnostic,
  })

  let runtimeDisposed = false
  function disposeRuntime() {
    if (runtimeDisposed) return
    runtimeDisposed = true
    unbindInteractionSession()
    void menuRuntime.dispose()
    void lifecycleRuntime.dispose()
  }

  if (import.meta.hot) import.meta.hot.dispose(disposeRuntime)

  setStage('react-mount')
  let fatalRenderScheduled = false
  const reactRoot = createRoot(root, {
    onUncaughtError() {
      if (fatalRenderScheduled) return
      fatalRenderScheduled = true
      // React owns the root commit. Do not replace its host synchronously.
      const report = observe.renderFailed()
      queueMicrotask(() => {
        try {
          reactRoot.unmount()
        } catch {
          // Teardown must not prevent the original allowlisted report.
        } finally {
          report()
          disposeRuntime()
        }
      })
    },
  })
  reactRoot.render(
    <ApplicationLifecycleBoundary runtime={lifecycleRuntime} onFirstCommit={observe.rendered}>
      <ApplicationMenuBoundary runtime={menuRuntime}>
        <StrictMode>
          <InteractionPerformanceContext.Provider value={interactionObserver}>
            <App />
          </InteractionPerformanceContext.Provider>
          {interactionObserver && <InteractionPerformanceReport observer={interactionObserver} />}
          {performanceObserver && <LifecyclePerformanceReport observer={performanceObserver} />}
        </StrictMode>
      </ApplicationMenuBoundary>
    </ApplicationLifecycleBoundary>,
  )
}
