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
}

export function useAdditionalArtwork({
  selectedDiscTemplate,
  announceStatus,
}: UseAdditionalArtworkOptions) {
  const asyncWork = useProjectAsyncWork()
  const [projectAdditionalArtwork, setProjectAdditionalArtwork] =
    useState<ProjectAdditionalArtwork>(() => createDefaultProjectAdditionalArtwork())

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
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      setAdditionalArtworkEnabled(currentAdditionalArtwork, enabled),
    )
  }

  function handleAddAdditionalArtworkElement() {
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      clampProjectAdditionalArtworkToSafeZone(
        addAdditionalArtworkElement(currentAdditionalArtwork, selectedDiscTemplate),
        selectedDiscTemplate,
      ),
    )
    announceStatus('Added an additional artwork element.')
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
    setProjectAdditionalArtwork(current =>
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

  function handleAdditionalArtworkLayoutChange(
    elementId: string,
    field: AdditionalArtworkLayoutField,
    value: boolean | number,
  ) {
    setProjectAdditionalArtwork((currentAdditionalArtwork) => {
      const nextAdditionalArtwork = updateAdditionalArtworkElementLayoutField(
        currentAdditionalArtwork,
        elementId,
        field,
        value,
      )
      const nextLayout = clampAdditionalArtworkElementLayoutToSafeZone(
        getAdditionalArtworkElementLayout(nextAdditionalArtwork, elementId),
        selectedDiscTemplate,
        getAdditionalArtworkElementImageSize(nextAdditionalArtwork, elementId),
      )

      return setAdditionalArtworkElementLayout(
        nextAdditionalArtwork,
        elementId,
        nextLayout,
      )
    })
  }

  function handleAdditionalArtworkLabelChange(elementId: string, label: string) {
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      updateAdditionalArtworkElementLabel(currentAdditionalArtwork, elementId, label),
    )
  }

  function handleResetAdditionalArtworkElementLayout(elementId: string) {
    asyncWork.invalidateAll()
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      clampProjectAdditionalArtworkToSafeZone(
        resetProjectAdditionalArtworkElementLayout(
          currentAdditionalArtwork,
          elementId,
          selectedDiscTemplate,
        ),
        selectedDiscTemplate,
      ),
    )

    announceStatus('Reset additional artwork layout.')
  }

  function handleAdditionalArtworkFrameChange(
    elementId: string,
    field: AdditionalArtworkFrameField,
    value: boolean | number | string,
  ) {
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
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
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      resetAdditionalArtworkElementFrame(currentAdditionalArtwork, elementId),
    )

    announceStatus('Reset additional artwork frame.')
  }

  function handleClearAdditionalArtworkElementImage(elementId: string) {
    asyncWork.invalidateAll()
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      clearAdditionalArtworkElementImage(currentAdditionalArtwork, elementId),
    )

    announceStatus('Cleared additional artwork image.')
  }

  function handleRemoveAdditionalArtworkElement(elementId: string) {
    asyncWork.invalidateAll()
    setProjectAdditionalArtwork((currentAdditionalArtwork) =>
      removeAdditionalArtworkElement(currentAdditionalArtwork, elementId),
    )

    announceStatus('Deleted additional artwork element.')
  }

  return {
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
