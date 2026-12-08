import { ImportedImagePolicyError } from '../image/importedImagePolicy.ts'
import {
  readLocalImageAsDataUrl,
  type LocalSteamScreenshotAsset,
} from '../local/localArtwork.ts'
import {
  downloadSteamArtworkAsDataUrl,
  type SteamArtworkAsset,
} from '../steam/steamApi.ts'
import {
  downloadRemoteLogoCandidateAsDataUrl,
  type RemoteLogoCandidate,
} from '../steam/steamLogoCandidates.ts'
import { importRemoteLogoCandidateAsset } from '../steam/steamLogoCandidateImport.ts'
import { createProjectImageAssetProvenance } from '../project/projectAssetStatus.ts'
import type { ProjectImageAssetProvenance } from '../project/projectTypes.ts'
import {
  createImportedImageAssetFromDataUrl,
  isImageFile,
  readImportedImageAssetFromFile,
  type ImportedImageAsset,
  type ImportedImagePreparationStage,
} from '../utils/importedImageAsset.ts'
import type { CaseInsertImageSlotImageInput } from './types.ts'
import { normalizeCaseInsertLabel } from './labelText.ts'

export type CaseInsertImageSlotUploadFileEvent = {
  target: {
    files?: FileList | null
    value: string
  }
}

export type CaseInsertImageSlotUploadFileResult = {
  file: File
  statusLabel: string
}

type CaseInsertImageSlotImportedSourceResult = {
  image: CaseInsertImageSlotImageInput
  successStatus: string
}

export function getCaseInsertImageSlotUploadFile({
  announceStatus,
  event,
  label,
  onRejectedFile,
}: {
  onRejectedFile?: () => void
  announceStatus: (message: string) => void
  event: CaseInsertImageSlotUploadFileEvent
  label: string
}): CaseInsertImageSlotUploadFileResult | null {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file) {
    return null
  }

  const statusLabel = normalizeCaseInsertLabel(label)

  if (!isImageFile(file)) {
    onRejectedFile?.()
    announceStatus(`Choose an image file for the ${statusLabel}.`)
    return null
  }

  return {
    file,
    statusLabel,
  }
}

export function createCaseInsertImageSlotImageFromImportedAsset(
  importedImage: ImportedImageAsset,
  imageSource?: Partial<ProjectImageAssetProvenance> | null,
): CaseInsertImageSlotImageInput {
  return {
    imageDataUrl: importedImage.imageDataUrl,
    imageSize: importedImage.imageSize,
    imageSource,
  }
}

export async function createUploadedCaseInsertImageSlotImage(
  file: File,
  fallbackLabel: string,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<CaseInsertImageSlotImageInput> {
  const importedImage = await readImportedImageAssetFromFile(file, onStage)

  return createCaseInsertImageSlotImageFromImportedAsset(
    importedImage,
    createProjectImageAssetProvenance({
      source: 'uploaded',
      sourceLabel: importedImage.fileName ?? fallbackLabel,
    }),
  )
}

export async function loadUploadedCaseInsertImageSlotImage({
  announceStatus,
  createImage = createUploadedCaseInsertImageSlotImage,
  onStage,
  uploadFile,
}: {
  announceStatus: (message: string) => void
  createImage?: (
    file: File,
    fallbackLabel: string,
    onStage?: (stage: ImportedImagePreparationStage) => void,
  ) => Promise<CaseInsertImageSlotImageInput>
  onStage?: (stage: ImportedImagePreparationStage) => void
  uploadFile: CaseInsertImageSlotUploadFileResult
}): Promise<CaseInsertImageSlotImageInput | null> {
  try {
    return await createImage(uploadFile.file, uploadFile.statusLabel, onStage)
  } catch (error) {
    announceStatus(error instanceof ImportedImagePolicyError
      ? error.message
      : `The ${uploadFile.statusLabel} image could not be read.`)
    return null
  }
}

export async function createSteamArtworkCaseInsertImageSlotImage(
  asset: SteamArtworkAsset,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<CaseInsertImageSlotImageInput> {
  const importedImage = await createImportedImageAssetFromDataUrl(
    await downloadSteamArtworkAsDataUrl(asset.url),
    undefined,
    undefined,
    onStage,
  )

  return createCaseInsertImageSlotImageFromImportedAsset(
    importedImage,
    createProjectImageAssetProvenance({
      source: 'steam-artwork',
      sourceId: asset.id,
      sourceLabel: asset.label,
      sourceUrl: asset.url,
    }),
  )
}

export async function loadSteamArtworkCaseInsertImageSlotImage({
  announceStatus,
  asset,
  createImage = createSteamArtworkCaseInsertImageSlotImage,
  label,
  onStage,
}: {
  announceStatus: (message: string) => void
  asset: SteamArtworkAsset
  createImage?: (
    asset: SteamArtworkAsset,
    onStage?: (stage: ImportedImagePreparationStage) => void,
  ) => Promise<CaseInsertImageSlotImageInput>
  label: string
  onStage?: (stage: ImportedImagePreparationStage) => void
}): Promise<CaseInsertImageSlotImportedSourceResult | null> {
  const statusLabel = normalizeCaseInsertLabel(label)
  announceStatus(`Downloading ${asset.label} for ${statusLabel}...`)

  try {
    return {
      image: await createImage(asset, onStage),
      successStatus: `Using ${asset.label} as the ${statusLabel}.`,
    }
  } catch {
    return null
  }
}

export async function createLocalSteamScreenshotCaseInsertImageSlotImage(
  asset: LocalSteamScreenshotAsset,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<CaseInsertImageSlotImageInput> {
  const importedImage = await createImportedImageAssetFromDataUrl(
    await readLocalImageAsDataUrl(asset.path),
    undefined,
    undefined,
    onStage,
  )

  return createCaseInsertImageSlotImageFromImportedAsset(
    importedImage,
    createProjectImageAssetProvenance({
      source: 'local-steam-screenshot',
      sourceId: asset.id,
      sourceLabel: asset.label,
    }),
  )
}

export async function loadLocalSteamScreenshotCaseInsertImageSlotImage({
  announceStatus,
  asset,
  createImage = createLocalSteamScreenshotCaseInsertImageSlotImage,
  label,
  onStage,
}: {
  announceStatus: (message: string) => void
  asset: LocalSteamScreenshotAsset
  createImage?: (
    asset: LocalSteamScreenshotAsset,
    onStage?: (stage: ImportedImagePreparationStage) => void,
  ) => Promise<CaseInsertImageSlotImageInput>
  label: string
  onStage?: (stage: ImportedImagePreparationStage) => void
}): Promise<CaseInsertImageSlotImportedSourceResult | null> {
  const statusLabel = normalizeCaseInsertLabel(label)
  announceStatus(`Loading ${asset.label} for ${statusLabel}...`)

  try {
    return {
      image: await createImage(asset, onStage),
      successStatus: `Using ${asset.label} as the ${statusLabel}.`,
    }
  } catch {
    return null
  }
}

export async function createWebArtworkCaseInsertImageSlotImage(
  candidate: RemoteLogoCandidate,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<CaseInsertImageSlotImageInput> {
  const importedImage = await createImportedImageAssetFromDataUrl(
    await downloadRemoteLogoCandidateAsDataUrl(candidate),
    candidate.label,
    undefined,
    onStage,
  )

  return createCaseInsertImageSlotImageFromImportedAsset(
    importedImage,
    createProjectImageAssetProvenance({
      source: 'web-artwork',
      sourceId: candidate.id,
      sourceLabel: candidate.label,
      sourceUrl: candidate.url,
    }),
  )
}

export async function loadWebArtworkCaseInsertImageSlotImage({
  announceStatus,
  candidate,
  createImage = createWebArtworkCaseInsertImageSlotImage,
  label,
  onStage,
}: {
  announceStatus: (message: string) => void
  candidate: RemoteLogoCandidate
  createImage?: (
    candidate: RemoteLogoCandidate,
    onStage?: (stage: ImportedImagePreparationStage) => void,
  ) => Promise<CaseInsertImageSlotImageInput>
  label: string
  onStage?: (stage: ImportedImagePreparationStage) => void
}): Promise<CaseInsertImageSlotImportedSourceResult | null> {
  const statusLabel = normalizeCaseInsertLabel(label)
  announceStatus(`Downloading ${candidate.label} for ${statusLabel}...`)

  try {
    return {
      image: await createImage(candidate, onStage),
      successStatus: `Using ${candidate.label} as the ${statusLabel}.`,
    }
  } catch {
    return null
  }
}

export async function createLogoCandidateCaseInsertImageSlotImage(
  candidate: RemoteLogoCandidate,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<CaseInsertImageSlotImageInput> {
  const { importedImage, imageSource } =
    await importRemoteLogoCandidateAsset(candidate, onStage)

  return createCaseInsertImageSlotImageFromImportedAsset(
    importedImage,
    imageSource,
  )
}
