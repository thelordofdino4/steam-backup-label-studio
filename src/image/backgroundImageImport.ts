import { DiscBackgroundRaster, type DiscBackgroundAsset } from './discBackgroundAsset.ts'
import {
  createSelectedBackgroundImageState,
  type BackgroundImageState,
} from './backgroundImage'
import { readLocalImageAsDataUrl, type LocalSteamScreenshotAsset } from '../local/localArtwork'
import { downloadSteamArtworkAsDataUrl, type SteamArtworkAsset } from '../steam/steamApi'
import {
  createImportedImageAssetFromDataUrl,
  type ImportedImagePreparationStage,
} from '../utils/importedImageAsset'
import { readImageFileAsDataUrl } from '../utils/imageFile'
import { ImportedImagePolicyError } from './importedImagePolicy'
import { createProjectImageAssetProvenance } from '../project/projectAssetStatus'
import type { ProjectImageAssetProvenance } from '../project/projectTypes'

export class BackgroundImageReadError extends Error {
  constructor() {
    super('Background image could not be read.')
  }
}

export class BackgroundImageLoadError extends Error {
  constructor() {
    super('Background image could not be loaded.')
  }
}

export type BackgroundImageImportResult = {
  background: BackgroundImageState
  stagedAsset: DiscBackgroundAsset
  imageSource: ProjectImageAssetProvenance
  selectedArtworkId: string | null
  statusMessage: string
}

export async function createBackgroundImageImportFromDataUrl(
  imageDataUrl: string,
  statusMessage: string,
  imageSource: ProjectImageAssetProvenance,
  selectedArtworkId: string | null = null,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<BackgroundImageImportResult> {
  const importedImage = await createImportedImageAssetFromDataUrl(imageDataUrl, undefined, undefined, onStage)

  // Image preparation already validated and canonicalized these exact bytes.
  const stagedAsset = await DiscBackgroundRaster.stageAcceptedSource(importedImage.imageDataUrl)

  return {
    stagedAsset,
    background: createSelectedBackgroundImageState(
      importedImage.imageDataUrl,
      importedImage.imageSize,
    ),
    imageSource,
    selectedArtworkId,
    statusMessage,
  }
}

export async function createUploadedBackgroundImageImport(
  file: File,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<BackgroundImageImportResult> {
  let imageDataUrl: string

  try {
    imageDataUrl = await readImageFileAsDataUrl(file)
  } catch (error) {
    if (error instanceof ImportedImagePolicyError) throw error
    throw new BackgroundImageReadError()
  }

  try {
    return await createBackgroundImageImportFromDataUrl(
      imageDataUrl,
      'Background image loaded and will be embedded when saved.',
      createProjectImageAssetProvenance({
        source: 'uploaded',
        sourceLabel: file.name,
      }),
      null,
      onStage,
    )
  } catch (error) {
    if (error instanceof ImportedImagePolicyError) throw error
    throw new BackgroundImageLoadError()
  }
}


export async function createSteamArtworkBackgroundImport(
  asset: SteamArtworkAsset,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<BackgroundImageImportResult> {
  return createBackgroundImageImportFromDataUrl(
    await downloadSteamArtworkAsDataUrl(asset.url),
    `Using ${asset.label} as the disc background.`,
    createProjectImageAssetProvenance({
      source: 'steam-artwork',
      sourceId: asset.id,
      sourceLabel: asset.label,
      sourceUrl: asset.url,
    }),
    asset.id,
    onStage,
  )
}

export async function createLocalSteamScreenshotBackgroundImport(
  asset: LocalSteamScreenshotAsset,
  onStage?: (stage: ImportedImagePreparationStage) => void,
): Promise<BackgroundImageImportResult> {
  return createBackgroundImageImportFromDataUrl(
    await readLocalImageAsDataUrl(asset.path),
    `Using ${asset.label} as the disc background.`,
    createProjectImageAssetProvenance({
      source: 'local-steam-screenshot',
      sourceId: asset.id,
      sourceLabel: asset.label,
    }),
    asset.id,
    onStage,
  )
}
