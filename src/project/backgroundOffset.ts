import type { BackgroundOffset } from './projectTypes.ts'

export function isBackgroundCoordinateSize(size: unknown): size is number {
  return typeof size === 'number' && Number.isSafeInteger(size) && size > 0
}

export function captureBackgroundOffset({ x, y, coordinateSize }: BackgroundOffset) {
  if (coordinateSize === undefined) return Object.freeze({ x, y })
  if (!isBackgroundCoordinateSize(coordinateSize)) throw new TypeError('Invalid Disc background coordinate size.')
  return Object.freeze({ coordinateSize, x, y })
}
