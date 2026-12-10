import { normalizeDiscTextHtmlSources, normalizeDiscTextValues, type DiscTextHtmlSources, type DiscTextValues } from './index.ts'
import type { SavedDiscProject } from '../project/projectTypes.ts'

type TextRecord = SavedDiscProject['discText']

/** The accepted records are immutable. Reuse each display projection when
 * another field changes, including when a geometry edit creates a new head. */
export function createDiscTextContentSelector() {
  let previous: TextRecord
  let previousAppId: number | undefined
  let values: DiscTextValues
  let htmlSources: DiscTextHtmlSources
  return (text: TextRecord, appId?: number) => {
    if (!values || previous?.values !== text?.values || previousAppId !== appId) {
      values = normalizeDiscTextValues(text?.values, appId)
    }
    if (!htmlSources || previous?.htmlSources !== text?.htmlSources || previous?.markdownSources !== text?.markdownSources) {
      htmlSources = normalizeDiscTextHtmlSources(text?.htmlSources, text?.markdownSources)
    }
    previous = text
    previousAppId = appId
    return { values, titleValue: text?.titleValue ?? '', htmlSources }
  }
}
