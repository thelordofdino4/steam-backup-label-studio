import type { NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'
import type { ProjectJewelCaseState } from '../project/projectTypes.ts'

type CaseDocument = NormalizedCaseInsertProject['caseInsert']
type Surface = CaseDocument['templates']['cover']
type SpineSide = CaseDocument['spine']['left']

function imageCollections(surface: Surface | SpineSide) {
  return {
    artworkSlots: [...surface.artworkSlots],
    logoSlots: [...surface.logoSlots],
    markSlots: [...surface.markSlots],
  }
}

function surfaceView(surface: Surface): ProjectJewelCaseState['templates']['cover'] {
  return {
    ...surface,
    ...imageCollections(surface),
    textBlocks: [...surface.textBlocks],
    textLists: surface.textLists.map(list => ({ ...list, items: [...list.items] })),
  }
}

function spineView(side: SpineSide): ProjectJewelCaseState['spine']['left'] {
  return { ...side, ...imageCollections(side), textBlocks: [...side.textBlocks] }
}

/** The editor consumes mutable array types. Copy those containers while keeping
 * each committed image, text style and placement attached to its document. */
export function caseInsertDocumentView(document: CaseDocument): ProjectJewelCaseState {
  return {
    templateType: document.templateType,
    templates: {
      cover: surfaceView(document.templates.cover),
      tray: surfaceView(document.templates.tray),
    },
    spine: {
      mirrored: document.spine.mirrored,
      left: spineView(document.spine.left),
      right: spineView(document.spine.right),
    },
    export: { ...document.export, surfaces: [...document.export.surfaces], guideIds: [...document.export.guideIds] },
  }
}
