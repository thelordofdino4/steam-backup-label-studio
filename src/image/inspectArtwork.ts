import type { BackgroundImageSize } from '../project/projectTypes.ts'
import { createImageSizeWithDetectedContentBounds } from './imageContentBounds.ts'

// The 512-square control took under 4 ms to inspect. A 1400-square image took
// 26–27 ms on the same renderer. Use a one-megapixel cutoff between those sizes.
const INLINE_PIXELS = 1024 * 1024
let worker: Worker | undefined
let pending = 0

function inspectBitmap(bitmap: ImageBitmap): Promise<BackgroundImageSize> {
  const current = worker ??= new Worker(new URL('./inspectArtwork.worker.ts', import.meta.url), { type: 'module' })
  pending++
  return new Promise<BackgroundImageSize>((resolve, reject) => {
    const channel = new MessageChannel()
    function cleanup() {
      channel.port1.close()
      current.removeEventListener('error', fail)
    }
    function fail() {
      cleanup()
      reject(new Error('The artwork inspection worker could not complete.'))
    }
    current.addEventListener('error', fail)
    channel.port1.onmessageerror = fail
    channel.port1.onmessage = (event: MessageEvent<BackgroundImageSize | null>) => {
      if (!event.data) { fail(); return }
      cleanup()
      resolve(event.data)
    }
    try {
      current.postMessage(bitmap, [bitmap, channel.port2])
    } catch {
      channel.port2.close()
      fail()
    }
  }).finally(() => {
    if (--pending === 0) {
      current.terminate()
      worker = undefined
    }
  })
}

export async function inspectArtwork(image: HTMLImageElement): Promise<BackgroundImageSize> {
  if (image.naturalWidth * image.naturalHeight > INLINE_PIXELS &&
      typeof Worker === 'function' && typeof OffscreenCanvas === 'function' &&
      typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | undefined
    try {
      bitmap = await createImageBitmap(image)
      return await inspectBitmap(bitmap)
    } catch {
      // Older WebViews can expose the API without supporting bitmap transfer.
    } finally {
      bitmap?.close()
    }
  }
  return createImageSizeWithDetectedContentBounds(image)
}
