import type { CaseInsertPreviewTextTarget } from '../caseInsert/previewTextSelection.ts'
import { caseTextBlockContent, caseTextListContent, spineTextRecord, spineTitlePlacement, type CaseTextBlockContent, type SpineTitlePlacement } from '../caseInsert/templateTextContent.ts'
import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import type { ApplicationCaseInsertContinuousEditFinishResult } from '../app/applicationCaseInsertContinuousEditPort.ts'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces.ts'
import type { ApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { updateCaseInsertSteamBannerLockupLayoutField, type CaseInsertSteamBannerLayoutField } from '../caseInsert/steamBanner.ts'
import type { CaseBannerEdit, CaseMarkChanges } from '../lifecycle/canonicalProject.ts'
import type { CaseArchiveCode, ProjectCaseInsertImageSlot, ProjectCaseInsertSteamBanner } from '../project/projectTypes.ts'

import { getJewelCaseSpineEditSides, getJewelCaseSpineSideScopedId } from '../caseInsert/jewelCaseTransitions.ts'
import type { JewelCaseSpineSide } from '../caseInsert/types.ts'
import type { NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'
import type { CaseTemplateArtwork } from '../caseInsert/templateArtworkGroup.ts'

type Slot = ProjectCaseInsertImageSlot
type Pane = CaseInsertTemplatePaneId
type Primary = import('../caseInsert/templateSurfaceTransitions.ts').CaseInsertPrimaryImageSlotKey
export type CaseArtworkTarget = { primary: Primary } | { slotId: string; collection?: 'artworkSlots' | 'logoSlots' | 'markSlots' }
type SpineSlots = Partial<Record<JewelCaseSpineSide, Slot>>
export type CaseBannerLocation = { pane: Pane } | { side: JewelCaseSpineSide }
type PositionedText = Exclude<CaseInsertPreviewTextTarget, { scope: 'spineTitle' }>
type TextOffsets = Partial<Pick<SpineTitlePlacement['layout'], 'x' | 'y' | 'width'>>
type TextDraft = { target: PositionedText; offsets: TextOffsets }

function textRecord(state: NormalizedCaseInsertProject['caseInsert'], target: PositionedText) {
  if (target.scope === 'spineTextBlock') return spineTextRecord(state.spine[target.side], target.side, target)
  const surface = state.templates[target.paneId]
  return target.scope === 'templateTextList' ? surface.textLists.find(list => list.id === target.textListId)
    : surface.textBlocks.find(block => block.id === target.textBlockId)
}

function commitTextOffsets(root: ApplicationLifecycleCompositionRoot, sessionId: string, expectedRevision: number,
  state: NormalizedCaseInsertProject['caseInsert'], { target, offsets }: TextDraft) {
  const basis = { sessionId, expectedRevision }
  if (target.scope === 'spineTextBlock') {
    const sides: Partial<Record<JewelCaseSpineSide, CaseTextBlockContent>> = {}
    for (const side of getJewelCaseSpineEditSides(state.spine, target.side)) {
      const block = spineTextRecord(state.spine[side], side, target)
      if (block) sides[side] = caseTextBlockContent({ ...block, layout: { ...block.layout, ...offsets } })
    }
    return root.commitCaseSpineText({ ...basis, change: { kind: 'content', target, sides } })
  }
  const record = textRecord(state, target)
  if (!record) return 'invalid'
  const layout = { ...record.layout, ...offsets }
  const edit = { ...basis, pane: target.paneId, id: record.id }
  return 'items' in record
    ? root.commitCaseTextListContent({ ...edit, content: caseTextListContent({ ...record, layout }) })
    : root.commitCaseTextBlockContent({ ...edit, content: caseTextBlockContent({ ...record, layout }) })
}

type BannerDraft = { target: CaseBannerLocation; field: CaseInsertSteamBannerLayoutField; value: number }

export function caseBannerPlacement(state: NormalizedCaseInsertProject['caseInsert'], { target, field, value }: BannerDraft): CaseBannerEdit {
  if ('pane' in target) return { pane: target.pane, banner: updateCaseInsertSteamBannerLockupLayoutField(state.templates[target.pane].steamBanner, field, value) }
  const banners: Partial<Record<JewelCaseSpineSide, ProjectCaseInsertSteamBanner>> = {}
  for (const side of getJewelCaseSpineEditSides(state.spine, target.side)) {
    banners[side] = updateCaseInsertSteamBannerLockupLayoutField(state.spine[side].steamBanner, field, value)
  }
  return { side: target.side, banners }
}

type Draft = { key: string; sessionId: string; revision: number } & (
  { archiveCode: CaseArchiveCode; axis: 'x' | 'y' } |
  { text: TextDraft } | { titlePlacements: Partial<Record<JewelCaseSpineSide, SpineTitlePlacement>>; side: JewelCaseSpineSide } | { banner: BannerDraft } | { pane: Pane; primary?: Primary; collection: 'artworkSlots' | 'logoSlots' | 'markSlots'; slot: Slot } | { side: JewelCaseSpineSide; primary?: Primary; collection: 'artworkSlots' | 'logoSlots' | 'markSlots'; slots: SpineSlots }
)

function spineDraftGroups(spine: NormalizedCaseInsertProject['caseInsert']['spine'], side: JewelCaseSpineSide, slots: SpineSlots) {
  const groups: Partial<Record<JewelCaseSpineSide, CaseTemplateArtwork>> = {}
  for (const target of getJewelCaseSpineEditSides(spine, side)) {
    const state = spine[target], next = slots[target]
    groups[target] = { additionalArtworkEnabled: state.additionalArtworkEnabled,
      artworkSlots: state.artworkSlots.map(slot => slot.id === next?.id ? next : slot) }
  }
  return groups
}

function createCaseArtworkDraft(root: ApplicationLifecycleCompositionRoot, retireAsyncWork: () => void) {
  let draft: Draft | null = null
  const listeners = new Set<() => void>()
  let changed = false
  function notify() {
    if (draft && !changed) {
      changed = true
      retireAsyncWork()
    }
    for (const listener of listeners) listener()
  }
  function current() {
    const state = root.getLifecycleState()
    return state.visibleWorkspace === 'caseInsert' && state.activeSession?.kind === 'caseInsert' ? state.activeSession : null
  }
  function live() {
    const session = current()
    return session && session.id === draft?.sessionId && session.revision === draft.revision ? draft : null
  }
  function cancel(key?: string) {
    if (!draft || (key !== undefined && key !== draft.key)) return
    draft = null
    changed = false
    notify()
  }
  function finish(key?: string): ApplicationCaseInsertContinuousEditFinishResult {
    if (!draft || (key !== undefined && key !== draft.key)) return { status: 'success', value: undefined }
    const edit = live(), session = current()
    if (!edit || !session) {
      cancel()
      return { status: 'success', value: undefined }
    }
    const basis = { sessionId: session.id, expectedRevision: edit.revision }
    let result
    if ('archiveCode' in edit) {
      result = root.commitCaseArchiveCode({ ...basis, code: edit.archiveCode })
    } else if ('text' in edit) {
      result = commitTextOffsets(root, session.id, edit.revision, session.project.caseInsert, edit.text)
    } else if ('titlePlacements' in edit) {
      result = root.commitCaseSpineText({ ...basis, change: { kind: 'title-placement', side: edit.side, sides: edit.titlePlacements } })
    } else if ('banner' in edit) {
      result = root.commitCaseBanner({ ...basis, change: caseBannerPlacement(session.project.caseInsert, edit.banner) })
    } else if (edit.collection === 'markSlots') {
      const changes: CaseMarkChanges = {}
      if ('side' in edit) {
        const spine = session.project.caseInsert.spine
        for (const side of getJewelCaseSpineEditSides(spine, edit.side)) {
          const next = edit.slots[side]
          if (next) changes[side] = spine[side].markSlots.map(slot => slot.id === next.id ? next : slot)
        }
      } else {
        const slots = session.project.caseInsert.templates[edit.pane].markSlots
        changes[edit.pane] = slots.map(slot => slot.id === edit.slot.id ? edit.slot : slot)
      }
      result = root.commitCaseMarks({ ...basis, changes })
    } else if ('side' in edit) {
      const spine = session.project.caseInsert.spine
      const change = edit.primary ? { key: edit.primary, slots: edit.slots }
        : edit.collection === 'logoSlots' ? { logos: Object.fromEntries(getJewelCaseSpineEditSides(spine, edit.side).map(side => {
          const next = edit.slots[side]
          return [side, spine[side].logoSlots.map(slot => slot.id === next?.id ? next : slot)]
        })) } : { groups: spineDraftGroups(spine, edit.side, edit.slots) }
      result = root.commitCaseSpineArtwork({ ...basis, side: edit.side, ...change })
    } else {
      const surface = session.project.caseInsert.templates[edit.pane]
      result = edit.primary
        ? root.commitCasePrimaryArtwork({ ...basis, pane: edit.pane, key: edit.primary, slot: edit.slot })
        : edit.collection === 'logoSlots'
          ? root.commitCaseTemplateLogos({ ...basis, pane: edit.pane, slots: surface.logoSlots.map(slot => slot.id === edit.slot.id ? edit.slot : slot) })
          : root.commitCaseArtworkGroup({ ...basis, pane: edit.pane, group: { additionalArtworkEnabled: surface.additionalArtworkEnabled,
          artworkSlots: surface.artworkSlots.map(slot => slot.id === edit.slot.id ? edit.slot : slot) } })
    }
    if (result === 'committed' || result === 'no-op') {
      cancel()
      return { status: 'success', value: undefined }
    }
    const message = 'The current artwork edit could not be completed safely.'
    return { status: 'failure', error: { code: 'case.artwork-draft-not-committed', userMessage: message, recoverable: true },
      feedback: { kind: 'error', message } }
  }
  return {
    beginText(key: string, target: PositionedText) {
      const session = current()
      if (!session || live() || !textRecord(session.project.caseInsert, target)?.enabled) return false
      draft = { key, sessionId: session.id, revision: session.revision, text: { target, offsets: {} } }
      return true
    },
    updateText(key: string, offsets: TextOffsets) {
      const active = live()
      if (!active || active.key !== key || !('text' in active)) return
      draft = { ...active, text: { ...active.text, offsets: { ...active.text.offsets, ...offsets } } }
      notify()
    },
    beginSpineTitle(key: string, side: JewelCaseSpineSide) {
      const session = current()
      if (!session || live()) return false
      const spine = session.project.caseInsert.spine
      if (!spine[side].title.enabled) return false
      const titlePlacements = Object.fromEntries(getJewelCaseSpineEditSides(spine, side)
        .map(target => [target, spineTitlePlacement(spine[target].title)]))
      draft = { key, sessionId: session.id, revision: session.revision, side, titlePlacements }
      return true
    },
    updateSpineTitleLayout(key: string, fields: Partial<Pick<SpineTitlePlacement['layout'], 'x' | 'y' | 'width'>>) {
      const active = live()
      if (!active || !('titlePlacements' in active) || active.key !== key) return
      const titlePlacements = { ...active.titlePlacements }
      for (const side of ['left', 'right'] as const) {
        const next = titlePlacements[side]
        if (next) titlePlacements[side] = { ...next, layout: { ...next.layout, ...fields } }
      }
      draft = { ...active, titlePlacements }
      notify()
    },
    beginArchive(key: string, axis: 'x' | 'y') {
      const session = current()
      const archiveCode = session?.project.caseInsert.templates.tray.archiveCode
      if (!session || live() || !archiveCode || archiveCode.mode === 'off') return false
      draft = { key, sessionId: session.id, revision: session.revision, archiveCode, axis }
      return true
    },
    updateArchive(key: string, value: number) {
      const active = live()
      if (!active || !('archiveCode' in active) || active.key !== key || active.archiveCode[active.axis] === value) return
      draft = { ...active, archiveCode: { ...active.archiveCode, [active.axis]: value } }
      notify()
    },
    beginBanner(key: string, target: CaseBannerLocation, field: CaseInsertSteamBannerLayoutField) {
      const session = current()
      if (!session || live()) return false
      const state = session.project.caseInsert
      const banner = 'pane' in target ? state.templates[target.pane].steamBanner : state.spine[target.side].steamBanner
      if (!banner.enabled) return false
      draft = { key, sessionId: session.id, revision: session.revision, banner: { target, field, value: banner.lockupLayout[field] ?? 0 } }
      return true
    },
    updateBanner(key: string, value: number) {
      const active = live()
      if (!active || !('banner' in active) || active.key !== key || active.banner.value === value) return
      draft = { ...active, banner: { ...active.banner, value } }
      notify()
    },
    begin(key: string, pane: Pane, target: CaseArtworkTarget) {
      if (live()) return false
      const session = current()
      const surface = session?.project.caseInsert.templates[pane]
      const primary = 'primary' in target ? target.primary : undefined
      const collection = ('slotId' in target && target.collection) || 'artworkSlots'
      const slot = 'slotId' in target ? surface?.[collection].find(slot => slot.id === target.slotId) : surface?.[target.primary]
      if (!session || !slot?.enabled || (!primary && collection === 'artworkSlots' && !surface?.additionalArtworkEnabled)) return false
      draft = { key, sessionId: session.id, revision: session.revision, pane, primary, collection, slot }
      return true
    },
    beginSpine(key: string, side: JewelCaseSpineSide, target: CaseArtworkTarget) {
      if (live()) return false
      const session = current()
      if (!session) return false
      const spine = session.project.caseInsert.spine, slots: SpineSlots = {}
      const collection = ('slotId' in target && target.collection) || 'artworkSlots'
      const primary = 'primary' in target ? target.primary : undefined
      for (const editedSide of getJewelCaseSpineEditSides(spine, side)) {
        const state = spine[editedSide]
        const slot = 'primary' in target ? state[target.primary] :
          state[collection].find(item => item.id === getJewelCaseSpineSideScopedId(editedSide, target.slotId))
        if (slot) slots[editedSide] = slot
      }
      if ((!primary && collection === 'artworkSlots' && !spine[side].additionalArtworkEnabled) || !slots[side]?.enabled) return false
      draft = { key, sessionId: session.id, revision: session.revision, side, slots, primary, collection }
      return true
    },
    update(key: string, update: (slot: Slot) => Slot) {
      const active = live()
      if (!active || 'archiveCode' in active || 'text' in active || 'banner' in active || 'titlePlacements' in active || active.key !== key) return
      if ('slots' in active) {
        const next = { ...active.slots }
        for (const side of ['left', 'right'] as const) {
          const slot = next[side]
          if (slot) next[side] = update(slot)
        }
        if (next.left === active.slots.left && next.right === active.slots.right) return
        draft = { ...active, slots: next }
      } else {
        const slot = update(active.slot)
        if (slot === active.slot) return
        draft = { ...active, slot }
      }
      notify()
    },
    finish, cancel, read: live, hasPendingChanges: () => changed && !!live(),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    observe() { if (draft && !live()) cancel() },
  }
}

export type CaseArtworkDraft = ReturnType<typeof createCaseArtworkDraft>

export function createCaseTextRangeGesture(controller: CaseArtworkDraft, target: CaseInsertPreviewTextTarget, field: 'x' | 'y' | 'width') {
  return {
    begin: (key: string) => target.scope === 'spineTitle'
      ? controller.beginSpineTitle(key, target.side) : controller.beginText(key, target),
    update: (key: string, value: number) => target.scope === 'spineTitle'
      ? controller.updateSpineTitleLayout(key, { [field]: value }) : controller.updateText(key, { [field]: value }),
    finish: controller.finish, cancel: controller.cancel }
}

export function createCaseBannerRangeGesture(controller: CaseArtworkDraft, target: CaseBannerLocation, field: CaseInsertSteamBannerLayoutField) {
  return { begin: (key: string) => controller.beginBanner(key, target, field), update: controller.updateBanner,
    finish: controller.finish, cancel: controller.cancel }
}

export function useCaseArtworkDraft(root: ApplicationLifecycleCompositionRoot, retireAsyncWork: () => void) {
  const controller = useMemo(() => createCaseArtworkDraft(root, retireAsyncWork), [root, retireAsyncWork])
  useLayoutEffect(() => {
    const unsubscribe = root.subscribe(controller.observe)
    return () => { unsubscribe(); controller.cancel() }
  }, [controller, root])
  const draft = useSyncExternalStore(controller.subscribe, controller.read, controller.read)
  return { controller, draft }
}
