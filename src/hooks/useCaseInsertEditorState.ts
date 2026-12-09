import { useCallback, useContext, useMemo, useState, useSyncExternalStore, type SetStateAction } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import { createDefaultProjectJewelCaseState, DEFAULT_CASE_INSERT_PROJECT_TITLE } from '../caseInsert/defaults.ts'
import { caseTextListContent, caseTextListPresentation, type CaseTextListPresentation,
  caseTextBlockContent, caseTextBlockPresentation, type CaseTextBlockPresentation,
  type EditCaseTemplateTextContent } from '../caseInsert/templateTextContent.ts'
import type { ProjectCaseInsertSurfaceState, ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { JewelCaseGuideId } from '../templates/caseInsertTemplates.ts'
import { normalizedProjectValueMatches, type NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'

type LegacySurface = Omit<ProjectCaseInsertSurfaceState, 'textLists' | 'textBlocks'> & {
  textLists: CaseTextListPresentation[]; textBlocks: CaseTextBlockPresentation[]
}
type LegacyFields = Omit<ProjectJewelCaseState, 'export' | 'templates'> & {
  templates: { cover: LegacySurface; tray: LegacySurface }
}
type CaseDocument = NormalizedCaseInsertProject['caseInsert']
const defaults = createDefaultProjectJewelCaseState(DEFAULT_CASE_INSERT_PROJECT_TITLE)

function legacySurface(surface: ProjectCaseInsertSurfaceState): LegacySurface {
  return { ...surface, textLists: surface.textLists.map(caseTextListPresentation), textBlocks: surface.textBlocks.map(caseTextBlockPresentation) }
}

function withTextContent(surface: LegacySurface, document: CaseDocument['templates']['tray']): ProjectCaseInsertSurfaceState {
  return { ...surface, textBlocks: surface.textBlocks.map(layout => {
    const block = document.textBlocks.find(item => item.id === layout.id)
    return block ? { ...layout, ...caseTextBlockContent(block) } : { ...layout, enabled: false, value: '', source: 'manual' }
  }), textLists: surface.textLists.map(layout => {
    const list = document.textLists.find(item => item.id === layout.id)
    return list ? { ...layout, ...caseTextListContent(list), items: [...list.items] }
      : { ...layout, enabled: false, items: [], source: 'manual' }
  }) }
}

function withDocument(fields: LegacyFields, document: CaseDocument): ProjectJewelCaseState {
  return { ...fields, templates: {
    cover: withTextContent(fields.templates.cover, document.templates.cover),
    tray: withTextContent(fields.templates.tray, document.templates.tray),
  }, export: { ...document.export, surfaces: [...document.export.surfaces], guideIds: [...document.export.guideIds] } }
}

export function useCaseInsertEditorState() {
  const runtime = useContext(ApplicationLifecycleRuntimeContext)
  if (!runtime) throw new Error('ApplicationLifecycleBoundary is required.')
  const root = runtime.root
  const session = useCallback(() => {
    const current = root.getLifecycleState().activeSession
    return current?.kind === 'caseInsert' ? current : null
  }, [root])
  const document = useCallback(() => session()?.project.caseInsert ?? defaults, [session])
  const readId = () => session()?.id
  const id = useSyncExternalStore(root.subscribe, readId, readId)
  const selected = useSyncExternalStore(root.subscribe, document, document)
  const [fields, setFields] = useState<LegacyFields>(() => ({
    templateType: defaults.templateType, spine: defaults.spine,
    templates: { cover: legacySurface(defaults.templates.cover), tray: legacySurface(defaults.templates.tray) },
  }))
  const projectJewelCase = useMemo(() => withDocument(fields, selected), [fields, selected])
  // Ordinary list content and guide edits leave the legacy capture callback stable.
  const readProjectJewelCase = useCallback(() => withDocument(fields, document()), [fields, document])
  const setProjectJewelCase = useCallback((update: SetStateAction<ProjectJewelCaseState>) => {
    setFields(previous => {
      const shown = withDocument(previous, document())
      const updated = typeof update === 'function' ? update(shown) : update
      const surface = (pane: 'cover' | 'tray') => updated.templates[pane] === shown.templates[pane]
        ? previous.templates[pane] : legacySurface(updated.templates[pane])
      const cover = surface('cover'), tray = surface('tray')
      return previous.templateType === updated.templateType && previous.spine === updated.spine &&
        previous.templates.cover === cover && previous.templates.tray === tray ? previous
        : { templateType: updated.templateType, spine: updated.spine, templates: { cover, tray } }
    })
  }, [document])

  const editTemplateTextContent: EditCaseTemplateTextContent = (pane, collection, targetId, update) => {
    const current = session()
    if (!current || current.id !== id) return
    const before = projectJewelCase.templates[pane][collection].find(item => item.id === targetId)
    const head = current.project.caseInsert.templates[pane][collection].find(item => item.id === targetId)
    if (!before || !head) return
    const content = (item: typeof head) => 'items' in item ? caseTextListContent(item) : caseTextBlockContent(item)
    if (!normalizedProjectValueMatches(content(before), content(head))) return
    const updated = typeof update === 'function' ? update(readProjectJewelCase()) : update
    const after = updated.templates[pane][collection].find(item => item.id === targetId)
    if (!after) return
    const target = { sessionId: id, expectedRevision: current.revision, pane, id: targetId }
    if ('items' in after) root.commitCaseTextListContent({ ...target, content: caseTextListContent(after) })
    else root.commitCaseTextBlockContent({ ...target, content: caseTextBlockContent(after) })
  }

  function handleCaseInsertExportGuideToggle(guideIds: readonly JewelCaseGuideId[], checked: boolean) {
    const current = session()
    if (current && current.id === id) root.commitCaseExportGuides({
      sessionId: id, expectedRevision: current.revision, guideIds, checked,
    })
  }
  return { projectJewelCase, readProjectJewelCase, setProjectJewelCase, editTemplateTextContent, handleCaseInsertExportGuideToggle }
}
