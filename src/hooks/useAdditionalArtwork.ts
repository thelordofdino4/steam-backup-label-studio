import { useDiscAdditionalArtworkDraft } from './useDiscAdditionalArtworkDraft.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { useState, type ChangeEvent } from 'react'
import {
  clampAdditionalArtworkElementLayoutToSafeZone,
  clampProjectAdditionalArtworkToSafeZone,
} from '../layout/discElementSafeZone'
import { readLocalImageAsDataUrl, type LocalSteamScreenshotAsset } from '../local/localArtwork'
import {
  addAdditionalArtworkElement,
  clearAdditionalArtworkElementImage,
  createDefaultProjectAdditionalArtwork,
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
import type { ProjectAdditionalArtwork } from '../project/projectTypes'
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

type UseAdditionalArtworkOptions = {
  selectedDiscTemplate: DiscTemplate
  announceStatus: (message: string) => void
  commitCollection?: (before: ProjectAdditionalArtwork, after: ProjectAdditionalArtwork, accept: () => void) => boolean
}

export function useAdditionalArtwork({
  selectedDiscTemplate,
  announceStatus,
  commitCollection,
}: UseAdditionalArtworkOptions) {
  const asyncWork = useProjectAsyncWork()
  const { controller: draft, value: draftValue } = useDiscAdditionalArtworkDraft()
  const [projectAdditionalArtwork, setProjectAdditionalArtwork] =
    useState<ProjectAdditionalArtwork>(() => createDefaultProjectAdditionalArtwork())

  function editCollection(update: (current: ProjectAdditionalArtwork) => ProjectAdditionalArtwork) {
    if (!commitCollection) {
      setProjectAdditionalArtwork(update)
      return true
    }
    const after = update(projectAdditionalArtwork)
    return commitCollection(projectAdditionalArtwork, after, () => setProjectAdditionalArtwork(after))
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

  function clampProjectAdditionalArtworkToTemplate(template: DiscTemplate) {
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      clampProjectAdditionalArtworkToSafeZone(currentAdditionalArtwork, template),
    )
  }

  function resetProjectAdditionalArtwork() {
    asyncWork.invalidateAll()
    setProjectAdditionalArtwork(createDefaultProjectAdditionalArtwork())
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
    projectAdditionalArtwork, asyncWork, 'image.disc-additional-artwork-import', announceStatus,
  )

  function target(elementId: string) {
    return {
      lane: `image:additional:${elementId}` as const,
      selectSize: (state: ProjectAdditionalArtwork) =>
        state.elements.find(element => element.id === elementId)?.imageSize,
    }
  }

  function adoptImage(elementId: string, importedImage: ImportedImageAsset, source: AdditionalArtworkImportSource) {
    editCollection(current =>
      applyImportedAdditionalArtwork(current, elementId, importedImage, selectedDiscTemplate, source))
  }

  function handleAdditionalArtworkUpload(elementId: string, event: ChangeEvent<HTMLInputElement>) {
    return imageImport.upload({
      ...target(elementId),
      event,
      invalidFileMessage: 'Choose an image file for additional artwork.',
      successMessage: file => `Using ${file.name} as additional artwork.`,
      apply: (image, file) => adoptImage(elementId, image, {
        source: 'custom',
        sourceId: null,
        sourceLabel: file.name,
      }),
    })
  }

  function importArtworkSource(
    elementId: string,
    initialStage: 'download' | 'read',
    load: () => Promise<string>,
    source: AdditionalArtworkImportSource,
  ) {
    return imageImport.applySource({
      ...target(elementId),
      initialStage,
      read: async stage => createImportedImageAssetFromDataUrl(await load(), undefined, undefined, stage),
      apply: image => adoptImage(elementId, image, source),
      successMessage: `Using ${source.sourceLabel} as additional artwork.`,
    })
  }

  function handleUseSteamArtworkAsAdditionalArtwork(elementId: string, asset: SteamArtworkAsset) {
    return importArtworkSource(elementId, 'download', () => downloadSteamArtworkAsDataUrl(asset.url), {
      source: 'steam-artwork',
      sourceId: asset.id,
      sourceLabel: asset.label,
    })
  }

  function handleUseLocalSteamScreenshotAsAdditionalArtwork(elementId: string, asset: LocalSteamScreenshotAsset) {
    return importArtworkSource(elementId, 'read', () => readLocalImageAsDataUrl(asset.path), {
      source: 'local-steam-screenshot',
      sourceId: asset.id,
      sourceLabel: asset.label,
    })
  }

  function handleUseWebArtworkCandidateAsAdditionalArtwork(elementId: string, candidate: RemoteLogoCandidate) {
    return importArtworkSource(elementId, 'download', () => downloadRemoteLogoCandidateAsDataUrl(candidate), {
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
    setProjectAdditionalArtwork,
    clampProjectAdditionalArtworkToTemplate,
    resetProjectAdditionalArtwork,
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
