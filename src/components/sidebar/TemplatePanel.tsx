import { useCallback, useRef } from 'react'
import type { useDiscTemplate } from '../../hooks/useDiscTemplate'
import type { DiscDimensionFieldView } from '../../templates/discDimensionEditing'
import type { DiscTemplate } from '../../types/template'
import type { SelectedDiscTemplateId } from '../../project/projectTypes'
import type { CustomDiscDimensionKey } from '../../templates/discTemplateStateModel'
import { EditorPanel } from '../editor/EditorPanel'
import {
  useRegisteredWorkflowNavigationControl,
} from '../editor/applicationWorkflowNavigation'

type TemplatePanelProps = {
  selectedDiscTemplateId: SelectedDiscTemplateId
  selectedDiscTemplate: DiscTemplate
  isCustomDiscTemplate: boolean
  geometryReview: ReturnType<typeof useDiscTemplate>['geometryReview']
  restorePreviousLayout?: () => void
  customDimensionFields: readonly DiscDimensionFieldView[]
  discTemplateOptions: DiscTemplate[]
  handleTemplateChange: (templateId: SelectedDiscTemplateId) => void
  handleCustomDimensionChange: (dimensionKey: CustomDiscDimensionKey, rawValue: string) => void
}

export function TemplatePanel({
  selectedDiscTemplateId,
  selectedDiscTemplate,
  isCustomDiscTemplate,
  geometryReview,
  restorePreviousLayout,
  customDimensionFields,
  discTemplateOptions,
  handleTemplateChange,
  handleCustomDimensionChange,
}: TemplatePanelProps) {
  const { detailsRef, controlRef } =
    useRegisteredWorkflowNavigationControl<HTMLSelectElement>({
      workflowId: 'workflow.disc-template',
      ownerId: 'owner.disc-template',
      controlId: 'control.disc-template.selector',
    })

  const displayedTemplate = geometryReview?.template ?? selectedDiscTemplate
  const showCustomFields = isCustomDiscTemplate && (!geometryReview || geometryReview.variant === 'custom')
  const selector = useRef<HTMLSelectElement | null>(null)
  const registerSelector = useCallback((node: HTMLSelectElement | null) => {
    selector.current = node
    controlRef(node)
  }, [controlRef])
  const editOrigin = useRef<HTMLInputElement | HTMLSelectElement | null>(null)
  function finishReview(action: () => void) {
    action()
    const origin = editOrigin.current
    if (origin?.isConnected) origin.focus()
    else selector.current?.focus()
  }

  return (
    <EditorPanel detailsRef={detailsRef} title="Template">
        <label className="field-label" htmlFor="disc-template">
          Disc type
        </label>
        <select
          ref={registerSelector}
          id="disc-template"
          value={geometryReview?.variant ?? selectedDiscTemplateId}
          onChange={(event) => {
            editOrigin.current = event.currentTarget
            handleTemplateChange(event.target.value as SelectedDiscTemplateId)
          }}
        >
          {discTemplateOptions.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
            </option>
          ))}
          <option value="custom">Custom dimensions</option>
        </select>

        {showCustomFields ? (
          <div className="custom-dimension-grid">
            {customDimensionFields.map(field => (
              <div className="custom-dimension-row" key={field.key}>
                <label id={field.inputId + '-label'} htmlFor={field.inputId}>{field.label}</label>
                <input
                  id={field.inputId}
                  type="text"
                  inputMode="decimal"
                  aria-labelledby={field.inputId + '-label ' + field.inputId + '-unit'}
                  value={field.value}
                  aria-invalid={field.messages.length > 0 || undefined}
                  aria-describedby={field.messages.length ? field.errorId : undefined}
                  onChange={event => {
                    editOrigin.current = event.currentTarget
                    handleCustomDimensionChange(field.key, event.target.value)
                  }}
                />
                <span id={field.inputId + '-unit'} className="custom-dimension-unit">mm</span>
                <span id={field.errorId} className="hint custom-dimension-error" aria-live="polite">
                  {field.messages.join(' ')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <dl className="template-metrics" aria-label={geometryReview ? 'Proposed disc dimensions' : 'Disc dimensions'}>
            <div>
              <dt>Outer diameter</dt>
              <dd>{displayedTemplate.outerDiameterMm} mm</dd>
            </div>
            <div>
              <dt>Physical center hole</dt>
              <dd>{displayedTemplate.physicalCenterHoleDiameterMm} mm</dd>
            </div>
            <div>
              <dt>Inner print boundary</dt>
              <dd>{displayedTemplate.innerHoleDiameterMm} mm</dd>
            </div>
            <div>
              <dt>Outer print boundary</dt>
              <dd>{displayedTemplate.printableDiameterMm} mm</dd>
            </div>
            <div>
              <dt>Safe zone</dt>
              <dd>{displayedTemplate.safeDiameterMm} mm</dd>
            </div>
          </dl>
        )}

        {geometryReview && (
          <section aria-label="Review disc placement changes" aria-live="polite">
            <h3>Review placement changes</h3>
            <p>{geometryReview.template.name} will move these placements to fit the new printable area.</p>
            <ul>{geometryReview.moved.map((label, index) => <li key={index}>{label}</li>)}</ul>
            <div className="template-review-actions">
              <button className="secondary-button" type="button" onClick={() => finishReview(geometryReview.apply)}>Apply</button>
              <button className="secondary-button" type="button" onClick={() => finishReview(geometryReview.cancel)}>Cancel</button>
            </div>
          </section>
        )}
        {!geometryReview && restorePreviousLayout && (
          <button className="secondary-button" type="button" onClick={() => finishReview(restorePreviousLayout)}>Restore previous layout</button>
        )}

        {displayedTemplate.geometryNote && (
          <p className="hint">{displayedTemplate.geometryNote}</p>
        )}
    </EditorPanel>
  )
}
