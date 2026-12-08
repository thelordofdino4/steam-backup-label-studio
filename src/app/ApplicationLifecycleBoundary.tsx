import { useEffect, type ReactNode } from 'react'
import type {
  ApplicationLifecycleRuntime,
} from './applicationLifecycleRuntime.ts'
import {
  ApplicationLifecycleRuntimeContext,
} from './applicationLifecycleRuntimeContext.ts'

export function ApplicationLifecycleBoundary({
  runtime,
  children,
  onFirstCommit,
}: Readonly<{
  runtime: ApplicationLifecycleRuntime
  children: ReactNode
  onFirstCommit?: () => void
}>) {
  useEffect(() => () => { void runtime.dispose() }, [runtime])
  useEffect(() => { onFirstCommit?.() }, [onFirstCommit])

  return (
    <ApplicationLifecycleRuntimeContext.Provider value={runtime}>
      {children}
    </ApplicationLifecycleRuntimeContext.Provider>
  )
}
