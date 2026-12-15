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

// Keep the full accessible name and setup action. Use a short caption only
// in a shallow frame where a second line would be illegible.
const compactLabels: Record<string, string> = {
  'Media Format Mark': 'Media',
  'Developer Logo': 'Dev logo',
  'Publisher Logo': 'Publisher',
  'Subtitle / edition': 'Subtitle',
  'Copyright/legal text': 'Legal text',
}

export function fitGuideLabel(lines: readonly string[], suggested: boolean, width: number, height: number) {
  const label = lines.join(' ')
  const caption = height < 5 ? compactLabels[label] ?? label : label
  function size(rows: readonly string[]) {
    const longest = Math.max(...rows.map(line => line.length), suggested ? 9 : 1)
    return Math.min(2.15, width * 0.9 / (longest * 0.57), height * 0.84 / ((rows.length + Number(suggested)) * 1.2))
  }
  const fitted = size([caption]) >= size(lines) ? [caption] : lines
  const lineHeight = 1.2
  return { lines: fitted, fontSize: size(fitted), lineHeight,
    firstOffset: -(fitted.length + Number(suggested) - 1) * lineHeight / 2 }
}
