import {
  useCallback,
  useMemo,
  type Dispatch,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from 'react'
import {
  updateCaseInsertImageSlotLayoutPosition,
} from '../caseInsert/imageSlotTransitions.ts'
import {
  getJewelCaseSpineSideScopedId,
  updateProjectJewelCaseSpineSides,
  type JewelCaseSpineImageSlotGroupKey,
  type JewelCaseSpineImageSlotKey,
} from '../caseInsert/jewelCaseTransitions.ts'
import {
  getCaseInsertTemplatePaneConfig,
  type CaseInsertImageSlotGroupKey,
  type CaseInsertTemplatePaneId,
} from '../caseInsert/templateSurfaces.ts'
import {
  updateCaseInsertTemplateImageSlot,
  updateCaseInsertTemplateImageSlotInGroup,
  updateCaseInsertTemplateTextBlock,
  updateCaseInsertTemplateTextList,
  type CaseInsertPrimaryImageSlotKey,
} from '../caseInsert/templateSurfaceTransitions.ts'
import {
  updateCaseInsertTextBlockLayoutPosition,
  updateCaseInsertTextListLayoutPosition,
} from '../caseInsert/textTransitions.ts'
import type {
  CaseInsertLayoutPoint,
  JewelCaseSpineSide,
} from '../caseInsert/types.ts'
import {
  createJewelCasePreviewLayout,
  type CaseInsertPreviewLayout,
} from '../layout/caseInsertPreviewLayout.ts'
import type {
  JewelCasePixelRect,
} from '../layout/jewelCaseLayout.ts'
import type {
  ProjectCaseInsertImageSlot,
  ProjectCaseInsertTextBlock,
  ProjectCaseInsertTextList,
  ProjectJewelCaseState,
} from '../project/projectTypes.ts'
import { createCaseInsertSpineGuideLayout } from '../layout/caseInsertGuideLayout.ts'
import { getJewelCaseSpineSafeBounds } from '../layout/jewelCaseSpineLayout.ts'
import type { CaseInsertLayoutSliderRanges } from '../layout/caseInsertElementSafeZone.ts'
import { getLegacySpineImageDragPlacement, toDragPointRange } from './caseInsertBoxDragPlacement.ts'
import type { JewelCaseRegionId } from '../templates/caseInsertTemplates.ts'
import {
  OFFSET_DRAG_POINT_RANGE,
  PERCENT_DRAG_POINT_RANGE,
  clampDragPointToRange,
  createPercentDragState,
  type DragBounds,
  type DragPointRange,
  type PercentDragState,
} from './dragGeometry.ts'
import {
  MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
} from './textMoveHandleDrag.ts'
import { usePercentPointerDrag } from './usePointerDragAdapters.ts'
import type { PointerDragActivationOptions } from './usePointerDrag.ts'
import {
  getCaseInsertArtworkViewportDragPlacement,
} from './caseInsertArtworkViewportDrag.ts'

type CaseInsertDragRange = 'offset' | 'percent' | DragPointRange

type TemplatePrimaryImageDragTarget = {
  scope: 'templatePrimaryImage'
  paneId: CaseInsertTemplatePaneId
  slotKey: CaseInsertPrimaryImageSlotKey
}

type TemplateGroupedImageDragTarget = {
  scope: 'templateGroupedImage'
  paneId: CaseInsertTemplatePaneId
  slotKey: CaseInsertImageSlotGroupKey
  slotId: string
}

type TemplateTextBlockDragTarget = {
  scope: 'templateTextBlock'
  paneId: CaseInsertTemplatePaneId
  textBlockId: string
}

type TemplateTextListDragTarget = {
  scope: 'templateTextList'
  paneId: CaseInsertTemplatePaneId
  textListId: string
}

type SpinePrimaryImageDragTarget = {
  scope: 'spinePrimaryImage'
  side: JewelCaseSpineSide
  slotKey: JewelCaseSpineImageSlotKey
}

type SpineGroupedImageDragTarget = {
  scope: 'spineGroupedImage'
  side: JewelCaseSpineSide
  slotKey: JewelCaseSpineImageSlotGroupKey
  slotId: string
}

type SpineTitleDragTarget = {
  scope: 'spineTitle'
  side: JewelCaseSpineSide
}

type SpineTextBlockDragTarget = {
  scope: 'spineTextBlock'
  side: JewelCaseSpineSide
  textBlockId: string
}

type CaseInsertDragTarget =
  | TemplatePrimaryImageDragTarget
  | TemplateGroupedImageDragTarget
  | TemplateTextBlockDragTarget
  | TemplateTextListDragTarget
  | SpinePrimaryImageDragTarget
  | SpineGroupedImageDragTarget
  | SpineTitleDragTarget
  | SpineTextBlockDragTarget

type CaseInsertDragState = PercentDragState & {
  bounds: DragBounds
  pointRange: DragPointRange
  target: CaseInsertDragTarget
}

export type CaseInsertTemplatePreviewPointerHandlers = {
  handleTemplatePrimaryImageSlotPointerDown: (
    event: PointerEvent<Element>,
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertPrimaryImageSlotKey,
  ) => void
  handleTemplateGroupedImageSlotPointerDown: (
    event: PointerEvent<Element>,
    paneId: CaseInsertTemplatePaneId,
    slotKey: CaseInsertImageSlotGroupKey,
    slotId: string,
  ) => void
  handleTemplateTextBlockPointerDown: (
    event: PointerEvent<Element>,
    paneId: CaseInsertTemplatePaneId,
    textBlockId: string,
  ) => void
  handleTemplateTextListPointerDown: (
    event: PointerEvent<Element>,
    paneId: CaseInsertTemplatePaneId,
    textListId: string,
  ) => void
  handleTemplatePointerMove: (event: PointerEvent<Element>) => void
  handleTemplatePointerUp: (event: PointerEvent<Element>) => void
}

export type CaseInsertSpinePreviewPointerHandlers = {
  handleSpinePrimaryImageSlotPointerDown: (
    event: PointerEvent<Element>,
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotKey,
  ) => void
  handleSpineGroupedImageSlotPointerDown: (
    event: PointerEvent<Element>,
    side: JewelCaseSpineSide,
    slotKey: JewelCaseSpineImageSlotGroupKey,
    slotId: string,
  ) => void
  handleSpineTitlePointerDown: (
    event: PointerEvent<Element>,
    side: JewelCaseSpineSide,
    ranges: CaseInsertLayoutSliderRanges,
  ) => void
  handleSpineTextBlockPointerDown: (
    event: PointerEvent<Element>,
    side: JewelCaseSpineSide,
    textBlockId: string,
    ranges: CaseInsertLayoutSliderRanges,
  ) => void
  handleSpinePointerMove: (event: PointerEvent<Element>) => void
  handleSpinePointerUp: (event: PointerEvent<Element>) => void
}

export type CaseInsertPreviewPointerHandlers = {
  template: CaseInsertTemplatePreviewPointerHandlers
  spine: CaseInsertSpinePreviewPointerHandlers
}

function artworkPointerKey(target: CaseInsertDragTarget) {
  if (target.scope === 'spineTitle') return `case-spine-title-pointer:${target.side}`
  if (target.scope === 'spinePrimaryImage') return `case-spine-primary-pointer:${target.side}:${target.slotKey}`
  if (target.scope === 'spineGroupedImage') return `case-spine-pointer:${target.side}:${target.slotId}`
  if (target.scope === 'templatePrimaryImage') return `case-primary-pointer:${target.paneId}:${target.slotKey}`
  return target.scope === 'templateGroupedImage'
    ? `case-artwork-pointer:${target.paneId}:${target.slotId}` : null
}

type UseCaseInsertPreviewPointerDragOptions = {
  artworkDraft: import('../hooks/useCaseArtworkDraft.ts').CaseArtworkDraft
  preview: {
    caseInsertPreviewRef: RefObject<HTMLDivElement | null>
    activeTemplatePane: CaseInsertTemplatePaneId
  }
  caseInsert: ProjectJewelCaseState
  setProjectJewelCase: Dispatch<SetStateAction<ProjectJewelCaseState>>
}

function getCaseInsertDragPointRange(
  range: CaseInsertDragRange,
): DragPointRange {
  if (typeof range !== 'string') {
    return range
  }

  return range === 'offset'
    ? OFFSET_DRAG_POINT_RANGE
    : PERCENT_DRAG_POINT_RANGE
}

function getRegionBounds(
  layout: CaseInsertPreviewLayout,
  regionId: JewelCaseRegionId,
) {
  return layout.regions.find((region) => region.regionId === regionId)?.bounds ??
    null
}

function getTemplateOverlayRegionBounds(
  paneId: CaseInsertTemplatePaneId,
  layout: CaseInsertPreviewLayout,
) {
  const paneConfig = getCaseInsertTemplatePaneConfig(paneId)
  const regionId = paneId === 'cover'
    ? paneConfig.safeRegionId
    : paneConfig.panelRegionId

  return getRegionBounds(layout, regionId)
}

function getTemplatePrimaryImageDragRegion(
  paneId: CaseInsertTemplatePaneId,
  slotKey: CaseInsertPrimaryImageSlotKey,
  layout: CaseInsertPreviewLayout,
) {
  const paneConfig = getCaseInsertTemplatePaneConfig(paneId)

  return slotKey === 'background'
    ? getRegionBounds(layout, paneConfig.printRegionId)
    : getTemplateOverlayRegionBounds(paneId, layout)
}

function getTemplateGroupedImageDragRegion(
  paneId: CaseInsertTemplatePaneId,
  layout: CaseInsertPreviewLayout,
) {
  return getTemplateOverlayRegionBounds(paneId, layout)
}

function getTemplateTextDragRegion(
  paneId: CaseInsertTemplatePaneId,
  layout: CaseInsertPreviewLayout,
) {
  return getTemplateOverlayRegionBounds(paneId, layout)
}

function getCssDragBounds(
  caseInsertPreviewRef: RefObject<HTMLDivElement | null>,
  layout: CaseInsertPreviewLayout,
  region: JewelCasePixelRect | null,
): DragBounds | null {
  const previewRect = caseInsertPreviewRef.current?.getBoundingClientRect()

  if (
    !previewRect ||
    !region ||
    layout.width <= 0 ||
    layout.height <= 0 ||
    region.width <= 0 ||
    region.height <= 0
  ) {
    return null
  }

  return {
    width: region.width / layout.width * previewRect.width,
    height: region.height / layout.height * previewRect.height,
  }
}

function createCaseInsertDragState({
  bounds,
  event,
  range,
  startLayout,
  target,
}: {
  bounds: DragBounds
  event: PointerEvent<Element>
  range: CaseInsertDragRange
  startLayout: CaseInsertLayoutPoint
  target: CaseInsertDragTarget
}): CaseInsertDragState {
  return {
    ...createPercentDragState(
      event.pointerId,
      event.clientX,
      event.clientY,
      startLayout.x,
      startLayout.y,
    ),
    bounds,
    pointRange: getCaseInsertDragPointRange(range),
    target,
  }
}

function updateCaseInsertDragTargetPosition(
  state: ProjectJewelCaseState,
  target: CaseInsertDragTarget,
  point: CaseInsertLayoutPoint,
): ProjectJewelCaseState {
  switch (target.scope) {
    case 'templatePrimaryImage':
      return updateCaseInsertTemplateImageSlot(
        state,
        target.paneId,
        target.slotKey,
        (slot) => updateCaseInsertImageSlotLayoutPosition(slot, point),
      )
    case 'templateGroupedImage':
      return updateCaseInsertTemplateImageSlotInGroup(
        state,
        target.paneId,
        target.slotKey,
        target.slotId,
        (slot) => updateCaseInsertImageSlotLayoutPosition(slot, point),
      )
    case 'templateTextBlock':
      return updateCaseInsertTemplateTextBlock(
        state,
        target.paneId,
        target.textBlockId,
        (textBlock) => updateCaseInsertTextBlockLayoutPosition(textBlock, point),
      )
    case 'templateTextList':
      return updateCaseInsertTemplateTextList(
        state,
        target.paneId,
        target.textListId,
        (textList) => updateCaseInsertTextListLayoutPosition(textList, point),
      )
    case 'spinePrimaryImage':
      return updateProjectJewelCaseSpineSides(
        state,
        target.side,
        (spineSide) => ({
          ...spineSide,
          [target.slotKey]: updateCaseInsertImageSlotLayoutPosition(
            spineSide[target.slotKey],
            point,
          ),
        }),
      )
    case 'spineGroupedImage':
      return updateProjectJewelCaseSpineSides(
        state,
        target.side,
        (spineSide, side) => {
          const slotId = getJewelCaseSpineSideScopedId(side, target.slotId)

          return {
            ...spineSide,
            [target.slotKey]: spineSide[target.slotKey].map((slot) =>
              slot.id === slotId
                ? updateCaseInsertImageSlotLayoutPosition(slot, point)
                : slot),
          }
        },
      )
    case 'spineTitle':
      return updateProjectJewelCaseSpineSides(
        state,
        target.side,
        (spineSide) => ({
          ...spineSide,
          title: updateCaseInsertTextBlockLayoutPosition(
            spineSide.title,
            point,
          ),
        }),
      )
    case 'spineTextBlock':
      return updateProjectJewelCaseSpineSides(
        state,
        target.side,
        (spineSide, side) => {
          const textBlockId = getJewelCaseSpineSideScopedId(
            side,
            target.textBlockId,
          )

          return {
            ...spineSide,
            textBlocks: spineSide.textBlocks.map((textBlock) =>
              textBlock.id === textBlockId
                ? updateCaseInsertTextBlockLayoutPosition(textBlock, point)
                : textBlock),
          }
        },
      )
    default:
      return state
  }
}

function getTemplateGroupedImageRange(): CaseInsertDragRange {
  return 'percent'
}

function getPrimaryImageRange(
  slotKey: CaseInsertPrimaryImageSlotKey | JewelCaseSpineImageSlotKey,
): CaseInsertDragRange {
  return slotKey === 'background' ? 'offset' : 'percent'
}

function findTemplateTextBlock(
  caseInsert: ProjectJewelCaseState,
  paneId: CaseInsertTemplatePaneId,
  textBlockId: string,
): ProjectCaseInsertTextBlock | null {
  return caseInsert.templates[paneId].textBlocks.find(
    (textBlock) => textBlock.id === textBlockId,
  ) ?? null
}

function findTemplateTextList(
  caseInsert: ProjectJewelCaseState,
  paneId: CaseInsertTemplatePaneId,
  textListId: string,
): ProjectCaseInsertTextList | null {
  return caseInsert.templates[paneId].textLists.find(
    (textList) => textList.id === textListId,
  ) ?? null
}

function findTemplateGroupedImageSlot(
  caseInsert: ProjectJewelCaseState,
  paneId: CaseInsertTemplatePaneId,
  slotKey: CaseInsertImageSlotGroupKey,
  slotId: string,
): ProjectCaseInsertImageSlot | null {
  return caseInsert.templates[paneId][slotKey].find(
    (slot) => slot.id === slotId,
  ) ?? null
}

function findSpineGroupedImageSlot(
  caseInsert: ProjectJewelCaseState,
  side: JewelCaseSpineSide,
  slotKey: JewelCaseSpineImageSlotGroupKey,
  slotId: string,
): ProjectCaseInsertImageSlot | null {
  return caseInsert.spine[side][slotKey].find((slot) => slot.id === slotId) ??
    null
}

function findSpineTextBlock(
  caseInsert: ProjectJewelCaseState,
  side: JewelCaseSpineSide,
  textBlockId: string,
): ProjectCaseInsertTextBlock | null {
  return caseInsert.spine[side].textBlocks.find(
    (textBlock) => textBlock.id === textBlockId,
  ) ?? null
}

export function useCaseInsertPreviewPointerDrag({
  artworkDraft,
  preview,
  caseInsert,
  setProjectJewelCase,
}: UseCaseInsertPreviewPointerDragOptions) {
  const { activeTemplatePane, caseInsertPreviewRef } = preview
  const layout = useMemo(
    () => createJewelCasePreviewLayout(
      caseInsert.templateType,
      getCaseInsertTemplatePaneConfig(activeTemplatePane).surfaceId,
    ),
    [activeTemplatePane, caseInsert.templateType],
  )
  const spineLayout = useMemo(
    () => createCaseInsertSpineGuideLayout(layout, caseInsert.spine),
    [layout, caseInsert.spine],
  )
  const caseInsertPointerDrag = usePercentPointerDrag<
    CaseInsertDragState,
    Element
  >({
    applyReleasePoint: true,
    stopPropagation: true,
    getBounds: (dragState) => dragState.bounds,
    onDragEnd: (state, commit) => {
      const key = artworkPointerKey(state.target)
      if (key && commit) artworkDraft.finish(key)
      else if (key) artworkDraft.cancel(key)
    },
    onDraggedPoint: (dragState, point) => {
      const draggedPoint = clampDragPointToRange(
        point,
        dragState.pointRange,
      )

      const key = artworkPointerKey(dragState.target)
      if (key) {
        if (dragState.target.scope === 'spineTitle') artworkDraft.updateSpineTitleLayout(key, draggedPoint)
        else artworkDraft.update(key, slot => updateCaseInsertImageSlotLayoutPosition(slot, draggedPoint))
        return
      }
      setProjectJewelCase((currentCaseInsert) =>
        updateCaseInsertDragTargetPosition(
          currentCaseInsert,
          dragState.target,
          draggedPoint,
        ),
      )
    },
  })

  const beginDrag = useCallback(
    (
      event: PointerEvent<Element>,
      region: JewelCasePixelRect | null,
      startLayout: CaseInsertLayoutPoint,
      range: CaseInsertDragRange,
      target: CaseInsertDragTarget,
      activationOptions?: PointerDragActivationOptions,
    ) => {
      const bounds = getCssDragBounds(caseInsertPreviewRef, layout, region)

      if (!bounds) {
        return
      }

      caseInsertPointerDrag.beginPointerDrag(
        event,
        createCaseInsertDragState({
          bounds,
          event,
          range,
          startLayout,
          target,
        }),
        activationOptions,
      )
      const key = artworkPointerKey(target)
      if (key && target.scope === 'spineTitle') artworkDraft.beginSpineTitle(key, target.side)
      if (key && target.scope === 'templateGroupedImage') artworkDraft.begin(key, target.paneId, { slotId: target.slotId, collection: target.slotKey })
      if (key && target.scope === 'spineGroupedImage') artworkDraft.beginSpine(key, target.side, { slotId: target.slotId, collection: target.slotKey })
      if (key && target.scope === 'spinePrimaryImage') artworkDraft.beginSpine(key, target.side, { primary: target.slotKey })
      if (key && target.scope === 'templatePrimaryImage') artworkDraft.begin(key, target.paneId, { primary: target.slotKey })
    },
    [artworkDraft, caseInsertPointerDrag, caseInsertPreviewRef, layout],
  )

  const handleTemplatePrimaryImageSlotPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      paneId: CaseInsertTemplatePaneId,
      slotKey: CaseInsertPrimaryImageSlotKey,
    ) => {
      const slot = caseInsert.templates[paneId][slotKey]

      beginDrag(
        event,
        getTemplatePrimaryImageDragRegion(paneId, slotKey, layout),
        slot.layout,
        getPrimaryImageRange(slotKey),
        {
          scope: 'templatePrimaryImage',
          paneId,
          slotKey,
        },
      )
    },
    [beginDrag, caseInsert.templates, layout],
  )

  const handleTemplateGroupedImageSlotPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      paneId: CaseInsertTemplatePaneId,
      slotKey: CaseInsertImageSlotGroupKey,
      slotId: string,
    ) => {
      const slot = findTemplateGroupedImageSlot(
        caseInsert,
        paneId,
        slotKey,
        slotId,
      )

      if (!slot) {
        return
      }

      const hasActiveViewport = slotKey === 'artworkSlots' &&
        slot.reservedArtworkViewport != null
      const viewportPlacement = hasActiveViewport
        ? getCaseInsertArtworkViewportDragPlacement({
            owner: paneId === 'cover' ? 'cover' : 'tray',
            slot,
            layout,
          })
        : null

      if (hasActiveViewport && !viewportPlacement) {
        return
      }

      beginDrag(
        event,
        viewportPlacement?.region ??
          getTemplateGroupedImageDragRegion(paneId, layout),
        viewportPlacement?.start ?? slot.layout,
        viewportPlacement?.pointRange ?? getTemplateGroupedImageRange(),
        {
          scope: 'templateGroupedImage',
          paneId,
          slotId,
          slotKey,
        },
      )
    },
    [beginDrag, caseInsert, layout],
  )

  const handleTemplateTextBlockPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      paneId: CaseInsertTemplatePaneId,
      textBlockId: string,
    ) => {
      const textBlock = findTemplateTextBlock(caseInsert, paneId, textBlockId)

      if (!textBlock) {
        return
      }

      beginDrag(
        event,
        getTemplateTextDragRegion(paneId, layout),
        textBlock.layout,
        'percent',
        {
          scope: 'templateTextBlock',
          paneId,
          textBlockId,
        },
        MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
      )
    },
    [beginDrag, caseInsert, layout],
  )

  const handleTemplateTextListPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      paneId: CaseInsertTemplatePaneId,
      textListId: string,
    ) => {
      const textList = findTemplateTextList(caseInsert, paneId, textListId)

      if (!textList) {
        return
      }

      beginDrag(
        event,
        getTemplateTextDragRegion(paneId, layout),
        textList.layout,
        'percent',
        {
          scope: 'templateTextList',
          paneId,
          textListId,
        },
        MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
      )
    },
    [beginDrag, caseInsert, layout],
  )

  const handleSpinePrimaryImageSlotPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      side: JewelCaseSpineSide,
      slotKey: JewelCaseSpineImageSlotKey,
    ) => {
      const slot = caseInsert.spine[side][slotKey]
      const placement = slotKey === 'background'
        ? {
            region: getRegionBounds(layout, side === 'left' ? 'leftSpine' : 'rightSpine'),
            start: slot.layout,
            pointRange: OFFSET_DRAG_POINT_RANGE,
          }
        : getLegacySpineImageDragPlacement(side, slot, spineLayout, 'titleArtwork')
      if (!placement) return

      beginDrag(
        event,
        placement.region,
        placement.start,
        placement.pointRange,
        {
          scope: 'spinePrimaryImage',
          side,
          slotKey,
        },
      )
    },
    [beginDrag, caseInsert.spine, layout, spineLayout],
  )

  const handleSpineGroupedImageSlotPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      side: JewelCaseSpineSide,
      slotKey: JewelCaseSpineImageSlotGroupKey,
      slotId: string,
    ) => {
      const slot = findSpineGroupedImageSlot(caseInsert, side, slotKey, slotId)

      if (!slot) {
        return
      }

      const hasActiveViewport = slotKey === 'artworkSlots' &&
        slot.reservedArtworkViewport != null
      const placement = hasActiveViewport
        ? getCaseInsertArtworkViewportDragPlacement({
            owner: side === 'left' ? 'left-spine' : 'right-spine',
            slot,
            layout: spineLayout,
          })
        : getLegacySpineImageDragPlacement(
            side, slot, spineLayout,
            slotKey === 'artworkSlots' ? 'artwork' : slotKey === 'logoSlots' ? 'logo' : 'mark',
          )
      if (!placement) return

      beginDrag(
        event,
        placement.region,
        placement.start,
        placement.pointRange,
        {
          scope: 'spineGroupedImage',
          side,
          slotId,
          slotKey,
        },
      )
    },
    [beginDrag, caseInsert, spineLayout],
  )

  const handleSpineTitlePointerDown = useCallback(
    (event: PointerEvent<Element>, side: JewelCaseSpineSide, ranges: CaseInsertLayoutSliderRanges) => {
      const range = toDragPointRange(ranges)
      const title = caseInsert.spine[side].title

      beginDrag(
        event,
        getJewelCaseSpineSafeBounds(side, spineLayout),
        clampDragPointToRange(title.layout, range),
        range,
        {
          scope: 'spineTitle',
          side,
        },
        MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
      )
    },
    [beginDrag, caseInsert.spine, spineLayout],
  )

  const handleSpineTextBlockPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      side: JewelCaseSpineSide,
      textBlockId: string,
      ranges: CaseInsertLayoutSliderRanges,
    ) => {
      const range = toDragPointRange(ranges)
      const textBlock = findSpineTextBlock(caseInsert, side, textBlockId)

      if (!textBlock) {
        return
      }

      beginDrag(
        event,
        getJewelCaseSpineSafeBounds(side, spineLayout),
        clampDragPointToRange(textBlock.layout, range),
        range,
        {
          scope: 'spineTextBlock',
          side,
          textBlockId,
        },
        MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
      )
    },
    [beginDrag, caseInsert, spineLayout],
  )

  const cancelCaseInsertPreviewPointerDrag = useCallback(() => {
    caseInsertPointerDrag.cancelPointerDrag()
  }, [caseInsertPointerDrag])

  return {
    cancelCaseInsertPreviewPointerDrag,
    caseInsertPreviewPointerHandlers: {
      template: {
        handleTemplatePrimaryImageSlotPointerDown,
        handleTemplateGroupedImageSlotPointerDown,
        handleTemplateTextBlockPointerDown,
        handleTemplateTextListPointerDown,
        handleTemplatePointerMove: caseInsertPointerDrag.handlePointerMove,
        handleTemplatePointerUp: caseInsertPointerDrag.endPointerDrag,
      },
      spine: {
        handleSpinePrimaryImageSlotPointerDown,
        handleSpineGroupedImageSlotPointerDown,
        handleSpineTitlePointerDown,
        handleSpineTextBlockPointerDown,
        handleSpinePointerMove: caseInsertPointerDrag.handlePointerMove,
        handleSpinePointerUp: caseInsertPointerDrag.endPointerDrag,
      },
    },
  }
}
