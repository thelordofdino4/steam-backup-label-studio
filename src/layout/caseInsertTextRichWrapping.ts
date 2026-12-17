import type {
  RichTextDocument,
  RichTextLine,
  RichTextRun,
} from '../text/htmlText.ts'
import {
  measureRichTextRun,
  type CaseInsertRichTextMeasureOptions,
} from './caseInsertTextMeasurement.ts'
import type {
  CaseInsertTextLineSegment,
} from './caseInsertTextSegments.ts'

export type RichTextMeasuredRun = RichTextRun & {
  width: number
}

export type CaseInsertWrapOptions = CaseInsertRichTextMeasureOptions & {
  hangingLists?: boolean
  plainFeatureList?: boolean
  paragraphSpacingPx?: number
}

export type RichTextWrappedLine = {
  text: string
  runs: RichTextMeasuredRun[]
  width: number
  indentPx: number
  paragraphOffsetPx: number
}

function richRunStylesMatch(first: RichTextRun, second: RichTextRun) {
  return Boolean(first.bold) === Boolean(second.bold) &&
    Boolean(first.italic) === Boolean(second.italic) &&
    Boolean(first.underline) === Boolean(second.underline) &&
    first.color === second.color &&
    first.backgroundColor === second.backgroundColor &&
    first.fontFamily === second.fontFamily &&
    first.fontSizePt === second.fontSizePt &&
    first.fontSizePx === second.fontSizePx &&
    first.fontWeight === second.fontWeight &&
    first.fontStyle === second.fontStyle &&
    first.textDecoration === second.textDecoration
}

function appendRichTextRun(runs: RichTextRun[], run: RichTextRun) {
  if (!run.text) return runs

  const previousRun = runs[runs.length - 1]

  if (previousRun && richRunStylesMatch(previousRun, run)) {
    previousRun.text += run.text
    return runs
  }

  runs.push({ ...run })
  return runs
}

function splitRichTextLineIntoTokens(line: RichTextLine): RichTextRun[] {
  return line.runs.flatMap((run) =>
    (run.text.match(/\s+|\S+/g) ?? []).map((text) => ({
      ...run,
      text,
    })))
}

function splitRichTextRunByMeasuredWidth(
  run: RichTextRun,
  maxWidth: number,
  options: CaseInsertRichTextMeasureOptions,
) {
  const chunks: RichTextRun[] = []
  let currentChunk = ''

  for (const character of Array.from(run.text)) {
    const testChunk = `${currentChunk}${character}`
    const testRun = { ...run, text: testChunk }

    if (
      measureRichTextRun(testRun, options) <= maxWidth ||
      !currentChunk
    ) {
      currentChunk = testChunk
      continue
    }

    chunks.push({ ...run, text: currentChunk })
    currentChunk = character
  }

  if (currentChunk) chunks.push({ ...run, text: currentChunk })
  return chunks
}

function trimTrailingWhitespaceFromRichRuns(runs: RichTextRun[]) {
  const trimmedRuns = runs.map((run) => ({ ...run }))

  while (trimmedRuns.length > 0) {
    const lastRun = trimmedRuns[trimmedRuns.length - 1]
    const nextText = lastRun.text.replace(/\s+$/, '')

    if (nextText) {
      lastRun.text = nextText
      break
    }

    trimmedRuns.pop()
  }

  return trimmedRuns.length > 0 ? trimmedRuns : runs
}

function normalizeWrappedRichLine(
  runs: RichTextRun[],
  options: CaseInsertRichTextMeasureOptions,
  indentPx = 0,
  paragraphOffsetPx = 0,
): RichTextWrappedLine {
  const measuredRuns = runs.map((run) => ({
    ...run,
    width: measureRichTextRun(run, options),
  }))
  const text = measuredRuns.map((run) => run.text).join('')
  const width = measuredRuns.reduce((total, run) => total + run.width, 0)

  return { text, runs: measuredRuns, width, indentPx, paragraphOffsetPx }
}

function getNextRichLineAfterWrap(run: RichTextRun) {
  return /^\s+$/.test(run.text) ? [] : [{ ...run }]
}

function measureRichTextRuns(
  runs: RichTextRun[],
  options: CaseInsertRichTextMeasureOptions,
) {
  return runs.reduce(
    (width, run) => width + measureRichTextRun(run, options),
    0,
  )
}

// Indentation is a measured offset, never additional editable characters.
function wrapDocument(
  document: RichTextDocument,
  widthAt: (index: number) => number,
  maxLines: number,
  options: CaseInsertWrapOptions,
) {
  const lines: RichTextWrappedLine[] = []
  let paragraphOffsetPx = 0
  let markerWidth = 0
  for (const line of document.lines) {
    const start = lines.length
    const prefix = line.list?.prefix ?? (options.plainFeatureList ? '• ' : '')
    if (!line.list?.continuation) {
      if (start) paragraphOffsetPx += options.paragraphSpacingPx ?? 0
      markerWidth = options.hangingLists && prefix
        ? measureRichTextRun({ ...line.runs[0], text: prefix }, options)
        : 0
    }
    // Unindented paragraphs retain their original source-segment wrap width.
    const width = () => widthAt(markerWidth ? lines.length : start)
    const indent = () => (lines.length > start || line.list?.continuation) &&
      markerWidth < width() ? markerWidth : 0
    const availableWidth = () => Math.max(1, width() - indent())
    const pushLine = (runs: RichTextRun[]) => {
      lines.push(normalizeWrappedRichLine(runs, options, indent(), paragraphOffsetPx))
    }
    let currentRuns: RichTextRun[] = []
    for (const token of splitRichTextLineIntoTokens(line)) {
      // A word that spills onto the next line must fit after the marker.
      const maxWidth = markerWidth && markerWidth < width()
        ? width() - markerWidth
        : availableWidth()
      const parts = measureRichTextRun(token, options) > maxWidth
        ? splitRichTextRunByMeasuredWidth(token, maxWidth, options)
        : [token]
      for (const part of parts) {
        const candidate = currentRuns.map(run => ({ ...run }))
        appendRichTextRun(candidate, part)
        if (!currentRuns.length || measureRichTextRuns(candidate, options) <= availableWidth()) {
          currentRuns = candidate
          continue
        }
        pushLine(/\S/.test(part.text) ? trimTrailingWhitespaceFromRichRuns(currentRuns) : currentRuns)
        if (lines.length >= maxLines) return lines
        currentRuns = getNextRichLineAfterWrap(part)
      }
    }
    if (currentRuns.length || lines.length === start) pushLine(currentRuns)
    if (lines.length >= maxLines) break
  }
  return lines.length ? lines : [normalizeWrappedRichLine([], options)]
}

export function wrapRichTextDocumentLines(
  document: RichTextDocument,
  maxWidth: number,
  maxLines: number,
  options: CaseInsertWrapOptions,
) {
  return wrapDocument(document, () => maxWidth, maxLines, options)
}

export function wrapRichTextDocumentLinesBySegments(
  document: RichTextDocument,
  lineSegments: CaseInsertTextLineSegment[],
  maxLines: number,
  options: CaseInsertWrapOptions,
) {
  return wrapDocument(document, (index) => {
    const segment = lineSegments[Math.min(index, lineSegments.length - 1)]
    return segment ? segment.right - segment.left : 1
  }, maxLines, options)
}
