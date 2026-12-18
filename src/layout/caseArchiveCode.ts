import JsBarcode from 'jsbarcode'
import { getCaseInsertGuideLineWidth } from '../caseInsert/guideStyles.ts'
import qrCode from 'qrcode-generator'
import { archivePayload } from '../caseInsert/archiveCode.ts'
import type { CaseArchiveCode } from '../project/projectTypes.ts'
import { getCaseInsertTemplate } from '../templates/caseInsertTemplates.ts'
import type { CaseInsertPreviewLayout } from './caseInsertPreviewLayout.ts'
import type { JewelCasePixelRect } from './jewelCaseLayout.ts'

export type ArchiveSymbol = {
  payload: string
  paper: JewelCasePixelRect
  ink: JewelCasePixelRect[]
}

type ArchiveResult = { symbol: ArchiveSymbol } | { warning: string } | null

// The libraries only encode data. We own the physical module grid, including
// solid white quiet zones, for both the preview and the production canvas.
function encode(payload: string, qr: boolean, pxPerMm: number) {
  if (qr) {
    const matrix = qrCode(0, 'M')
    matrix.addData(payload, 'Byte')
    matrix.make()
    const count = matrix.getModuleCount()
    const pitch = Math.max(1, Math.round(pxPerMm * 0.6))
    return {
      pitch, padX: 4 * pitch, padY: 4 * pitch, rowHeight: pitch,
      columns: count, rows: count, dark: (x: number, y: number) => matrix.isDark(y, x),
    }
  }

  const target: { encodings?: { data: string }[] } = {}
  JsBarcode(target, payload, { format: 'CODE128B', displayValue: false })
  const bars = target.encodings?.[0]?.data
  if (!bars || target.encodings?.length !== 1) throw new Error('Invalid Code 128 symbol')
  const pitch = Math.max(1, Math.round(pxPerMm * 0.3))
  return {
    pitch, padX: 10 * pitch, padY: Math.ceil(pxPerMm * 1.5), rowHeight: Math.round(pxPerMm * 15),
    columns: bars.length, rows: 1, dark: (x: number) => bars[x] === '1',
  }
}

export function resolveArchiveCode(
  code: CaseArchiveCode | undefined, steamAppId: string, layout: CaseInsertPreviewLayout,
): ArchiveResult {
  const back = layout.surfaces.find(surface => surface.surfaceId === 'back')
  if (!code || code.mode === 'off' || !back) return null
  const payload = archivePayload(code, steamAppId)
  if (!payload) return null
  if (payload.value === undefined) return { warning: payload.warning }
  const safe = layout.regions.find(region => region.regionId === 'backPanelSafe')?.bounds
  const sheet = getCaseInsertTemplate(layout.templateId).surfaces?.find(surface => surface.id === 'back')
  if (!safe || !sheet) return { warning: 'The Back Panel has no safe print area.' }

  let grid
  try {
    grid = encode(payload.value, code.mode === 'qr', back.bounds.width / sheet.widthMm)
  } catch {
    return { warning: 'Could not encode this identifier. Check the value and try again.' }
  }
  const { pitch, rowHeight, rows, columns, padX, padY, dark } = grid
  const width = columns * pitch + 2 * padX
  const height = rows * rowHeight + 2 * padY
  // The guide stroke is inside the safe rect. Reserve it even when the
  // guides are hidden so enabling them never moves or marks the quiet zone.
  const inset = getCaseInsertGuideLineWidth(layout)
  const dx = safe.width - width - 2 * inset
  const dy = safe.height - height - 2 * inset
  if (dx < 0 || dy < 0) return { warning: 'The code and its white margin do not fit the Back Panel.' }
  const x = Math.round(safe.x + inset + dx * code.x / 100)
  const y = Math.round(safe.y + inset + dy * code.y / 100)
  const ink: JewelCasePixelRect[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns;) {
      if (!dark(col, row)) { col++; continue }
      const start = col++
      while (col < columns && dark(col, row)) col++
      ink.push({ x: x + padX + start * pitch, y: y + padY + row * rowHeight,
        width: (col - start) * pitch, height: rowHeight })
    }
  }
  return { symbol: { payload: payload.value, paper: { x, y, width, height }, ink } }
}
