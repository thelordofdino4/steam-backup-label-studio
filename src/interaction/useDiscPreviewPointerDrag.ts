import { useCallback, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react'
import {
  isCurvedCopyrightDiscTextLayout,
  updateDraggedDiscTextLayoutPosition,
  type DiscTextKey,
  type DiscTextLayoutSettings,
} from '../discText/index'
import {
  createElementPercentDragState,
  createPercentDragState,
  createPixelDragState,
  type DragPoint,
  type PercentDragState,
  type PixelDragState,
} from './dragGeometry'
import {
  clampAdditionalArtworkElementLayoutToSafeZone,
  clampLogoAssetLayoutToSafeZone,
  clampMediaMarkLayoutToSafeZone,
  clampProjectPlatformMarksToSafeZone,
  clampProjectTechnicalMarksToSafeZone,
  clampTitleArtworkLayoutToSafeZone,
  clampRatingBadgeLayoutToSafeZone,
  clampStraightDiscTextLayoutToSafeZone,
} from '../layout/discElementSafeZone'
import {
  getAdditionalArtworkElementImageSize,
  getAdditionalArtworkElementLayout,
  setAdditionalArtworkElementLayout,
  updateAdditionalArtworkElementLayoutPosition,
} from '../project/projectAdditionalArtwork'
import {
  getLogoAssetLayout,
  getLogoAssetSize,
  setLogoAssetLayout,
  updateLogoAssetLayoutPosition,
  type LogoAssetKey,
} from '../project/projectLogoAssets'
import {
  updateMediaMarkLayoutPosition,
} from '../project/projectMediaMark'
import {
  getProjectPlatformMarkAsset,
  markProjectPlatformMarksManual,
  updatePlatformMarkLayoutPosition,
} from '../project/projectPlatformMarks'
import {
  getProjectTechnicalMarkAsset,
  updateTechnicalMarkLayoutPosition,
} from '../project/projectTechnicalMarks'
import {
  setTitleArtworkLayout,
  updateTitleArtworkLayoutPosition,
} from '../project/projectTitleArtwork'
import {
  getRatingBadgeElementLayout,
  setRatingBadgeElementLayout,
  updateRatingBadgeElementLayoutPosition,
  type RatingBadgeElementKey,
} from '../project/projectRatingBadge'
import type {
  BackgroundImageSize,
  BackgroundOffset,
  PlatformMarkValue,
  ProjectAdditionalArtwork,
  ProjectLogoAssets,
  ProjectMediaMark,
  ProjectMetadata,
  ProjectPlatformMarks,
  ProjectRatingBadge,
  ProjectTechnicalMarks,
  ProjectTitleArtwork,
  TechnicalMarkValue,
} from '../project/projectTypes'
import type { DiscTextStyleSettings } from '../discText/styles'
import type { DiscTemplate } from '../types/template'
import {
  usePercentPointerDrag,
  usePixelPointerDrag,
} from './usePointerDragAdapters'
import {
  MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS,
  TEXT_BODY_DRAG_ACTIVATION_OPTIONS,
} from './textMoveHandleDrag'
import type { PointerDragActivationOptions } from './usePointerDrag'
import { clampBackgroundOffsetToImageBounds } from '../image/backgroundImage'

type TextDragState = {
  key: DiscTextKey
} & PercentDragState

type LogoDragState = {
  logoKey: LogoAssetKey
  additionalLogoId?: string
} & PercentDragState

type TitleArtworkDragState = PercentDragState

type AdditionalArtworkDragState = {
  elementId: string
} & PercentDragState

type RatingBadgeDragState = {
  badgeKey: RatingBadgeElementKey
} & PercentDragState

type MediaMarkDragState = PercentDragState

type PlatformMarkDragState = {
  value: PlatformMarkValue
} & PercentDragState

type TechnicalMarkDragState = {
  value: TechnicalMarkValue
  assetId?: string | null
} & PercentDragState

type ArtworkDragBinding<Value> = {
  value: Value
  begin(key: string): boolean
  update(key: string, derive: (before: Value) => Value): void
  finish(key: string): unknown
  cancel(key: string): void
}

type StateBinding<TValue> = {
  value: TValue
  setValue: Dispatch<SetStateAction<TValue>>
}

type UseDiscPreviewPointerDragOptions = {
  preview: {
    discPreviewRef: RefObject<HTMLDivElement | null>
    selectedDiscTemplate: DiscTemplate
  }
  background: {
    imageUrl: string | null
    imageSize: BackgroundImageSize | null
    scale: number
    offset: BackgroundOffset
    begin: (key: string) => boolean
    updateOffset: (key: string, offset: BackgroundOffset) => void
    finish: (key: string) => unknown
    cancel: (key?: string) => void
  }
  discText: {
    layout: DiscTextLayoutSettings
    styles: DiscTextStyleSettings
    getTextContent: (key: DiscTextKey) => string
    begin(gesture: string, key: DiscTextKey): boolean
    update(gesture: string, derive: (layout: DiscTextLayoutSettings) => DiscTextLayoutSettings): void
    finish(gesture: string): unknown
    cancel(gesture: string): void
  }
  logoAssets: StateBinding<ProjectLogoAssets>
  titleArtwork: ArtworkDragBinding<ProjectTitleArtwork>
  additionalArtwork: ArtworkDragBinding<ProjectAdditionalArtwork>
  ratingBadge: Omit<ArtworkDragBinding<ProjectRatingBadge>, 'begin'> & {
    begin(key: string, badgeKey: RatingBadgeElementKey): boolean
    projectMetadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>
  }
  mediaMark: ArtworkDragBinding<ProjectMediaMark>
  platformMarks: ArtworkDragBinding<ProjectPlatformMarks>
  technicalMarks: ArtworkDragBinding<ProjectTechnicalMarks>
}

function useDiscPreviewPercentDrag<TDragState extends PercentDragState>(
  discPreviewRef: RefObject<HTMLDivElement | null>,
  onDraggedPoint: (dragState: TDragState, draggedPoint: DragPoint) => void,
) {
  return usePercentPointerDrag<TDragState>({
    stopPropagation: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint,
  })
}

const artworkPointerKey = (pointerId: number) => `disc-artwork:${pointerId}`
const textPointerKey = (pointerId: number) => `disc-text:${pointerId}`
const backgroundPointerKey = (pointerId: number) => `disc-preview:${pointerId}`

export function useDiscPreviewPointerDrag({
  preview,
  background,
  discText,
  logoAssets,
  titleArtwork,
  additionalArtwork,
  ratingBadge,
  mediaMark,
  platformMarks,
  technicalMarks,
}: UseDiscPreviewPointerDragOptions) {
  const { discPreviewRef, selectedDiscTemplate } = preview
  const backgroundPointerDrag = usePixelPointerDrag<
    PixelDragState,
    HTMLDivElement
  >({
    getScale: () => {
      const previewElement = discPreviewRef.current
      const previewRect = previewElement?.getBoundingClientRect()

      return previewElement && previewRect && previewElement.offsetWidth > 0
        ? previewRect.width / previewElement.offsetWidth
        : 1
    },
    onDraggedOffset: (dragState, nextOffset) => {
      const previewElement = discPreviewRef.current
      const previewRect = previewElement?.getBoundingClientRect()
      const previewWidth = previewElement?.offsetWidth ?? previewRect?.width

      background.updateOffset(
        backgroundPointerKey(dragState.pointerId),
        previewWidth
          ? clampBackgroundOffsetToImageBounds(
              nextOffset,
              background.imageSize,
              background.scale,
              previewWidth,
            )
          : nextOffset,
      )
    },
  })

  const discTextPointerDrag = usePercentPointerDrag<TextDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(dragState, draggedPoint) {
      discText.update(textPointerKey(dragState.pointerId), currentLayout => {
        const nextLayout = updateDraggedDiscTextLayoutPosition(
          currentLayout,
          dragState.key,
          draggedPoint,
        )
        const nextTextLayout = nextLayout[dragState.key]

        return {
          ...nextLayout,
          [dragState.key]: isCurvedCopyrightDiscTextLayout(
            dragState.key,
            currentLayout[dragState.key],
          )
            ? nextTextLayout
            : clampStraightDiscTextLayoutToSafeZone(
                dragState.key,
                nextTextLayout,
                selectedDiscTemplate,
                discText.getTextContent(dragState.key),
                undefined,
                discText.styles,
              ),
        }
      })
    },
    onDragEnd(drag, commit) {
      const gesture = textPointerKey(drag.pointerId)
      if (commit) discText.finish(gesture)
      else discText.cancel(gesture)
    },
  })

  const logoAssetPointerDrag = useDiscPreviewPercentDrag<LogoDragState>(
    discPreviewRef,
    (dragState, draggedPoint) => {
      logoAssets.setValue((currentLogoAssets) => {
        const nextLogoAssets = updateLogoAssetLayoutPosition(
          currentLogoAssets,
          dragState.logoKey,
          draggedPoint,
          dragState.additionalLogoId,
        )
        const nextLayout = clampLogoAssetLayoutToSafeZone(
          getLogoAssetLayout(
            nextLogoAssets,
            dragState.logoKey,
            dragState.additionalLogoId,
          ),
          selectedDiscTemplate,
          getLogoAssetSize(
            nextLogoAssets,
            dragState.logoKey,
            dragState.additionalLogoId,
          ),
        )

        return setLogoAssetLayout(
          nextLogoAssets,
          dragState.logoKey,
          nextLayout,
          dragState.additionalLogoId,
        )
      })
    },
  )

  const titleArtworkPointerDrag = usePercentPointerDrag<TitleArtworkDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(drag, point) {
      titleArtwork.update(artworkPointerKey(drag.pointerId), before => {
        const next = updateTitleArtworkLayoutPosition(before, point)
        const layout = clampTitleArtworkLayoutToSafeZone(next.layout, selectedDiscTemplate, next.imageSize)
        return setTitleArtworkLayout(next, layout)
      })
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) titleArtwork.finish(key)
      else titleArtwork.cancel(key)
    },
  })

  const additionalArtworkPointerDrag = usePercentPointerDrag<AdditionalArtworkDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(drag, point) {
      additionalArtwork.update(artworkPointerKey(drag.pointerId), before => {
        const next = updateAdditionalArtworkElementLayoutPosition(before, drag.elementId, point)
        const layout = clampAdditionalArtworkElementLayoutToSafeZone(
          getAdditionalArtworkElementLayout(next, drag.elementId), selectedDiscTemplate,
          getAdditionalArtworkElementImageSize(next, drag.elementId),
        )
        return setAdditionalArtworkElementLayout(next, drag.elementId, layout)
      })
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) additionalArtwork.finish(key)
      else additionalArtwork.cancel(key)
    },
  })

  const ratingBadgePointerDrag = usePercentPointerDrag<RatingBadgeDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(dragState, draggedPoint) {
      ratingBadge.update(artworkPointerKey(dragState.pointerId), currentBadge => {
        const nextBadge = updateRatingBadgeElementLayoutPosition(
          currentBadge,
          dragState.badgeKey,
          draggedPoint,
        )
        const nextLayout = dragState.badgeKey === 'primary'
          ? clampRatingBadgeLayoutToSafeZone(
              {
                ...nextBadge,
                metadata: ratingBadge.projectMetadata,
              },
              selectedDiscTemplate,
            )
          : clampRatingBadgeLayoutToSafeZone(
              {
                source: 'placeholder',
                customImageSize: null,
                layout: nextBadge.uskBadge.layout,
                metadata: {
                  ratingSystem: 'USK',
                  ratingValue: nextBadge.uskBadge.ratingValue,
                },
              },
              selectedDiscTemplate,
            )

        return setRatingBadgeElementLayout(
          nextBadge,
          dragState.badgeKey,
          nextLayout,
        )
      })
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) ratingBadge.finish(key)
      else ratingBadge.cancel(key)
    },
  })

  const mediaMarkPointerDrag = usePercentPointerDrag<MediaMarkDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(drag, point) {
      mediaMark.update(artworkPointerKey(drag.pointerId), current => {
        const next = updateMediaMarkLayoutPosition(current, point)
        return { ...next, layout: clampMediaMarkLayoutToSafeZone(next, selectedDiscTemplate) }
      })
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) mediaMark.finish(key)
      else mediaMark.cancel(key)
    },
  })

  const platformMarkPointerDrag = usePercentPointerDrag<PlatformMarkDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(drag, point) {
      platformMarks.update(artworkPointerKey(drag.pointerId), current => {
        const next = updatePlatformMarkLayoutPosition(current, drag.value, point)
        return markProjectPlatformMarksManual(clampProjectPlatformMarksToSafeZone(next, selectedDiscTemplate))
      })
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) platformMarks.finish(key)
      else platformMarks.cancel(key)
    },
  })

  const technicalMarkPointerDrag = usePercentPointerDrag<TechnicalMarkDragState>({
    applyReleasePoint: true,
    getBounds: () => discPreviewRef.current?.getBoundingClientRect(),
    onDraggedPoint(drag, point) {
      technicalMarks.update(artworkPointerKey(drag.pointerId), before => clampProjectTechnicalMarksToSafeZone(
        updateTechnicalMarkLayoutPosition(before, drag.value, point, drag.assetId), selectedDiscTemplate))
    },
    onDragEnd(drag, commit) {
      const key = artworkPointerKey(drag.pointerId)
      if (commit) technicalMarks.finish(key)
      else technicalMarks.cancel(key)
    },
  })

  const handleBackgroundPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!background.imageUrl || event.button !== 0 || !event.isPrimary ||
          !background.begin(backgroundPointerKey(event.pointerId))) {
        return
      }

      backgroundPointerDrag.beginPointerDrag(
        event,
        createPixelDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          background.offset,
        ),
      )
    },
    [background, backgroundPointerDrag],
  )

  const beginDiscTextDrag = useCallback(
    (
      event: PointerEvent<Element>,
      key: DiscTextKey,
      activationOptions: PointerDragActivationOptions,
    ) => {
      if (!discText.begin(textPointerKey(event.pointerId), key)) return
      discTextPointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          discText.layout[key].x,
          discText.layout[key].y,
          { key },
        ),
        activationOptions,
      )
    },
    [discText, discTextPointerDrag],
  )
  const handleDiscTextPointerDown = useCallback(
    (event: PointerEvent<Element>, key: DiscTextKey) => {
      beginDiscTextDrag(event, key, TEXT_BODY_DRAG_ACTIVATION_OPTIONS)
    },
    [beginDiscTextDrag],
  )

  const handleDiscTextMoveHandlePointerDown = useCallback(
    (event: PointerEvent<Element>, key: DiscTextKey) => {
      beginDiscTextDrag(event, key, MOVE_HANDLE_DRAG_ACTIVATION_OPTIONS)
    },
    [beginDiscTextDrag],
  )

  const handleLogoAssetPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      logoKey: LogoAssetKey,
      additionalLogoId?: string,
    ) => {
      const layout = getLogoAssetLayout(logoAssets.value, logoKey, additionalLogoId)

      logoAssetPointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          layout.x,
          layout.y,
          { logoKey, additionalLogoId },
        ),
      )
    },
    [logoAssetPointerDrag, logoAssets.value],
  )

  const handleTitleArtworkPointerDown = useCallback(
    (event: PointerEvent<Element>) => {
      if (!titleArtwork.begin(artworkPointerKey(event.pointerId))) return
      titleArtworkPointerDrag.beginPointerDrag(
        event,
        createPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          titleArtwork.value.layout.x,
          titleArtwork.value.layout.y,
        ),
      )
    },
    [
      titleArtwork,
      titleArtworkPointerDrag,
    ],
  )

  const handleAdditionalArtworkPointerDown = useCallback(
    (event: PointerEvent<Element>, elementId: string) => {
      if (!additionalArtwork.begin(artworkPointerKey(event.pointerId))) return
      const layout = getAdditionalArtworkElementLayout(
        additionalArtwork.value,
        elementId,
      )

      additionalArtworkPointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          layout.x,
          layout.y,
          { elementId },
        ),
      )
    },
    [additionalArtworkPointerDrag, additionalArtwork],
  )

  const handleRatingBadgePointerDown = useCallback(
    (event: PointerEvent<Element>, badgeKey: RatingBadgeElementKey = 'primary') => {
      if (event.button !== 0 || !event.isPrimary || !ratingBadge.begin(artworkPointerKey(event.pointerId), badgeKey)) return
      const layout = getRatingBadgeElementLayout(ratingBadge.value, badgeKey)

      ratingBadgePointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          layout.x,
          layout.y,
          { badgeKey },
        ),
      )
    },
    [ratingBadge, ratingBadgePointerDrag],
  )

  const handleMediaMarkPointerDown = useCallback(
    (event: PointerEvent<Element>) => {
      if (event.button !== 0 || !event.isPrimary || !mediaMark.begin(artworkPointerKey(event.pointerId))) return
      mediaMarkPointerDrag.beginPointerDrag(
        event,
        createPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          mediaMark.value.layout.x,
          mediaMark.value.layout.y,
        ),
      )
    },
    [mediaMark, mediaMarkPointerDrag],
  )

  const handlePlatformMarkPointerDown = useCallback(
    (event: PointerEvent<Element>, value: PlatformMarkValue) => {
      if (event.button !== 0 || !event.isPrimary || !platformMarks.begin(artworkPointerKey(event.pointerId))) return
      const asset = getProjectPlatformMarkAsset(platformMarks.value, value)

      platformMarkPointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          asset.layout.x,
          asset.layout.y,
          { value },
        ),
      )
    },
    [platformMarkPointerDrag, platformMarks],
  )

  const handleTechnicalMarkPointerDown = useCallback(
    (
      event: PointerEvent<Element>,
      value: TechnicalMarkValue,
      assetId?: string | null,
    ) => {
      if (event.button !== 0 || !event.isPrimary || !technicalMarks.begin(artworkPointerKey(event.pointerId))) return
      const asset = getProjectTechnicalMarkAsset(
        technicalMarks.value,
        value,
        undefined,
        assetId,
      )

      technicalMarkPointerDrag.beginPointerDrag(
        event,
        createElementPercentDragState(
          event.pointerId,
          event.clientX,
          event.clientY,
          asset.layout.x,
          asset.layout.y,
          { value, assetId },
        ),
      )
    },
    [technicalMarks, technicalMarkPointerDrag],
  )

  const cancelPreviewPointerDrag = useCallback(() => {
    background.cancel()
    backgroundPointerDrag.cancelPointerDrag()
    discTextPointerDrag.cancelPointerDrag()
    logoAssetPointerDrag.cancelPointerDrag()
    titleArtworkPointerDrag.cancelPointerDrag()
    additionalArtworkPointerDrag.cancelPointerDrag()
    ratingBadgePointerDrag.cancelPointerDrag()
    mediaMarkPointerDrag.cancelPointerDrag()
    platformMarkPointerDrag.cancelPointerDrag()
    technicalMarkPointerDrag.cancelPointerDrag()
  }, [
    background,
    backgroundPointerDrag,
    additionalArtworkPointerDrag,
    discTextPointerDrag,
    logoAssetPointerDrag,
    mediaMarkPointerDrag,
    platformMarkPointerDrag,
    ratingBadgePointerDrag,
    technicalMarkPointerDrag,
    titleArtworkPointerDrag,
  ])

  return {
    cancelPreviewPointerDrag,
    previewPointerHandlers: {
      background: {
        handleBackgroundPointerDown,
        handleBackgroundPointerMove: backgroundPointerDrag.handlePointerMove,
        handleBackgroundPointerUp(event: PointerEvent<HTMLDivElement>) {
          const key = backgroundPointerKey(event.pointerId)
          if (event.type === 'pointerup') background.finish(key)
          else background.cancel(key)
          backgroundPointerDrag.endPointerDrag(event)
        },
      },
      discText: {
        handleDiscTextPointerDown,
        handleDiscTextMoveHandlePointerDown,
        handleDiscTextPointerMove: discTextPointerDrag.handlePointerMove,
        handleDiscTextPointerUp: discTextPointerDrag.endPointerDrag,
      },
      logoAssets: {
        handleLogoAssetPointerDown,
        handleLogoAssetPointerMove: logoAssetPointerDrag.handlePointerMove,
        handleLogoAssetPointerUp: logoAssetPointerDrag.endPointerDrag,
      },
      titleArtwork: {
        handleTitleArtworkPointerDown,
        handleTitleArtworkPointerMove: titleArtworkPointerDrag.handlePointerMove,
        handleTitleArtworkPointerUp: titleArtworkPointerDrag.endPointerDrag,
      },
      additionalArtwork: {
        handleAdditionalArtworkPointerDown,
        handleAdditionalArtworkPointerMove: additionalArtworkPointerDrag.handlePointerMove,
        handleAdditionalArtworkPointerUp: additionalArtworkPointerDrag.endPointerDrag,
      },
      ratingBadge: {
        handleRatingBadgePointerDown,
        handleRatingBadgePointerMove: ratingBadgePointerDrag.handlePointerMove,
        handleRatingBadgePointerUp: ratingBadgePointerDrag.endPointerDrag,
      },
      mediaMark: {
        handleMediaMarkPointerDown,
        handleMediaMarkPointerMove: mediaMarkPointerDrag.handlePointerMove,
        handleMediaMarkPointerUp: mediaMarkPointerDrag.endPointerDrag,
      },
      platformMarks: {
        handlePlatformMarkPointerDown,
        handlePlatformMarkPointerMove: platformMarkPointerDrag.handlePointerMove,
        handlePlatformMarkPointerUp: platformMarkPointerDrag.endPointerDrag,
      },
      technicalMarks: {
        handleTechnicalMarkPointerDown,
        handleTechnicalMarkPointerMove: technicalMarkPointerDrag.handlePointerMove,
        handleTechnicalMarkPointerUp: technicalMarkPointerDrag.endPointerDrag,
      },
    },
  }
}
