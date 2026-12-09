import type { SetStateAction } from 'react'
import type { ProjectCaseInsertTextList, ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { CaseInsertTemplatePaneId } from './templateSurfaces.ts'

export type CaseTextListContent = Pick<ProjectCaseInsertTextList,
  'enabled' | 'items' | 'source' | 'contentMode' | 'htmlSource' | 'markdownSource'>
export type CaseTextListPresentation = Omit<ProjectCaseInsertTextList, keyof CaseTextListContent>
export type EditCaseTextListContent = (
  pane: CaseInsertTemplatePaneId, id: string,
  update: SetStateAction<ProjectJewelCaseState>,
) => void

export function caseTextListContent(list: Readonly<Omit<CaseTextListContent, 'items'> & { items: readonly string[] }>) {
  const { enabled, items, source, contentMode, htmlSource, markdownSource } = list
  return { enabled, items, source, ...(contentMode !== undefined && { contentMode }),
    ...(htmlSource !== undefined && { htmlSource }), ...(markdownSource !== undefined && { markdownSource }) }
}

export function caseTextListPresentation(list: ProjectCaseInsertTextList): CaseTextListPresentation {
  const { id, label, layout, style, avoidVisualElements } = list
  return { id, label, layout, style, avoidVisualElements }
}
