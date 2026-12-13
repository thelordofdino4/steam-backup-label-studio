import {
  createEmbeddedProjectImageAssetProvenance,
  normalizeProjectImageAssetProvenance,
} from '../project/projectAssetStatus.ts'
import {
  clearEditorImageAssetSourceContent,
  setEditorImageAssetSourceContent,
} from '../editor/imageAssetTransitions.ts'
import { setOptionalVisualFeatureEnabled } from '../editor/optionalVisualFeature.ts'
import {
  CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MIN,
  CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MAX,
} from './artworkViewportState.ts'
import { getJewelCaseImageRegionHeightFitScale } from '../layout/jewelCaseLayout.ts'
import {
  DEFAULT_ADDITIONAL_ARTWORK_FRAME,
  type AdditionalArtworkFrameField,
} from '../project/additionalArtworkFrame.ts'
import type {
  ProjectCaseInsertImageFit,
  ProjectCaseInsertImageSlot,
  ProjectCaseInsertLayout,
} from '../project/projectTypes.ts'
import type {
  CaseInsertImageSlotImageInput,
  CaseInsertLayoutField,
  CaseInsertLayoutPoint,
} from './types.ts'

export function setCaseInsertImageSlotEnabled(
  slot: ProjectCaseInsertImageSlot,
  enabled: boolean,
): ProjectCaseInsertImageSlot {
  return setOptionalVisualFeatureEnabled(slot, enabled)
}

export function setCaseInsertImageSlotImage(
  slot: ProjectCaseInsertImageSlot,
  image: CaseInsertImageSlotImageInput,
): ProjectCaseInsertImageSlot {
  return {
    ...setEditorImageAssetSourceContent(slot, {
      imageDataUrl: image.imageDataUrl,
      imageSize: image.imageSize,
      imageSource: normalizeProjectImageAssetProvenance(
        image.imageSource,
        createEmbeddedProjectImageAssetProvenance(slot.label),
      ),
    }),
    enabled: true,
  }
}

export function clearCaseInsertImageSlotImage(
  slot: ProjectCaseInsertImageSlot,
): ProjectCaseInsertImageSlot {
  return {
    ...clearEditorImageAssetSourceContent(slot),
    enabled: false,
  }
}

export function updateCaseInsertImageSlotFit(
  slot: ProjectCaseInsertImageSlot,
  fit: ProjectCaseInsertImageFit,
): ProjectCaseInsertImageSlot {
  return {
    ...slot,
    fit,
  }
}

export type CaseArtworkCropField = 'zoom' | 'xPercent' | 'yPercent'

export function updateCaseArtworkCrop(
  slot: ProjectCaseInsertImageSlot,
  field: CaseArtworkCropField,
  value: number,
): ProjectCaseInsertImageSlot {
  const viewport = slot.reservedArtworkViewport
  if (!viewport || slot.fit !== 'crop' || !Number.isFinite(value)) return slot
  if (field === 'zoom') {
    if (value < CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MIN ||
        value > CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MAX || value === viewport.zoom) return slot
    return { ...slot, reservedArtworkViewport: { ...viewport, zoom: value } }
  }
  if (value < 0 || value > 100 || value === viewport.focalPosition[field]) return slot
  return {
    ...slot,
    reservedArtworkViewport: { ...viewport, focalPosition: { ...viewport.focalPosition, [field]: value } },
  }
}

export function updateCaseInsertImageSlotLayout(
  slot: ProjectCaseInsertImageSlot,
  layout: ProjectCaseInsertLayout,
): ProjectCaseInsertImageSlot {
  return {
    ...slot,
    layout,
  }
}

export function updateCaseInsertImageSlotLayoutField(
  slot: ProjectCaseInsertImageSlot,
  field: CaseInsertLayoutField,
  value: number,
): ProjectCaseInsertImageSlot {
  return updateCaseInsertImageSlotLayout(slot, {
    ...slot.layout,
    [field]: value,
  })
}

export function updateCaseInsertImageSlotLayoutPosition(
  slot: ProjectCaseInsertImageSlot,
  point: CaseInsertLayoutPoint,
): ProjectCaseInsertImageSlot {
  return updateCaseInsertImageSlotLayout(slot, {
    ...slot.layout,
    x: point.x,
    y: point.y,
  })
}

export function updateCaseInsertImageSlotFrameField(
  slot: ProjectCaseInsertImageSlot,
  field: AdditionalArtworkFrameField,
  value: boolean | number | string,
): ProjectCaseInsertImageSlot {
  return {
    ...slot,
    frame: {
      ...slot.frame,
      [field]: value,
    },
  }
}

export function resetCaseInsertImageSlotFrame(
  slot: ProjectCaseInsertImageSlot,
): ProjectCaseInsertImageSlot {
  return {
    ...slot,
    frame: DEFAULT_ADDITIONAL_ARTWORK_FRAME,
  }
}

export function fitCaseInsertImageSlotToRegionHeight(
  slot: ProjectCaseInsertImageSlot,
  region: { width: number; height: number },
): ProjectCaseInsertImageSlot {
  const scale = getJewelCaseImageRegionHeightFitScale({
    imageSize: slot.imageSize,
    region,
    fit: 'cover',
  })

  if (scale === null) {
    return slot
  }

  return {
    ...slot,
    fit: 'cover',
    layout: {
      ...slot.layout,
      scale,
      x: 0,
      y: 0,
    },
  }
}
