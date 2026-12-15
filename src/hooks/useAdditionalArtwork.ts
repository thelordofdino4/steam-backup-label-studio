import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { useMemo, type ChangeEvent } from 'react'
import {
  clampAdditionalArtworkElementLayoutToSafeZone,
  clampProjectAdditionalArtworkToSafeZone,
} from '../layout/discElementSafeZone'
import { readLocalImageAsDataUrl, type LocalSteamScreenshotAsset } from '../local/localArtwork'
import {
  addAdditionalArtworkElement,
  clearAdditionalArtworkElementImage,
  normalizeProjectAdditionalArtwork,
  getAdditionalArtworkElementImageSize,
  getAdditionalArtworkElementLayout,
  removeAdditionalArtworkElement,
  resetAdditionalArtworkElementFrame,
  resetProjectAdditionalArtworkElementLayout,
  setAdditionalArtworkElementLayout,
  setAdditionalArtworkEnabled,
  updateAdditionalArtworkElementLabel,
  updateAdditionalArtworkElementFrameField,
  updateAdditionalArtworkElementLayoutField,
  type AdditionalArtworkImportSource,
  type AdditionalArtworkFrameField,
  type AdditionalArtworkLayoutField,
} from '../project/projectAdditionalArtwork'
import { applyImportedAdditionalArtwork } from '../project/projectVisualAssetImport'
import type { BackgroundImageSize, ProjectAdditionalArtwork } from '../project/projectTypes'
import { downloadSteamArtworkAsDataUrl, type SteamArtworkAsset } from '../steam/steamApi'
import {
  downloadRemoteLogoCandidateAsDataUrl,
  type RemoteLogoCandidate,
} from '../steam/steamLogoCandidates'
import type { DiscTemplate } from '../types/template'
import {
  createImportedImageAssetFromDataUrl,
  type ImportedImageAsset,
} from '../utils/importedImageAsset'

import type { AdditionalArtworkSourceTarget, NamedGuideId } from '../presets/discNamedGuideSlots.ts'
import { restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import { pendingNamedSlots } from '../guidedPresets/discNamedGuidance.ts'

type GuideUpload = { slotId: NamedGuideId; group: ProjectAdditionalArtwork }
type UseAdditionalArtworkOptions = {
  selectedDiscTemplate: DiscTemplate
  announceStatus: (message: string) => void
  finishOtherGesture?: () => boolean
}

export function useAdditionalArtwork({
  selectedDiscTemplate,
  announceStatus,
  finishOtherGesture,
}: UseAdditionalArtworkOptions) {
  const asyncWork = useProjectAsyncWork()
  const { controller: draft, value: draftValue } = useDiscContinuousDraft<ProjectAdditionalArtwork>('artwork')
  const field = useDiscDocumentField('additionalArtwork')
  const renderedRevision = field.readSession()?.revision
  const projectAdditionalArtwork = useMemo(
    () => normalizeProjectAdditionalArtwork(field.value, selectedDiscTemplate),
    [field.value, selectedDiscTemplate],
  )

  function editCollection(update: (current: ProjectAdditionalArtwork) => ProjectAdditionalArtwork, guideId?: NamedGuideId) {
    if (finishOtherGesture && !finishOtherGesture()) return false
    return field.edit((root, session) => {
      if (session.revision !== renderedRevision || session.project.additionalArtwork !== field.value) return false
      if (guideId) {
        const named = restoreSavedDiscGuidedWorkflow(session.project.editor).named
        if (!named || !pendingNamedSlots(named).some(slot => slot.kind === 'additionalArtwork' && slot.id === guideId)) return false
        root.preferNamedGuide(session, guideId)
      }
      const expectedGeneration = root.getStateSnapshot().generation
      const result = root.commitDiscEditorDocumentEdit({
        kind: 'additional-artwork', sessionId: session.id, expectedGeneration, group: update(projectAdditionalArtwork),
      })
      return result === 'committed' || result === 'no-op'
    }) ?? false
  }

  function beginGeometry(key: string) {
    return draft.begin(key, projectAdditionalArtwork, value => editCollection(() => value))
  }

  function artworkRangeGesture(id: string, ...target: ['layout', AdditionalArtworkLayoutField] | ['frame', AdditionalArtworkFrameField]) {
    const [kind, field] = target
    return {
      begin: beginGeometry,
      update: (key: string, value: number) => draft.update(key, group => kind === 'layout'
        ? updateLayout(group, id, field, value)
        : updateAdditionalArtworkElementFrameField(group, id, field, value)),
      finish: draft.finish, cancel: draft.cancel,
    }
  }

  function handleAdditionalArtworkEnabledChange(enabled: boolean) {
    editCollection((currentAdditionalArtwork) =>
      setAdditionalArtworkEnabled(currentAdditionalArtwork, enabled),
    )
  }

  function handleAddAdditionalArtworkElement() {
    const accepted = editCollection((currentAdditionalArtwork) =>
      clampProjectAdditionalArtworkToSafeZone(
        addAdditionalArtworkElement(currentAdditionalArtwork, selectedDiscTemplate),
        selectedDiscTemplate,
      ),
    )
    if (accepted) announceStatus('Added an additional artwork element.')
  }

  const imageImport = useDiscImageImport(
    field.value, asyncWork, 'image.disc-additional-artwork-import', announceStatus,
  )

  function prepareTarget(target: AdditionalArtworkSourceTarget) {
    if (typeof target === 'string') return { elementId: target, laneId: target }
    // Allocate only in the staged group. The checked image commit adopts it.
    const group = addAdditionalArtworkElement(projectAdditionalArtwork, selectedDiscTemplate)
    const elementId = group.elements[group.elements.length - 1].id
    return {
      elementId,
      laneId: target.slotId,
      guide: { slotId: target.slotId, group: updateAdditionalArtworkElementLabel(group, elementId, target.label) },
    }
  }

  function imageTarget(elementId: string, laneId: string) {
    return {
      lane: `image:additional:${laneId}` as const,
      selectSize: (state: typeof field.value) => state?.elements?.find(element => element.id === elementId)?.imageSize,
      acceptedSize: (size: BackgroundImageSize | null | undefined) => size,
    }
  }

  function adoptImage(elementId: string, importedImage: ImportedImageAsset, source: AdditionalArtworkImportSource, guide?: GuideUpload) {
    const accepted = editCollection(current =>
      applyImportedAdditionalArtwork(guide?.group ?? current, elementId, importedImage, selectedDiscTemplate, source), guide?.slotId)
    return accepted ? field.readField()?.elements?.find(element => element.id === elementId)?.imageSize ?? null : null
  }

  async function handleAdditionalArtworkUpload(target: AdditionalArtworkSourceTarget, event: ChangeEvent<HTMLInputElement>) {
    if (!event.target.files?.length) return
    const { elementId, laneId, guide } = prepareTarget(target)
    await imageImport.upload({
      ...imageTarget(elementId, laneId),
      event,
      invalidFileMessage: 'Choose an image file for additional artwork.',
      successMessage: file => `Using ${file.name} as additional artwork.`,
      apply: (image, file) => adoptImage(elementId, image, {
        source: 'custom',
        sourceId: null,
        sourceLabel: file.name,
      }, guide),
    })
  }

  async function importArtworkSource(
    target: AdditionalArtworkSourceTarget,
    initialStage: 'download' | 'read',
    load: () => Promise<string>,
    source: AdditionalArtworkImportSource,
  ) {
    const { elementId, laneId, guide } = prepareTarget(target)
    await imageImport.applySource({
      ...imageTarget(elementId, laneId),
      initialStage,
      read: async stage => createImportedImageAssetFromDataUrl(await load(), undefined, undefined, stage),
      apply: image => adoptImage(elementId, image, source, guide),
      successMessage: `Using ${source.sourceLabel} as additional artwork.`,
    })
  }

  function handleUseSteamArtworkAsAdditionalArtwork(target: AdditionalArtworkSourceTarget, asset: SteamArtworkAsset) {
    return importArtworkSource(target, 'download', () => downloadSteamArtworkAsDataUrl(asset.url), {
      source: 'steam-artwork',
      sourceId: asset.id,
      sourceLabel: asset.label,
    })
  }

  function handleUseLocalSteamScreenshotAsAdditionalArtwork(target: AdditionalArtworkSourceTarget, asset: LocalSteamScreenshotAsset) {
    return importArtworkSource(target, 'read', () => readLocalImageAsDataUrl(asset.path), {
      source: 'local-steam-screenshot',
      sourceId: asset.id,
      sourceLabel: asset.label,
    })
  }

  function handleUseWebArtworkCandidateAsAdditionalArtwork(target: AdditionalArtworkSourceTarget, candidate: RemoteLogoCandidate) {
    return importArtworkSource(target, 'download', () => downloadRemoteLogoCandidateAsDataUrl(candidate), {
      source: 'web-artwork',
      sourceId: candidate.id,
      sourceLabel: candidate.label,
    })
  }

  function updateLayout(group: ProjectAdditionalArtwork, elementId: string, field: AdditionalArtworkLayoutField, value: boolean | number) {
    const next = updateAdditionalArtworkElementLayoutField(group, elementId, field, value)
    const layout = clampAdditionalArtworkElementLayoutToSafeZone(
      getAdditionalArtworkElementLayout(next, elementId), selectedDiscTemplate, getAdditionalArtworkElementImageSize(next, elementId),
    )
    return setAdditionalArtworkElementLayout(next, elementId, layout)
  }

  function handleAdditionalArtworkLayoutChange(elementId: string, field: AdditionalArtworkLayoutField, value: boolean | number) {
    editCollection(group => updateLayout(group, elementId, field, value))
  }

  function handleAdditionalArtworkLabelChange(elementId: string, label: string) {
    editCollection((currentAdditionalArtwork) =>
      updateAdditionalArtworkElementLabel(currentAdditionalArtwork, elementId, label),
    )
  }

  function handleResetAdditionalArtworkElementLayout(elementId: string) {
    asyncWork.invalidateAll()
    const accepted = editCollection((currentAdditionalArtwork) =>
      clampProjectAdditionalArtworkToSafeZone(
        resetProjectAdditionalArtworkElementLayout(
          currentAdditionalArtwork,
          elementId,
          selectedDiscTemplate,
        ),
        selectedDiscTemplate,
      ),
    )

    if (accepted) announceStatus('Reset additional artwork layout.')
  }

  function handleAdditionalArtworkFrameChange(
    elementId: string,
    field: AdditionalArtworkFrameField,
    value: boolean | number | string,
  ) {
    editCollection((currentAdditionalArtwork) =>
      updateAdditionalArtworkElementFrameField(
        currentAdditionalArtwork,
        elementId,
        field,
        value,
      ),
    )
  }

  function handleResetAdditionalArtworkElementFrame(elementId: string) {
    asyncWork.invalidateAll()
    const accepted = editCollection((currentAdditionalArtwork) =>
      resetAdditionalArtworkElementFrame(currentAdditionalArtwork, elementId),
    )

    if (accepted) announceStatus('Reset additional artwork frame.')
  }

  function handleClearAdditionalArtworkElementImage(elementId: string) {
    asyncWork.invalidateAll()
    const accepted = editCollection((currentAdditionalArtwork) =>
      clearAdditionalArtworkElementImage(currentAdditionalArtwork, elementId),
    )

    if (accepted) announceStatus('Cleared additional artwork image.')
  }

  function handleRemoveAdditionalArtworkElement(elementId: string) {
    asyncWork.invalidateAll()
    const accepted = editCollection((currentAdditionalArtwork) =>
      removeAdditionalArtworkElement(currentAdditionalArtwork, elementId),
    )

    if (accepted) announceStatus('Deleted additional artwork element.')
  }

  return {
    visibleAdditionalArtwork: draftValue ?? projectAdditionalArtwork,
    artworkRangeGesture,
    artworkDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
    projectAdditionalArtwork,
    invalidateAdditionalArtworkImport: asyncWork.invalidateAll,
    handleAdditionalArtworkEnabledChange,
    handleAddAdditionalArtworkElement,
    handleAdditionalArtworkUpload,
    handleUseSteamArtworkAsAdditionalArtwork,
    handleUseWebArtworkCandidateAsAdditionalArtwork,
    handleUseLocalSteamScreenshotAsAdditionalArtwork,
    handleAdditionalArtworkLayoutChange,
    handleAdditionalArtworkLabelChange,
    handleResetAdditionalArtworkElementLayout,
    handleAdditionalArtworkFrameChange,
    handleResetAdditionalArtworkElementFrame,
    handleClearAdditionalArtworkElementImage,
    handleRemoveAdditionalArtworkElement,
  }
}
