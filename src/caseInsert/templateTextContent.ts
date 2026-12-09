import type { SetStateAction } from 'react'
import type { ProjectCaseInsertTextBlock, ProjectCaseInsertTextList, ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { CaseInsertTemplatePaneId } from './templateSurfaces.ts'

type TextSource = Pick<ProjectCaseInsertTextBlock, 'enabled' | 'source' | 'contentMode' | 'htmlSource' | 'markdownSource'>
export type CaseTextListContent = TextSource & Pick<ProjectCaseInsertTextList, 'items'>
export type CaseTextBlockContent = TextSource & Pick<ProjectCaseInsertTextBlock, 'value'>
export type CaseTextListPresentation = Omit<ProjectCaseInsertTextList, keyof CaseTextListContent>
export type CaseTextBlockPresentation = Omit<ProjectCaseInsertTextBlock, keyof CaseTextBlockContent>
export type EditCaseTemplateTextContent = (
  pane: CaseInsertTemplatePaneId, collection: 'textBlocks' | 'textLists', id: string,
  update: SetStateAction<ProjectJewelCaseState>,
) => void

function textSource({ enabled, source, contentMode, htmlSource, markdownSource }: TextSource) {
  return { enabled, source, ...(contentMode !== undefined && { contentMode }),
    ...(htmlSource !== undefined && { htmlSource }), ...(markdownSource !== undefined && { markdownSource }) }
}

export function caseTextListContent(list: TextSource & { items: readonly string[] }) {
  return { ...textSource(list), items: list.items }
}

export function caseTextBlockContent(block: CaseTextBlockContent) {
  return { ...textSource(block), value: block.value }
}

export function caseTextListPresentation({ id, label, layout, style, avoidVisualElements }: CaseTextListPresentation): CaseTextListPresentation {
  return { id, label, layout, style, avoidVisualElements }
}

export function caseTextBlockPresentation(block: ProjectCaseInsertTextBlock): CaseTextBlockPresentation {
  return { ...caseTextListPresentation(block), align: block.align }
}
