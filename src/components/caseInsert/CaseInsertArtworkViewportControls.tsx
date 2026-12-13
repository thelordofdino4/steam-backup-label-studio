import type { CaseInsertTemplatePaneId } from '../../caseInsert/templateSurfaces'
import type { ProjectCaseInsertImageSlot } from '../../project/projectTypes'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import {
  CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MAX,
  CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MIN,
} from '../../caseInsert/artworkViewportState'
import { EditorRangeField } from '../editor/EditorRangeField'

const cropFields = [
  { key: 'zoom', label: 'Crop zoom', min: CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MIN, max: CASE_INSERT_RESERVED_ARTWORK_VIEWPORT_ZOOM_MAX, step: 0.05 },
  { key: 'xPercent', label: 'Crop center X', min: 0, max: 100, step: 1 },
  { key: 'yPercent', label: 'Crop center Y', min: 0, max: 100, step: 1 },
] as const

export function CaseInsertArtworkViewportControls({ paneId, slot, uploadId, actions }: {
  paneId: CaseInsertTemplatePaneId
  slot: ProjectCaseInsertImageSlot
  uploadId: string
  actions: CaseInsertTemplateEditorActions
}) {
  const viewport = slot.reservedArtworkViewport
  if (!viewport || !slot.imageDataUrl) return null

  return (
    <fieldset className="background-source-layout-controls">
      <legend>Image framing</legend>
      <label htmlFor={`${uploadId}-fit`}>Fit within frame</label>
      <select
        id={`${uploadId}-fit`}
        value={slot.fit}
        onChange={event => {
          const fit = event.currentTarget.value
          if (fit === 'contain' || fit === 'cover' || fit === 'crop') {
            actions.handleGroupedImageSlotFitChange(paneId, 'artworkSlots', slot.id, fit)
          }
        }}
      >
        {slot.fit === 'scale' && <option value="scale" disabled>Scale</option>}
        <option value="contain">Contain</option>
        <option value="cover">Cover</option>
        <option value="crop">Crop</option>
      </select>
      {slot.fit === 'crop' && (
        <div className="editor-control-grid">
          {cropFields.map(field => (
            <EditorRangeField
              key={field.key}
              id={`${uploadId}-crop-${field.key}`}
              label={field.label}
              min={field.min}
              max={field.max}
              step={field.step}
              value={field.key === 'zoom' ? viewport.zoom : viewport.focalPosition[field.key]}
              pointerGesture={actions.getArtworkCropGesture(paneId, slot.id, field.key)}
              onChange={value => actions.handleArtworkCropChange(paneId, slot.id, field.key, value)}
            />
          ))}
        </div>
      )}
    </fieldset>
  )
}
