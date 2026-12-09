import { useContext, useMemo, useSyncExternalStore } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import { readDiscExportGuides, type ExportGuideKey } from '../export/exportGuides.ts'

export function useDiscExportGuides() {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  if (!runtime) throw new Error('ApplicationLifecycleBoundary is required.')
  const root = runtime.root
  const readSession = () => {
    const session = root.getLifecycleState().activeSession
    return session?.kind === 'disc' ? session : null
  }
  const readSettings = () => readSession()?.project.export
  const settings = useSyncExternalStore(root.subscribe, readSettings, readSettings)
  const exportGuides = useMemo(() => readDiscExportGuides(settings), [settings])
  const sessionId = readSession()?.id

  function handleExportGuideToggle(guide: ExportGuideKey, checked: boolean) {
    const session = readSession()
    if (session && session.id === sessionId) {
      root.commitDiscExportGuide({ sessionId, expectedRevision: session.revision, guide, checked })
    }
  }

  return { exportGuides, handleExportGuideToggle }
}
