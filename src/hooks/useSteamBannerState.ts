import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import { useCallback, useState, type ChangeEvent } from 'react'
import { createProjectImageAssetProvenance } from '../project/projectAssetStatus'
import type {
  BackgroundImageSize,
  ProjectImageAssetProvenance,
  SteamBannerLockupLayout,
} from '../project/projectTypes'
import {
  DEFAULT_STEAM_BANNER_COLORS,
  DEFAULT_STEAM_BANNER_FALLBACK_TEXT,
  DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT,
  createCustomSteamBannerLockupImageState,
  createDefaultSteamBannerLockupImageState,
  getDefaultSteamBannerLockupSourceLabel,
  updateSteamBannerLockupLayoutField,
  type SteamBannerColorField,
  type SteamBannerLockupLayoutField,
} from '../branding/steamBanner'

type UseSteamBannerStateOptions = {
  announceStatus: (message: string) => void
}

function createDefaultSteamBannerLockupImageSource() {
  return createProjectImageAssetProvenance({
    source: 'built-in',
    sourceLabel: getDefaultSteamBannerLockupSourceLabel('banner-lockup'),
  })
}

export function useSteamBannerState({
  announceStatus,
}: UseSteamBannerStateOptions) {
  const asyncWork = useProjectAsyncWork()
  const { value: banner, readField, edit } = useDiscDocumentField('steamBackupLogo')
  const steamBannerColors = banner?.bannerColors ?? DEFAULT_STEAM_BANNER_COLORS
  const readSavedBannerColors = useCallback(() => readField()?.bannerColors, [readField])
  const [steamBannerLockupImageUrl, setSteamBannerLockupImageUrl] = useState<
    string | null
  >(() => createDefaultSteamBannerLockupImageState().imageUrl)
  const [steamBannerLockupImageSource, setSteamBannerLockupImageSource] =
    useState<ProjectImageAssetProvenance | null>(() =>
      createDefaultSteamBannerLockupImageSource(),
    )
  const [steamBannerLockupImageSize, setSteamBannerLockupImageSize] =
    useState<BackgroundImageSize | null>(null)
  const [steamBannerLockupLayout, setSteamBannerLockupLayout] =
    useState<SteamBannerLockupLayout>(DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT)
  const [steamBannerUseTextFallback, setSteamBannerUseTextFallback] =
    useState(false)
  const [steamBannerFallbackText, setSteamBannerFallbackText] = useState(
    DEFAULT_STEAM_BANNER_FALLBACK_TEXT,
  )

  function resetSteamBannerState() {
    asyncWork.invalidateAll()
    const defaultLockupImage = createDefaultSteamBannerLockupImageState()

    setSteamBannerLockupImageUrl(defaultLockupImage.imageUrl)
    setSteamBannerLockupImageSource(createDefaultSteamBannerLockupImageSource())
    setSteamBannerLockupImageSize(defaultLockupImage.imageSize)
    setSteamBannerLockupLayout(DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT)
    setSteamBannerUseTextFallback(false)
    setSteamBannerFallbackText(DEFAULT_STEAM_BANNER_FALLBACK_TEXT)
  }

  const imageImport = useDiscImageImport(steamBannerLockupImageSize, asyncWork, 'image.disc-banner-import', announceStatus)

  async function handleSteamBannerLockupUpload(event: ChangeEvent<HTMLInputElement>) {
    return imageImport.upload({
      event,
      lane: 'image:steam-banner',
      selectSize: size => size,
      invalidFileMessage: 'Choose an image file for the banner lockup.',
      successMessage: file => `Using ${file.name} as the Steam banner lockup.`,
      apply: (importedImage, file) => {
        const lockupImage = createCustomSteamBannerLockupImageState(
          importedImage.imageDataUrl,
          importedImage.imageSize,
        )

        setSteamBannerLockupImageUrl(lockupImage.imageUrl)
        setSteamBannerLockupImageSource(createProjectImageAssetProvenance({
          source: 'uploaded',
          sourceLabel: file.name,
        }))
        setSteamBannerLockupImageSize(lockupImage.imageSize)
        setSteamBannerUseTextFallback(false)
      },
    })
  }

  function handleClearSteamBannerLockup() {
    asyncWork.invalidateAll()
    const lockupImage = createDefaultSteamBannerLockupImageState()

    setSteamBannerLockupImageUrl(lockupImage.imageUrl)
    setSteamBannerLockupImageSource(createDefaultSteamBannerLockupImageSource())
    setSteamBannerLockupImageSize(lockupImage.imageSize)
    announceStatus('Reset Steam banner lockup image to the default asset.')
  }

  function handleSteamBannerUseTextFallbackChange(useTextFallback: boolean) {
    setSteamBannerUseTextFallback(useTextFallback)
    announceStatus(
      useTextFallback
        ? 'Using saved text for the Steam banner lockup.'
        : 'Using the Steam banner lockup image.',
    )
  }

  function handleSteamBannerFallbackTextChange(fallbackText: string) {
    setSteamBannerFallbackText(fallbackText)
  }

  function handleSteamBannerLockupLayoutChange(
    field: SteamBannerLockupLayoutField,
    value: number,
  ) {
    setSteamBannerLockupLayout((currentLayout) =>
      updateSteamBannerLockupLayoutField(currentLayout, field, value),
    )
  }

  function handleResetSteamBannerLockupLayout() {
    asyncWork.invalidateAll()
    setSteamBannerLockupLayout(DEFAULT_STEAM_BANNER_LOCKUP_LAYOUT)
    announceStatus('Reset Steam banner lockup layout to the default position.')
  }

  function handleSteamBannerColorChange(
    field: SteamBannerColorField,
    value: string,
  ) {
    edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision,
      operation: { kind: 'banner-color', field, value },
    }))
  }

  function handleResetSteamBannerColors() {
    asyncWork.invalidateAll()
    edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision,
      operation: { kind: 'reset-banner-colors' },
    }))
    announceStatus('Reset Steam banner colors to the default palette.')
  }

  return {
    steamBannerColors,
    readSavedBannerColors,
    steamBannerLockupImageUrl,
    setSteamBannerLockupImageUrl,
    steamBannerLockupImageSource,
    setSteamBannerLockupImageSource,
    steamBannerLockupImageSize,
    setSteamBannerLockupImageSize,
    steamBannerLockupLayout,
    setSteamBannerLockupLayout,
    steamBannerUseTextFallback,
    setSteamBannerUseTextFallback,
    steamBannerFallbackText,
    setSteamBannerFallbackText,
    resetSteamBannerState,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
  }
}
