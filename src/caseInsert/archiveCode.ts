import type { CaseArchiveCode } from '../project/projectTypes.ts'

export const ARCHIVE_HOME = { x: 100, y: 100 } as const
export const DEFAULT_ARCHIVE_CODE: Readonly<CaseArchiveCode> = Object.freeze({
  mode: 'off', source: 'steam', archiveId: '', ...ARCHIVE_HOME,
})

export function readArchiveCode(value: unknown): CaseArchiveCode | undefined {
  if (!value || typeof value !== 'object') return
  const { mode, hiddenStyle, source, archiveId, x, y } = value as Partial<CaseArchiveCode>
  if ((mode !== 'off' && mode !== 'qr' && mode !== 'scanner') ||
      (source !== 'steam' && source !== 'archive') || typeof archiveId !== 'string' ||
      typeof x !== 'number' || !(x >= 0 && x <= 100) ||
      typeof y !== 'number' || !(y >= 0 && y <= 100)) return
  const code = { mode, source, archiveId, x, y }
  return mode === 'off' && (hiddenStyle === 'qr' || hiddenStyle === 'scanner')
    ? { ...code, hiddenStyle }
    : code
}

// Keep the original off mode so older readers never print a hidden symbol.
export function archiveVisibilityChange(code: CaseArchiveCode, enabled: boolean): Partial<CaseArchiveCode> {
  if (enabled === (code.mode !== 'off')) return {}
  if (code.mode === 'off') return { mode: code.hiddenStyle ?? 'qr', hiddenStyle: undefined }
  return { mode: 'off', hiddenStyle: code.mode }
}

export function archivePayload(code: CaseArchiveCode, steamAppId: string) {
  if (code.mode === 'off') return null
  if (code.mode === 'scanner' && code.source === 'archive') {
    // Code set B. Do not trim, transliterate, or truncate an archive key.
    return /^[!-~]{1,24}$/.test(code.archiveId)
      ? { value: code.archiveId }
      : { warning: 'Enter an archive ID of 1–24 printable ASCII characters without spaces.' }
  }
  if (typeof steamAppId !== 'string' || !/^[1-9][0-9]{0,9}$/.test(steamAppId) ||
      Number(steamAppId) > 4294967295) {
    return { warning: 'Enter a valid Steam App ID under Game > Additional metadata or choose Scanner Code with an archive ID.' }
  }
  return { value: code.mode === 'qr' ? 'https://store.steampowered.com/app/' + steamAppId + '/' : steamAppId }
}
