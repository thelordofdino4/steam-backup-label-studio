import {
  createDiscTextPreviewEditableElementId, createPreviewEditableElementId,
  findPreviewEditableElementsById, getPreviewElementOverlayUnionRect,
} from './previewElementOverlay.ts'
import { shouldRenderAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import type { DiscLayoutOwners, DiscUserPresetLayout } from '../presets/discUserPresetLayout.ts'
import { namedGuideSlots, type NamedGuideSlot } from '../presets/discNamedGuideSlots.ts'

// Match the visible source order used by captureDiscUserPresetLayout. The
// preview keys are transient. Only the role + ordinal travels with the preset.
function previewId({ kind, role, ordinal, layout }: NamedGuideSlot, owners: DiscLayoutOwners) {
  const disc = (...parts: string[]) => createPreviewEditableElementId('disc', ...parts)
  switch (kind) {
    case 'background': return disc('background')
    case 'text': return createDiscTextPreviewEditableElementId(role)
    case 'titleArtwork': return disc('title-artwork')
    case 'developerLogo': return disc('logo', 'developer')
    case 'publisherLogo': return disc('logo', 'publisher')
    case 'additionalDeveloperLogos':
    case 'additionalPublisherLogos': {
      const item = owners.projectLogoAssets[kind].filter(a => a.layout.enabled && a.imageDataUrl)[ordinal]
      return item && disc('logo', kind === 'additionalDeveloperLogos' ? 'developer' : 'publisher', item.id)
    }
    case 'additionalArtwork': {
      const group = owners.projectAdditionalArtwork
      const item = group.elements.filter(a => shouldRenderAdditionalArtworkElement(group, a))[ordinal]
      return item && disc('additional-artwork', item.id)
    }
    case 'rating': return disc('rating-badge', 'primary')
    case 'usk': return disc('rating-badge', 'usk')
    case 'media': return disc('media-mark')
    case 'platform': return disc('platform-mark', role)
    case 'technical': return disc('technical-mark', role)
    case 'technicalExtra': {
      const key = layout.technicalMarks[0].role
      const item = owners.projectTechnicalMarks.additionalAssets?.[key]?.filter(a => a.layout.enabled)[ordinal]
      return item?.id && disc('technical-mark', item.id)
    }
  }
}

export function measureDiscGuideBounds(preview: HTMLElement, layout: DiscUserPresetLayout, owners: DiscLayoutOwners) {
  const surface = preview.getBoundingClientRect()
  if (!surface.width || !surface.height) return []
  return namedGuideSlots(layout).flatMap(slot => {
    const key = previewId(slot, owners)
    const elements = key ? findPreviewEditableElementsById(preview, key)
      : slot.kind === 'steamBanner' ? Array.from(preview.querySelectorAll('.steam-brand-banner-main, .steam-brand-banner-accent'))
      : []
    // Same union as the selection outline, expressed in disc coordinates.
    const box = getPreviewElementOverlayUnionRect(surface, elements.map(el => el.getBoundingClientRect()),
      { width: 100, height: 100 })
    return box ? [{ id: slot.id, x: box.left + box.width / 2, y: box.top + box.height / 2,
      width: box.width, height: box.height }] : []
  })
}
