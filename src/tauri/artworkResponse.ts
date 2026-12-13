import { invoke } from '@tauri-apps/api/core'
import { bytesToBase64 } from '../utils/bytesToBase64.ts'

type ArtworkCommand = 'read_local_image_file' | 'download_steam_artwork' | 'download_official_logo_candidate_image'

export async function readArtworkDataUrl(command: ArtworkCommand, location: string): Promise<string> {
  const input = command === 'read_local_image_file' ? { path: location } : { url: location }
  const response = await invoke<ArrayBuffer>(command, input)
  if (!(response instanceof ArrayBuffer)) throw new Error('Expected a binary artwork response.')
  const bytes = new Uint8Array(response)
  const separator = bytes.lastIndexOf(0)
  if (separator < 0) throw new Error('The artwork response is missing its image type.')
  const mime = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(separator + 1))
  if (!mime.startsWith('image/')) throw new Error('The artwork response has an invalid image type.')
  return `data:${mime};base64,${await bytesToBase64(bytes.subarray(0, separator))}`
}
