import type { SetStateAction } from 'react'
import type { ProjectCaseInsertTextBlock, ProjectCaseInsertTextList, ProjectJewelCaseState } from '../project/projectTypes.ts'
import type { CaseInsertTemplatePaneId } from './templateSurfaces.ts'

import type { CaseInsertPreviewTextTarget } from './previewTextSelection.ts'
import { getJewelCaseSpineSideScopedId } from './jewelCaseTransitions.ts'
import type { JewelCaseSpineSide } from './types.ts'

export type SpineTextTarget = Extract<CaseInsertPreviewTextTarget, { scope: 'spineTitle' | 'spineTextBlock' }>
export type EditSpineTitlePlacement = (
  side: JewelCaseSpineSide, update: (state: ProjectJewelCaseState) => ProjectJewelCaseState,
) => void
export type SpineTitlePlacement = Pick<ProjectCaseInsertTextBlock, 'align' | 'layout'>
export function spineTitlePlacement({ align, layout }: SpineTitlePlacement): SpineTitlePlacement {
  return { align, layout }
}

export type EditSpineTextContent = (target: SpineTextTarget, update: SetStateAction<ProjectJewelCaseState>) => void

export function spineTextRecord<T extends { readonly id: string }>(spine: { title: T; textBlocks: readonly T[] }, side: JewelCaseSpineSide, target: SpineTextTarget) {
  return target.scope === 'spineTitle' ? spine.title : spine.textBlocks.find(block => block.id === getJewelCaseSpineSideScopedId(side, target.textBlockId))
}

type TextSource = Pick<ProjectCaseInsertTextBlock, 'enabled' | 'source' | 'contentMode' | 'htmlSource' | 'markdownSource'> & { avoidVisualElements?: boolean; style?: ProjectCaseInsertTextBlock['style']; layout?: ProjectCaseInsertTextBlock['layout'] }
export type CaseTextListContent = TextSource & Pick<ProjectCaseInsertTextList, 'items'>
export type CaseTextBlockContent = TextSource & Pick<ProjectCaseInsertTextBlock, 'value'> & Partial<Pick<ProjectCaseInsertTextBlock, 'align'>>
export type CaseTextListPresentation = Omit<ProjectCaseInsertTextList, keyof CaseTextListContent>
export type CaseTextBlockPresentation = Omit<ProjectCaseInsertTextBlock, keyof CaseTextBlockContent>
export type EditCaseTemplateTextContent = (
  pane: CaseInsertTemplatePaneId, collection: 'textBlocks' | 'textLists', id: string,
  update: SetStateAction<ProjectJewelCaseState>,
) => void

function textSource({ enabled, source, style, layout, avoidVisualElements = false, contentMode, htmlSource, markdownSource }: TextSource) {
  return { enabled, source, avoidVisualElements, ...(style !== undefined && { style }), ...(layout !== undefined && { layout }), ...(contentMode !== undefined && { contentMode }),
    ...(htmlSource !== undefined && { htmlSource }), ...(markdownSource !== undefined && { markdownSource }) }
}

export function caseTextListContent(list: TextSource & { items: readonly string[] }) {
  return { ...textSource(list), items: list.items }
}

export function caseTextBlockContent(block: CaseTextBlockContent) {
  return { ...textSource(block), value: block.value, ...(block.align !== undefined && { align: block.align }) }
}

export function caseTextListPresentation({ id, label }: CaseTextListPresentation): CaseTextListPresentation {
  return { id, label }
}

export function caseTextBlockPresentation(block: ProjectCaseInsertTextBlock): CaseTextBlockPresentation {
  return caseTextListPresentation(block)
}
