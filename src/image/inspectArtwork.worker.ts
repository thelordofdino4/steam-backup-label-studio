import { inspectArtworkPixels } from './imageContentBounds.ts'

self.onmessage = (event: MessageEvent<ImageBitmap>) => {
  const bitmap = event.data
  const reply = event.ports[0]
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('2D canvas unavailable')
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height)
    reply.postMessage(inspectArtworkPixels(pixels))
  } catch {
    reply.postMessage(null)
  } finally {
    bitmap.close()
    reply.close()
  }
}
