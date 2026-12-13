import { invoke } from '@tauri-apps/api/core'
import { readArtworkDataUrl } from '../tauri/artworkResponse.ts'

export type LocalSteamScreenshotAsset = {
  id: string
  label: string
  path: string
  folderPath: string
  modifiedUnixSeconds?: number
}

type RawLocalSteamScreenshotAsset = {
  id: string
  label: string
  path: string
  folderPath?: string
  folder_path?: string
  modifiedUnixSeconds?: number
  modified_unix_seconds?: number
}


export async function findSteamScreenshots(appId: number) {
  const screenshots = await invoke<RawLocalSteamScreenshotAsset[]>('find_steam_screenshots', {
    appid: appId,
  })

  return screenshots.map((screenshot) => ({
    id: screenshot.id,
    label: screenshot.label,
    path: screenshot.path,
    folderPath: screenshot.folderPath ?? screenshot.folder_path ?? '',
    modifiedUnixSeconds:
      screenshot.modifiedUnixSeconds ?? screenshot.modified_unix_seconds,
  }))
}

export async function readLocalImageAsDataUrl(path: string) {
  return readArtworkDataUrl('read_local_image_file', path)
}

export async function openLocalFolder(path: string) {
  await invoke('open_local_folder', {
    path,
  })
}
