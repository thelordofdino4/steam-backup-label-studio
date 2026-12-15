const GUIDED_LABEL_SINGLE_LINE_MAX_LENGTH = 11

export function getDiscGuidedPlaceholderLabelLines(label: string) {
  const words = label.trim().split(/\s+/)

  if (
    label.length <= GUIDED_LABEL_SINGLE_LINE_MAX_LENGTH ||
    words.length < 2
  ) {
    return Object.freeze([label] as const)
  }

  let bestSplitIndex = 1
  let smallestLengthDifference = Number.POSITIVE_INFINITY

  for (let index = 1; index < words.length; index += 1) {
    const firstLineLength = words.slice(0, index).join(' ').length
    const secondLineLength = words.slice(index).join(' ').length
    const lengthDifference = Math.abs(firstLineLength - secondLineLength)

    if (lengthDifference < smallestLengthDifference) {
      bestSplitIndex = index
      smallestLengthDifference = lengthDifference
    }
  }

  return Object.freeze([
    words.slice(0, bestSplitIndex).join(' '),
    words.slice(bestSplitIndex).join(' '),
  ] as const)
}

// SVG viewBox units. Reserve space for the stroke and the optional status.
export function fitGuideLabel(lines: readonly string[], suggested: boolean, width: number, height: number) {
  const rows = suggested ? [...lines, 'Suggested'] : lines
  const longest = Math.max(...rows.map(line => line.length))
  const fontSize = Math.min(2.15, width * 0.88 / (longest * 0.68), height * 0.8 / (rows.length * 1.2))
  const lineHeight = fontSize * 1.2
  return { fontSize, lineHeight, firstOffset: -(rows.length - 1) * lineHeight / 2 }
}
