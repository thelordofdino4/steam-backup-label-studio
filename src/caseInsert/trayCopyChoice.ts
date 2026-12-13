import { caseInsertDocumentView } from './documentView.ts'
import { createCaseInsertPngExportLayout } from './exportLayout.ts'
import { getImportedDescription, getImportedFeatureItems } from './backCoverCopyFit.ts'
import { assessBackCoverCopy, createBackCoverCopyFitReview, type BackCoverCopyAssessment } from './backCoverCopyFitReview.ts'
import { getRenderedCaseInsertTextBlock } from './textContent.ts'
import { getCaseInsertBackTextBlockRole, getCaseInsertBackTextBlockReadabilityRole } from './textReadability.ts'
import { caseTextBlockContent, caseTextListContent } from './templateTextContent.ts'
import { createCaseInsertTemplateTextAvoidanceRegions } from '../layout/caseInsertTextOccupiedRegions.ts'
import { getJewelCaseBackTextBlockPreviewLayout, getJewelCaseBackTextListPreviewLayout } from '../layout/jewelCaseBackLayout.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import type { CaseInsertProjectSession } from '../lifecycle/projectSession.ts'
import type { CaseInsertBrandingSourceCatalog } from './brandingSlotSources.ts'

export type TrayCopyOption = {
  id: string
  label: string
  text: string
  assessment: BackCoverCopyAssessment
  items?: readonly string[]
}

export function reviewTrayCopy(session: CaseInsertProjectSession, id: string, brandingSources: CaseInsertBrandingSourceCatalog) {
  const game = session.project.game.selectedSteamGame
  if (!game) return null
  const state = caseInsertDocumentView(session.project.caseInsert)
  const tray = state.templates.tray
  const block = tray.textBlocks.find(item => item.id === id)
  const list = tray.textLists.find(item => item.id === id)
  const target = block ?? list
  if (!target?.enabled) return null
  const layout = createCaseInsertPngExportLayout(state, 'tray')
  const avoidance = createCaseInsertTemplateTextAvoidanceRegions({ paneId: 'tray', templateState: tray, layout, brandingSources })
  const role = block ? getCaseInsertBackTextBlockRole(block) : 'features'
  const rendered = block && getRenderedCaseInsertTextBlock(block, brandingSources.projectMetadata)
  // Empty enabled targets still have placement. Measure a candidate in that same box.
  const geometry = rendered
    ? getJewelCaseBackTextBlockPreviewLayout(rendered.value.trim() ? rendered : { ...rendered, value: getImportedDescription(game) }, layout, getCaseInsertBackTextBlockRole(rendered), avoidance)
    : list && getJewelCaseBackTextListPreviewLayout(list, layout, avoidance, true)
  const current = { id, source: target.source, text: rendered?.value ?? bulletText(list?.items ?? []), layout: geometry ?? null }
  const review = createBackCoverCopyFitReview(game, { [role]: current })
  const options: TrayCopyOption[] = []
  let advice = ''
  if (id === 'tray-description') {
    options.push(...review.description.variants)
    const text = getImportedDescription(game)
    if (text && !options.some(option => option.text === text)) {
      options.push({ id: 'original', label: 'Imported description', text, assessment: assessBackCoverCopy(text, current, target.label, 'description') })
    }
  } else if (id === 'tray-feature-bullets') {
    const all = getImportedFeatureItems(game)
    for (const prefix of review.features.prefixes) {
      const count = prefix.items.length
      options.push({ id: String(count), label: `${count} of ${all.length} bullets`, text: bulletText(prefix.items), items: prefix.items, assessment: prefix.assessment })
    }
    const text = bulletText(all)
    if (text && !options.some(option => option.text === text)) {
      options.push({ id: 'original', label: 'All imported bullets', text, items: all, assessment: assessBackCoverCopy(text, current, target.label, 'features') })
    }
  } else {
    advice = role === 'legalText'
      ? 'Keep the required notices. Make room by shortening the description or using fewer feature bullets.'
      : 'Keep the requirements wording. To make more room, reduce the feature list or move lower-priority copy.'
  }
  const assessment = assessBackCoverCopy(current.text, current, target.label,
    role === 'features' ? role : getCaseInsertBackTextBlockReadabilityRole(role))
  const choices = options.filter(option => option.text.trim())
  const suggested = choices.filter(option => option.assessment.status === 'estimated' && !option.assessment.warnings.length)
    .sort((a, b) => b.text.length - a.text.length)[0]
  return { id, sessionId: session.id, expectedRevision: session.revision, current, assessment, choices,
    suggested: assessment.warnings.length ? suggested?.id : undefined,
    advice: assessment.warnings.length ? advice : '' }
}

function bulletText(items: readonly string[]) {
  return items.map(item => `- ${item}`).join('\n')
}

export function acceptTrayCopy(root: ApplicationLifecycleCompositionRoot, review: NonNullable<ReturnType<typeof reviewTrayCopy>>, choice: string) {
  const session = root.getLifecycleState().activeSession
  if (session?.kind !== 'caseInsert' || session.id !== review.sessionId || session.revision !== review.expectedRevision) return 'stale'
  const option = review.choices.find(candidate => candidate.id === choice)
  if (!option || option.assessment.status !== 'estimated') return 'invalid'
  const tray = session.project.caseInsert.templates.tray
  const edit = { pane: 'tray' as const, id: review.id, sessionId: session.id, expectedRevision: session.revision }
  const plain = { source: 'steam-selected' as const, contentMode: undefined, htmlSource: undefined, markdownSource: undefined }
  if (review.id === 'tray-feature-bullets' && option.items) {
    const list = tray.textLists.find(item => item.id === review.id)
    if (list?.enabled) return root.commitCaseTextListContent({ ...edit, content: { ...caseTextListContent(list), ...plain, items: [...option.items] } })
  }
  if (review.id === 'tray-description') {
    const block = tray.textBlocks.find(item => item.id === review.id)
    if (block?.enabled) return root.commitCaseTextBlockContent({ ...edit, content: { ...caseTextBlockContent(block), ...plain, value: option.text } })
  }
  return 'invalid'
}
