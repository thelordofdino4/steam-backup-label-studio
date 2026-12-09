import { createDefaultCaseInsertTextStyle, getCaseInsertTextBlockStyleRole, getCaseInsertTextListStyleRole } from '../caseInsert/textStyles.ts'
import { useCallback, useContext, useMemo, useState, useSyncExternalStore, type SetStateAction } from 'react'
import { ApplicationLifecycleRuntimeContext } from '../app/applicationLifecycleRuntimeContext.ts'
import { createDefaultProjectJewelCaseState, DEFAULT_CASE_INSERT_PROJECT_TITLE } from '../caseInsert/defaults.ts'
import { getJewelCaseSpineEditSides } from '../caseInsert/jewelCaseTransitions.ts'
import type { JewelCaseSpineSide } from '../caseInsert/types.ts'
import { caseTextListContent, caseTextListPresentation, type CaseTextListPresentation,
  caseTextBlockContent, caseTextBlockPresentation, type CaseTextBlockPresentation,
  spineTextRecord, spineTitlePlacement, type EditSpineTitlePlacement, type CaseTextBlockContent, type EditSpineTextContent, type EditCaseTemplateTextContent } from '../caseInsert/templateTextContent.ts'
import type { ProjectCaseInsertSurfaceState, ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { JewelCaseGuideId } from '../templates/caseInsertTemplates.ts'
import { normalizedProjectValueMatches, type NormalizedCaseInsertProject, type CaseMarkChanges, type CaseMarkRating } from '../lifecycle/canonicalProject.ts'

import { caseBannerPlacement, useCaseArtworkDraft } from './useCaseArtworkDraft.ts'
import type { EditCaseTemplateArtwork } from '../caseInsert/templateArtworkGroup.ts'

type LegacySurface = Omit<ProjectCaseInsertSurfaceState, 'markSlots' | 'steamBanner' | 'logoSlots' | 'textLists' | 'textBlocks' | 'artworkSlots' | 'additionalArtworkEnabled' | 'background' | 'titleArtwork'> & {
  textLists: CaseTextListPresentation[]; textBlocks: CaseTextBlockPresentation[]
}
type SpineSide = ProjectJewelCaseState['spine']['left']
type LegacySpineSide = Omit<SpineSide, 'markSlots' | 'steamBanner' | 'logoSlots' | 'title' | 'textBlocks' | 'artworkSlots' | 'additionalArtworkEnabled' | 'background' | 'titleArtwork'> & { title: Pick<CaseTextBlockPresentation, 'id' | 'label'>; textBlocks: CaseTextBlockPresentation[] }
type LegacyFields = Omit<ProjectJewelCaseState, 'export' | 'templates' | 'spine'> & {
  spine: Record<JewelCaseSpineSide, LegacySpineSide>
  templates: { cover: LegacySurface; tray: LegacySurface }
}
type CaseDocument = NormalizedCaseInsertProject['caseInsert']
const defaults = createDefaultProjectJewelCaseState(DEFAULT_CASE_INSERT_PROJECT_TITLE)

function legacySurface(surface: ProjectCaseInsertSurfaceState): LegacySurface {
  return { textLists: surface.textLists.map(caseTextListPresentation), textBlocks: surface.textBlocks.map(caseTextBlockPresentation) }
}

function legacySpineSide(side: SpineSide): LegacySpineSide {
  const { id, label } = side.title
  return { title: { id, label },
    textBlocks: side.textBlocks.map(caseTextBlockPresentation) }
}

function withBlocks(layouts: CaseTextBlockPresentation[], blocks: CaseDocument['spine']['left']['textBlocks']): SpineSide['textBlocks'] {
  return layouts.map(layout => {
    const block = blocks.find(item => item.id === layout.id)
    return block ? { ...layout, ...caseTextBlockContent(block), style: block.style }
      : { ...layout, enabled: false, avoidVisualElements: false, value: '', source: 'manual',
          style: createDefaultCaseInsertTextStyle(getCaseInsertTextBlockStyleRole(layout)) }
  })
}

function withSpineContent(side: LegacySpineSide, document: CaseDocument['spine']['left']): SpineSide {
  return { ...side, markSlots: [...document.markSlots], steamBanner: document.steamBanner, logoSlots: [...document.logoSlots], background: document.background, titleArtwork: document.titleArtwork, additionalArtworkEnabled: document.additionalArtworkEnabled, artworkSlots: [...document.artworkSlots], title: { ...side.title, ...spineTitlePlacement(document.title), ...caseTextBlockContent(document.title), style: document.title.style }, textBlocks: withBlocks(side.textBlocks, document.textBlocks) }
}

function withTextContent(surface: LegacySurface, document: CaseDocument['templates']['tray']): ProjectCaseInsertSurfaceState {
  return { ...surface, markSlots: [...document.markSlots], steamBanner: document.steamBanner, logoSlots: [...document.logoSlots], background: document.background, titleArtwork: document.titleArtwork,
    additionalArtworkEnabled: document.additionalArtworkEnabled, artworkSlots: [...document.artworkSlots],
    textBlocks: withBlocks(surface.textBlocks, document.textBlocks), textLists: surface.textLists.map(layout => {
    const list = document.textLists.find(item => item.id === layout.id)
    return list ? { ...layout, ...caseTextListContent(list), style: list.style, items: [...list.items] }
      : { ...layout, enabled: false, avoidVisualElements: false, items: [], source: 'manual',
          style: createDefaultCaseInsertTextStyle(getCaseInsertTextListStyleRole(layout)) }
  }) }
}

function withDocument(fields: LegacyFields, document: CaseDocument): ProjectJewelCaseState {
  return { ...fields, spine: { mirrored: document.spine.mirrored,
    left: withSpineContent(fields.spine.left, document.spine.left), right: withSpineContent(fields.spine.right, document.spine.right),
  }, templates: {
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
    templateType: defaults.templateType, spine: { left: legacySpineSide(defaults.spine.left), right: legacySpineSide(defaults.spine.right) },
    templates: { cover: legacySurface(defaults.templates.cover), tray: legacySurface(defaults.templates.tray) },
  }))
  const { controller: artworkDraft, draft } = useCaseArtworkDraft(root)
  const projectJewelCase = useMemo(() => {
    const project = withDocument(fields, selected)
    if (!draft) return project
    if ('titlePlacements' in draft) {
      const spine = { ...project.spine }
      for (const side of getJewelCaseSpineEditSides(spine, draft.side)) {
        const placement = draft.titlePlacements[side]
        if (placement) spine[side] = { ...spine[side], title: { ...spine[side].title, ...placement } }
      }
      return { ...project, spine }
    }
    if ('banner' in draft) {
      const change = caseBannerPlacement(selected, draft.banner)
      if ('pane' in change) {
        const surface = project.templates[change.pane]
        return { ...project, templates: { ...project.templates, [change.pane]: { ...surface, steamBanner: change.banner } } }
      }
      const spine = { ...project.spine }
      for (const side of getJewelCaseSpineEditSides(spine, change.side)) {
        const banner = change.banners[side]
        if (banner) spine[side] = { ...spine[side], steamBanner: banner }
      }
      return { ...project, spine }
    }
    if ('side' in draft) {
      const spine = { ...project.spine }
      for (const side of getJewelCaseSpineEditSides(spine, draft.side)) {
        const next = draft.slots[side]
        if (next) spine[side] = draft.primary ? { ...spine[side], [draft.primary]: next }
          : { ...spine[side], [draft.collection]: spine[side][draft.collection].map(slot => slot.id === next.id ? next : slot) }
      }
      return { ...project, spine }
    }
    const surface = project.templates[draft.pane]
    return { ...project, templates: { ...project.templates, [draft.pane]: {
      ...surface, ...(draft.primary ? { [draft.primary]: draft.slot }
        : { [draft.collection]: surface[draft.collection].map(slot => slot.id === draft.slot.id ? draft.slot : slot) }),
    } } }
  }, [fields, selected, draft])
  // Ordinary list content and guide edits leave the legacy capture callback stable.
  const readProjectJewelCase = useCallback(() => withDocument(fields, document()), [fields, document])
  const setProjectJewelCase = useCallback((update: SetStateAction<ProjectJewelCaseState>) => {
    setFields(previous => {
      const shown = withDocument(previous, document())
      const updated = typeof update === 'function' ? update(shown) : update
      const surface = (pane: 'cover' | 'tray') => updated.templates[pane] === shown.templates[pane]
        ? previous.templates[pane] : legacySurface(updated.templates[pane])
      const cover = surface('cover'), tray = surface('tray')
      const side = (key: JewelCaseSpineSide) => updated.spine[key] === shown.spine[key] ? previous.spine[key] : legacySpineSide(updated.spine[key])
      const left = side('left'), right = side('right')
      return previous.templateType === updated.templateType && previous.spine.left === left && previous.spine.right === right &&
        previous.templates.cover === cover && previous.templates.tray === tray ? previous
        : { templateType: updated.templateType, spine: { left, right }, templates: { cover, tray } }
    })
  }, [document])

  const editCaseMarks = useCallback((update: (state: ProjectJewelCaseState) => ProjectJewelCaseState, rating?: CaseMarkRating) => {
    if (artworkDraft.finish().status !== 'success') return false
    const current = session()
    if (!current || current.id !== id) return false
    const before = readProjectJewelCase()
    const after = update(before)
    const changes: CaseMarkChanges = {}
    for (const pane of ['cover', 'tray'] as const) {
      const slots = after.templates[pane].markSlots
      if (slots !== before.templates[pane].markSlots) changes[pane] = slots
    }
    for (const side of ['left', 'right'] as const) {
      const slots = after.spine[side].markSlots
      if (slots !== before.spine[side].markSlots) changes[side] = slots
    }
    const result = root.commitCaseMarks({ sessionId: current.id, expectedRevision: current.revision, changes, rating })
    return result === 'committed' || result === 'no-op'
  }, [artworkDraft, id, readProjectJewelCase, root, session])

  const editTemplateArtwork: EditCaseTemplateArtwork = useCallback((pane, update, target) => {
    if (target === 'markSlots') return editCaseMarks(update)
    if (artworkDraft.finish().status !== 'success') return false
    const current = session()
    if (!current || current.id !== id) return false
    const updated = update(readProjectJewelCase()).templates[pane]
    const basis = { sessionId: current.id, expectedRevision: current.revision, pane }
    const result = target === 'steamBanner' ? root.commitCaseBanner({ ...basis, change: { pane, banner: updated.steamBanner } })
      : target === 'logoSlots' ? root.commitCaseTemplateLogos({ ...basis, slots: updated.logoSlots })
      : target ? root.commitCasePrimaryArtwork({ ...basis, key: target, slot: updated[target] })
      : root.commitCaseArtworkGroup({ ...basis, group: { additionalArtworkEnabled: updated.additionalArtworkEnabled, artworkSlots: updated.artworkSlots } })
    return result === 'committed' || result === 'no-op'
  }, [artworkDraft, editCaseMarks, id, readProjectJewelCase, root, session])

  const editSpineArtwork: import('../caseInsert/templateArtworkGroup.ts').EditCaseSpineArtwork = useCallback((side, update, target) => {
    if (target === 'markSlots') return editCaseMarks(update)
    if (artworkDraft.finish().status !== 'success') return false
    const current = session()
    if (!current || current.id !== id) return false
    const spine = current.project.caseInsert.spine
    const updated = update(readProjectJewelCase()).spine
    const sides = getJewelCaseSpineEditSides(spine, side)
    if (target === 'steamBanner') {
      const banners = Object.fromEntries(sides.map(side => [side, updated[side].steamBanner]))
      const result = root.commitCaseBanner({ sessionId: current.id, expectedRevision: current.revision, change: { side, banners } })
      return result === 'committed' || result === 'no-op'
    }
    const edit = target === 'logoSlots'
      ? { logos: Object.fromEntries(sides.map(side => [side, updated[side].logoSlots])) }
      : target ? { key: target, slots: Object.fromEntries(sides.map(side => [side, updated[side][target]])) }
      : { groups: Object.fromEntries(sides.map(side => [side, updated[side]])) }
    const result = root.commitCaseSpineArtwork({ sessionId: current.id, expectedRevision: current.revision, side, ...edit })
    return result === 'committed' || result === 'no-op'
  }, [artworkDraft, editCaseMarks, id, readProjectJewelCase, root, session])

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

  const editSpineText: EditSpineTextContent = (target, update) => {
    const current = session()
    if (!current || current.id !== id) return
    const shown = projectJewelCase.spine, head = current.project.caseInsert.spine
    if (shown.mirrored !== head.mirrored) return
    const sides = getJewelCaseSpineEditSides(head, target.side)
    const content: Partial<Record<JewelCaseSpineSide, CaseTextBlockContent>> = {}
    const updated = typeof update === 'function' ? update(readProjectJewelCase()) : update
    for (const side of sides) {
      const before = spineTextRecord(shown[side], side, target), live = spineTextRecord(head[side], side, target)
      if (!before && !live && side !== target.side) continue
      const after = spineTextRecord(updated.spine[side], side, target)
      if (!before || !live || !after || !normalizedProjectValueMatches(caseTextBlockContent(before), caseTextBlockContent(live))) return
      content[side] = caseTextBlockContent(after)
    }
    root.commitCaseSpineText({ sessionId: id, expectedRevision: current.revision, change: { kind: 'content', target, sides: content } })
  }

  const editSpineTitlePlacement: EditSpineTitlePlacement = (side, update) => {
    if (artworkDraft.finish().status !== 'success') return
    const current = session()
    if (!current || current.id !== id) return
    const before = readProjectJewelCase()
    const updated = update(before)
    const sides = Object.fromEntries(getJewelCaseSpineEditSides(before.spine, side)
      .map(key => [key, spineTitlePlacement(updated.spine[key].title)]))
    root.commitCaseSpineText({ sessionId: current.id, expectedRevision: current.revision,
      change: { kind: 'title-placement', side, sides } })
  }

  function setSpineMirrored(mirrored: boolean) {
    if (artworkDraft.finish().status !== 'success') return false
    const current = session()
    if (!current || current.id !== id) return false
    const result = root.commitCaseSpineText({ sessionId: id, expectedRevision: current.revision, change: { kind: 'mirror', mirrored } })
    return result === 'committed' || result === 'no-op'
  }

  function handleCaseInsertExportGuideToggle(guideIds: readonly JewelCaseGuideId[], checked: boolean) {
    const current = session()
    if (current && current.id === id) root.commitCaseExportGuides({
      sessionId: id, expectedRevision: current.revision, guideIds, checked,
    })
  }
  return { projectJewelCase, readProjectJewelCase, setProjectJewelCase, editCaseMarks, artworkDraft, editTemplateArtwork, editSpineArtwork, editTemplateTextContent, editSpineText, editSpineTitlePlacement, setSpineMirrored, handleCaseInsertExportGuideToggle }
}
