import { useCallback, useMemo, type ChangeEvent } from 'react'
import { DEFAULT_STEAM_BANNER_LOCKUP_IMAGE_URL, type SteamBannerColorField, type SteamBannerLockupLayoutField } from '../branding/steamBanner'
import { readDiscBannerImage, readDiscBannerSettings } from '../branding/discBannerAppearance.ts'
import type { DiscBannerEdit } from '../branding/discBannerEdit.ts'
import type { BackgroundImageSize } from '../project/projectTypes.ts'
import type { SteamLogoPlacement } from '../discText/types.ts'
import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'

export function useSteamBannerState({ announceStatus }: { announceStatus: (message: string) => void }) {
  const work = useProjectAsyncWork()
  const { value: banner, readField, edit } = useDiscDocumentField('steamBackupLogo')
  const { lockupImageDataUrl, lockupImageSource, lockupImageSize } = banner ?? {}
  const image = useMemo(() => readDiscBannerImage({ lockupImageDataUrl, lockupImageSource, lockupImageSize },
    DEFAULT_STEAM_BANNER_LOCKUP_IMAGE_URL), [lockupImageDataUrl, lockupImageSource, lockupImageSize])
  const readSavedBanner = useCallback((placement: SteamLogoPlacement) => {
    const saved = readField()
    return saved?.placement === placement ? saved : { ...saved, placement }
  }, [readField])

  function commit(operation: DiscBannerEdit) {
    return edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision, operation,
    }))
  }

  const imageImport = useDiscImageImport(banner?.lockupImageSize,
    work, 'image.disc-banner-import', announceStatus)

  async function handleSteamBannerLockupUpload(event: ChangeEvent<HTMLInputElement>) {
    await imageImport.upload<BackgroundImageSize | null>({
      event, lane: 'image:steam-banner', selectSize: size => size, acceptedSize: size => size,
      invalidFileMessage: 'Choose an image file for the banner lockup.',
      successMessage: file => `Using ${file.name} as the Steam banner lockup.`,
      apply: (image, file) => edit((root, session) => {
        const status = root.commitDiscSetting({ sessionId: session.id, expectedRevision: session.revision,
          operation: { kind: 'banner-image', url: image.imageDataUrl, size: image.imageSize, label: file.name } })
        const accepted = root.getLifecycleState().activeSession
        if ((status !== 'committed' && status !== 'no-op') || accepted?.kind !== 'disc' ||
          accepted.id !== session.id || accepted.project.steamBackupLogo.lockupImageDataUrl !== image.imageDataUrl) return null
        return accepted.project.steamBackupLogo.lockupImageSize ?? null
      }) ?? null,
    })
  }

  function handleClearSteamBannerLockup() {
    work.invalidateAll()
    if (commit({ kind: 'reset-banner-image' }) === 'committed') announceStatus('Reset Steam banner lockup image to the default asset.')
  }
  function handleSteamBannerUseTextFallbackChange(enabled: boolean) {
    if (commit({ kind: 'banner-fallback', enabled }) === 'committed') {
      announceStatus(enabled ? 'Using saved text for the Steam banner lockup.' : 'Using the Steam banner lockup image.')
    }
  }
  function handleResetSteamBannerLockupLayout() {
    work.invalidateAll()
    const outcome = commit({ kind: 'reset-banner-layout' })
    if (outcome === 'committed' || outcome === 'no-op') announceStatus('Reset Steam banner lockup layout to the default position.')
  }
  function handleResetSteamBannerColors() {
    work.invalidateAll()
    const outcome = commit({ kind: 'reset-banner-colors' })
    if (outcome === 'committed' || outcome === 'no-op') announceStatus('Reset Steam banner colors to the default palette.')
  }
  return {
    ...image, ...readDiscBannerSettings(banner ?? { placement: 'top' }), readSavedBanner, invalidateSteamBannerImport: work.invalidateAll,
    handleSteamBannerLockupUpload, handleClearSteamBannerLockup, handleSteamBannerUseTextFallbackChange,
    handleResetSteamBannerLockupLayout, handleResetSteamBannerColors,
    handleSteamBannerFallbackTextChange: (value: string) => { commit({ kind: 'banner-text', value }) },
    handleSteamBannerLockupLayoutChange: (field: SteamBannerLockupLayoutField, value: number) => { commit({ kind: 'banner-layout', field, value }) },
    handleSteamBannerColorChange: (field: SteamBannerColorField, value: string) => { commit({ kind: 'banner-color', field, value }) },
  }
}
