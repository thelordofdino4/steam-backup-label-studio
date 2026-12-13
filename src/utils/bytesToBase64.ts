import { blobToDataUrl } from './blobToDataUrl.ts'

export async function bytesToBase64(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  // Use the platform encoder where available. Older WebViews can encode a
  // Blob asynchronously without expanding its bytes into JavaScript arguments.
  if ('toBase64' in bytes && typeof bytes.toBase64 === 'function') {
    return bytes.toBase64() as string
  }
  const url = await blobToDataUrl(new Blob([bytes]))
  return url.slice(url.indexOf(',') + 1)
}
