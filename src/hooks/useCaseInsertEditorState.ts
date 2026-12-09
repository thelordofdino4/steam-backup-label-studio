import { useCallback, useContext, useMemo, useState, useSyncExternalStore, type SetStateAction } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import { createDefaultProjectJewelCaseState, DEFAULT_CASE_INSERT_PROJECT_TITLE,
  DEFAULT_CASE_INSERT_SURFACES, DEFAULT_JEWEL_CASE_EXPORT_GUIDE_IDS } from '../caseInsert/defaults.ts'
import type { ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { JewelCaseGuideId } from '../templates/caseInsertTemplates.ts'
import type { NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'

type LegacyFields = Omit<ProjectJewelCaseState, 'export'>
type ExportSettings = NormalizedCaseInsertProject['caseInsert']['export']

function legacyFields({ templateType, templates, spine }: ProjectJewelCaseState): LegacyFields {
  return { templateType, templates, spine }
}

function withSettings(fields: LegacyFields, settings?: ExportSettings): ProjectJewelCaseState {
  return { ...fields, export: {
    ...settings,
    surfaces: [...(settings?.surfaces ?? DEFAULT_CASE_INSERT_SURFACES)],
    guideIds: [...(settings?.guideIds ?? DEFAULT_JEWEL_CASE_EXPORT_GUIDE_IDS)],
  } }
}

export function useCaseInsertEditorState() {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  if (!runtime) throw new Error('ApplicationLifecycleBoundary is required.')
  const root = runtime.root
  const session = useCallback(() => {
    const current = root.getLifecycleState().activeSession
    return current?.kind === 'caseInsert' ? current : null
  }, [root])
  const settings = useCallback(() => session()?.project.caseInsert.export, [session])
  const readId = () => session()?.id
  const id = useSyncExternalStore(root.subscribe, readId, readId)
  const selected = useSyncExternalStore(root.subscribe, settings, settings)
  const [fields, setFields] = useState(() => legacyFields(createDefaultProjectJewelCaseState(DEFAULT_CASE_INSERT_PROJECT_TITLE)))
  const projectJewelCase = useMemo(() => withSettings(fields, selected), [fields, selected])
  // The editor capture depends only on unmigrated fields. Explicit commands
  // reconstruct their input with the document settings current at invocation.
  const readProjectJewelCase = useCallback(() => withSettings(fields, settings()), [fields, settings])

  const setProjectJewelCase = useCallback((update: SetStateAction<ProjectJewelCaseState>) => {
    setFields(previous => {
      const updated = typeof update === 'function' ? update(withSettings(previous, settings())) : update
      return previous.templateType === updated.templateType && previous.templates === updated.templates &&
        previous.spine === updated.spine ? previous : legacyFields(updated)
    })
  }, [settings])

  function handleCaseInsertExportGuideToggle(guideIds: readonly JewelCaseGuideId[], checked: boolean) {
    const current = session()
    if (current && current.id === id) root.commitCaseExportGuides({
      sessionId: id, expectedRevision: current.revision, guideIds, checked,
    })
  }
  return { projectJewelCase, readProjectJewelCase, setProjectJewelCase, handleCaseInsertExportGuideToggle }
}
