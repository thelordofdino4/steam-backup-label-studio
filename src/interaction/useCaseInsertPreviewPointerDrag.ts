import {
  useCallback,
  useMemo,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import { createPreviewEditableElementId } from '../editor/previewEditableRegistry.ts'
import { getJewelCaseFrontImageSlotLayoutSliderRanges } from '../layout/jewelCaseFrontLayout.ts'
import { getJewelCaseBackImageSlotLayoutSliderRanges } from '../layout/jewelCaseBackLayout.ts'
import { offsetPreviewPoint, previewSnapGuides, snapPreviewDrag, type PreviewMovement, type SnapGuides } from './previewMovement.ts'
import {
  updateCaseInsertImageSlotLayoutPosition,
} from '../caseInsert/imageSlotTransitions.ts'
import {
  type JewelCaseSpineImageSlotGroupKey,
  type JewelCaseSpineImageSlotKey,
} from '../caseInsert/jewelCaseTransitions.ts'
import {
  getCaseInsertTemplatePaneConfig,
  type CaseInsertImageSlotGroupKey,
  type CaseInsertTemplatePaneId,
} from '../caseInsert/templateSurfaces.ts'
import {
  type CaseInsertPrimaryImageSlotKey,
} from '../caseInsert/templateSurfaceTransitions.ts'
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
  movement: PreviewMovement
  template: CaseInsertTemplatePreviewPointerHandlers
  spine: CaseInsertSpinePreviewPointerHandlers
}

function artworkPointerKey(target: CaseInsertDragTarget) {
  if (target.scope === 'templateTextBlock') return `case-text-pointer:${target.paneId}:${target.textBlockId}`
  if (target.scope === 'templateTextList') return `case-list-pointer:${target.paneId}:${target.textListId}`
  if (target.scope === 'spineTextBlock') return `case-text-pointer:${target.side}:${target.textBlockId}`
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
  const [snap, setSnap] = useState(false)
  const [guides, setGuides] = useState<SnapGuides>()
  const logoRanges = useCallback((pane: CaseInsertTemplatePaneId, slot: ProjectCaseInsertImageSlot) =>
    pane === 'cover'
      ? getJewelCaseFrontImageSlotLayoutSliderRanges(slot, layout, 'titleArtwork')
      : getJewelCaseBackImageSlotLayoutSliderRanges(slot, layout, 'logo'), [layout])
  const logoId = createPreviewEditableElementId('case', activeTemplatePane, 'titleArtwork')
  const movement: PreviewMovement = {
    snap, setSnap, guides,
    supports: id => id === logoId,
    nudge(id, delta) {
      const key = 'case-logo-nudge'
      if (id !== logoId || !artworkDraft.begin(key, activeTemplatePane, { primary: 'titleArtwork' })) return
      artworkDraft.update(key, slot => updateCaseInsertImageSlotLayoutPosition(slot,
        clampDragPointToRange(offsetPreviewPoint(slot.layout, delta), toDragPointRange(logoRanges(activeTemplatePane, slot)))))
      artworkDraft.finish(key)
    },
  }
  const caseInsertPointerDrag = usePercentPointerDrag<
    CaseInsertDragState,
    Element
  >({
    applyReleasePoint: true,
    stopPropagation: true,
    getBounds: (dragState) => dragState.bounds,
    onDragEnd: (state, commit) => {
      setGuides(undefined)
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
      if (!key) return
      const target = dragState.target
      let feedback: SnapGuides | undefined
      if (target.scope === 'spineTitle') artworkDraft.updateSpineTitleLayout(key, draggedPoint)
      else if (target.scope === 'templateTextBlock' || target.scope === 'templateTextList' || target.scope === 'spineTextBlock')
        artworkDraft.updateText(key, draggedPoint)
      else artworkDraft.update(key, slot => {
        if (!snap || target.scope !== 'templatePrimaryImage' || target.slotKey !== 'titleArtwork')
          return updateCaseInsertImageSlotLayoutPosition(slot, draggedPoint)
        const ranges = logoRanges(target.paneId, slot)
        const snapped = snapPreviewDrag(draggedPoint, dragState, ranges)
        const next = updateCaseInsertImageSlotLayoutPosition(slot, snapped.point)
        const region = getTemplateOverlayRegionBounds(target.paneId, layout)
        if (region) feedback = previewSnapGuides(snapped, next.layout, {
          region: {
            x: region.x * 100 / layout.width,
            y: region.y * 100 / layout.height,
            width: region.width * 100 / layout.width,
            height: region.height * 100 / layout.height,
          },
        })
        return next
      })
      if (snap) setGuides(feedback)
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
      if (key && (target.scope === 'templateTextBlock' || target.scope === 'templateTextList' || target.scope === 'spineTextBlock'))
        artworkDraft.beginText(key, target)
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
        slotKey === 'titleArtwork' ? toDragPointRange(logoRanges(paneId, slot)) : getPrimaryImageRange(slotKey),
        {
          scope: 'templatePrimaryImage',
          paneId,
          slotKey,
        },
      )
    },
    [beginDrag, caseInsert.templates, layout, logoRanges],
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
      movement,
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
