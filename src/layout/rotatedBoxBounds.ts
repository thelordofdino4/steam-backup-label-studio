/** Axis-aligned extent of a rectangle after rotation about its center. */
export function getTransformedBoundingSize({
  width,
  height,
  rotationDegrees,
}: {
  width: number
  height: number
  rotationDegrees: number
}) {
  const angle = Math.abs(rotationDegrees % 180)
  if (angle === 0) return { width, height }
  if (angle === 90) return { width: height, height: width }

  const radians = angle * Math.PI / 180
  const cosine = Math.abs(Math.cos(radians))
  const sine = Math.sin(radians)
  return {
    width: width * cosine + height * sine,
    height: width * sine + height * cosine,
  }
}
