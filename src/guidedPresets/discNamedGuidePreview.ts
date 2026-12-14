import type { DiscGuidedPlaceholderViewModel, NamedPlaceholderAction } from './discGuidedPlaceholderViewModel.ts'
import { getDiscGuidedPlaceholderSetup } from './discGuidedPlaceholderSetup.ts'
import type { DiscGuidedSetupKind } from './discGuidedLayouts.ts'
import { pendingNamedSlots, type DiscNamedGuidance } from './discNamedGuidance.ts'
import type { NamedGuideId, NamedGuideSlot } from '../presets/discNamedGuideSlots.ts'
import type { DiscGuidedSlotState } from './discGuidedSlots.ts'

type Handlers = { choose(id: NamedGuideId): void; omit(id: NamedGuideId): void }
const builtInRoutes: Partial<Record<NamedGuideSlot['kind'], DiscGuidedSetupKind>> = {
  titleArtwork: 'game-title-choice', background: 'background', rating: 'rating-badge',
  media: 'media-format-mark', platform: 'operating-system-marks', developerLogo: 'developer-logo', publisherLogo: 'publisher-logo',
}

// A few captured controls live outside the built-in guide registry. Reveal the
// same native disclosures the user would open, then focus the real control.
function revealControl(...ids: string[]) {
  const control = ids.map(id => document.getElementById(id)).find(element => element instanceof HTMLElement)
  if (!control) return
  for (let section = control.closest('details'); section; section = section.parentElement?.closest('details') ?? null) {
    section.open = true
  }
  control.focus()
  control.scrollIntoView({ block: 'nearest' })
}

function fillAction(slot: NamedGuideSlot, state: DiscGuidedSlotState, handlers: Handlers): NamedPlaceholderAction {
  return {
    label: 'Set up ' + slot.label,
    omit: () => handlers.omit(slot.id),
    activate(focus) {
      handlers.choose(slot.id)
      const route = builtInRoutes[slot.kind]
      if (route) {
        focus(getDiscGuidedPlaceholderSetup(route).actions[0].request)
        return
      }
      if (slot.kind === 'additionalArtwork') {
        const empty = state.additionalArtwork.elements.find(item => !item.imageDataUrl)
        focus({ surfaceId: 'disc-label', behavior: 'focus', scrollAlignment: 'role-start',
          destination: empty ? { roleId: 'additional-artwork', focusTarget: 'disc:additional-artwork:upload', elementId: empty.id }
            : { roleId: 'additional-artwork', focusTarget: 'disc:additional-artwork:add' } })
      } else if (slot.kind === 'text') {
        revealControl('disc-text-enable-' + slot.role)
      } else if (slot.kind === 'steamBanner') {
        revealControl('steam-banner-enable')
      } else if (slot.kind === 'usk') {
        if (document.getElementById('branding-usk-rating-value')) revealControl('branding-usk-rating-value')
        else focus(getDiscGuidedPlaceholderSetup('rating-badge').actions[0].request)
      } else if (slot.kind === 'technical' || slot.kind === 'technicalExtra') {
        const controls = ['disc-technical-enable-' + slot.role, 'disc-technical-enable']
        if (slot.kind === 'technicalExtra') controls.unshift('disc-technical-add-' + slot.role)
        revealControl(...controls)
      } else {
        const key = slot.kind === 'additionalDeveloperLogos' ? 'developer' : 'publisher'
        revealControl('disc-' + key + '-logo-add', 'disc-' + key + '-logo-enable')
      }
    },
  }
}

export function createNamedGuidePlaceholders(named: DiscNamedGuidance, state: DiscGuidedSlotState, handlers: Handlers): DiscGuidedPlaceholderViewModel[] {
  return pendingNamedSlots(named).map(slot => {
    const { x, y, scale } = slot.center
    const width = Math.min(80, Math.max(16, slot.width ?? 23 * scale))
    const height = Math.min(28, Math.max(10, 15 * scale))
    const centerXPercent = Math.max(width / 2, Math.min(100 - width / 2, x))
    const centerYPercent = Math.max(height / 2, Math.min(100 - height / 2, y))
    const geometry = { kind: 'rect' as const, centerXPercent, centerYPercent, widthPercent: width, heightPercent: height }
    return { slotId: slot.id, label: slot.label, visualGeometry: geometry, actionGeometry: geometry,
      visualLayer: slot.kind === 'background' ? 'background' : 'foreground', lifecycle: 'unfilled',
      setupKind: 'named-owner', namedAction: fillAction(slot, state, handlers),
      ownerContentLayering: 'guidance-behind-real-content', resolutionStatus: 'resolved' }
  })
}
