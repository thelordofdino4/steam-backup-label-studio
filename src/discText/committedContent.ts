import type { DiscTemplate } from '../types/template.ts'
import { DISC_TEXT_KEYS, normalizeDiscTextLayout, type DiscTextLayout, type DiscTextLayoutSettings, type SteamLogoPlacement, normalizeDiscTextSettings, normalizeDiscTextHtmlSources, normalizeDiscTextValues, type DiscTextSettings, type DiscTextHtmlSources, type DiscTextValues } from './index.ts'
import { normalizeDiscTextStyles, type DiscTextStyleSettings } from './styles.ts'
import { readCommittedDiscTextValueSources, type DiscTextValueSources } from '../project/metadataDiscText.ts'
import { createDefaultProjectMetadata } from '../project/projectMetadata.ts'
import type { ProjectMetadata, SavedDiscProject } from '../project/projectTypes.ts'

const defaultMetadata = createDefaultProjectMetadata()

type TextRecord = SavedDiscProject['discText']

/** The accepted records are immutable. Reuse each display projection when
 * another field changes, including when a geometry edit creates a new head. */
export function createDiscTextContentSelector() {
  let previous: TextRecord
  let previousAppId: number | undefined
  let values: DiscTextValues
  let styles: DiscTextStyleSettings
  let htmlSources: DiscTextHtmlSources
  let settings: DiscTextSettings
  let valueSources: DiscTextValueSources
  let previousMetadata: ProjectMetadata | undefined
  return (text: TextRecord, appId?: number, metadata = defaultMetadata) => {
    if (!settings || previous?.settings !== text?.settings) settings = normalizeDiscTextSettings(text?.settings)
    if (!values || previous?.values !== text?.values || previousAppId !== appId) {
      values = normalizeDiscTextValues(text?.values, appId)
    }
    if (!htmlSources || previous?.htmlSources !== text?.htmlSources || previous?.markdownSources !== text?.markdownSources) {
      htmlSources = normalizeDiscTextHtmlSources(text?.htmlSources, text?.markdownSources)
    }
    if (!styles || previous?.styles !== text?.styles) styles = normalizeDiscTextStyles(text?.styles)
    const inferenceInputsChanged = previousMetadata !== metadata || previousAppId !== appId ||
      previous?.values !== text?.values || previous?.titleValue !== text?.titleValue
    if (!valueSources || previous?.valueSources !== text?.valueSources ||
        (valueSources !== previous?.valueSources && inferenceInputsChanged)) {
      valueSources = readCommittedDiscTextValueSources(text?.valueSources, values, metadata, text?.titleValue)
    }
    previousMetadata = metadata
    previous = text
    previousAppId = appId
    return { settings, valueSources, values, titleValue: text?.titleValue ?? '', htmlSources, styles }
  }
}

function isCompleteTextLayout(layout: Partial<DiscTextLayout> | undefined): layout is DiscTextLayout {
  return !!layout && [layout.x, layout.y, layout.width, layout.scale, layout.fontSizePt, layout.arcDegrees]
    .every(Number.isFinite) &&
    (layout.align === 'left' || layout.align === 'center' || layout.align === 'right') &&
    (layout.mode === 'straight' || layout.mode === 'curved') &&
    (layout.arcSide === 'top' || layout.arcSide === 'bottom') &&
    typeof layout.avoidVisualElements === 'boolean'
}

export function readCommittedDiscTextLayout(
  layout: NonNullable<TextRecord>['layout'], placement: SteamLogoPlacement, template: DiscTemplate,
): DiscTextLayoutSettings {
  if (layout && DISC_TEXT_KEYS.every(key => isCompleteTextLayout(layout[key]))) return layout as DiscTextLayoutSettings
  return normalizeDiscTextLayout(layout, placement, template)
}
