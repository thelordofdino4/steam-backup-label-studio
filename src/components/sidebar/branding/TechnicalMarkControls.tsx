import { DiscMarkSuggestions } from './DiscMarkSuggestions'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { getTechnicalMarkLayoutSliderRanges } from '../../../layout/discElementSafeZone'
import {
  TECHNICAL_MARK_OPTIONS,
  getEnabledTechnicalMarkValues,
  getProjectTechnicalMarkAssetEntries,
  getTechnicalMarkLabel,
  getTechnicalMarkValuesForRemember,
  isDiscTechnicalMarkGroupEnabled,
} from '../../../project/projectTechnicalMarks'
import type {
  ProjectTechnicalMarkAsset,
  TechnicalMarkSource,
  TechnicalMarkValue,
} from '../../../project/projectTypes'
import { RepeatedVisualElementCard } from '../RepeatedVisualElementCard'
import { PlusIcon } from '../PanelIcons'
import { EditorMarkImageSourceControls } from '../../editor/EditorMarkImageSourceControls'
import { EditorStackedRangeField } from '../../editor/EditorRangeField'
import { formatLogoSize } from './helpers'
import type { BrandingPanelProps } from './types'

type TechnicalMarkSetupControlsProps = Pick<
  BrandingPanelProps,
  | 'projectTechnicalMarks'
  | 'handleTechnicalMarkGroupVisibility'
  | 'handleTechnicalMarkToggle'
  | 'handleTechnicalMarkUpload'
  | 'handleTechnicalMarkSourceChange'
  | 'handleTechnicalMarkLayoutChange'
  | 'handleTechnicalMarkLabelChange'
  | 'handleClearTechnicalMarkImage'
  | 'handleAddTechnicalMarkAsset'
  | 'handleRemoveTechnicalMarkAsset'
> & {
  discGuideTargets?: boolean
  renderLayoutControls?: (
    value: TechnicalMarkValue,
    label: string,
    asset: ProjectTechnicalMarkAsset,
    assetId?: string | null,
  ) => ReactNode
  idPrefix?: string
}

function AddTechnicalMarkAssetButton({
  id,
  label,
  onClick,
}: {
  id?: string
  label: string
  onClick: () => void
}) {
  return (
    <button
      className="secondary-button icon-text-button spacing-top"
      type="button"
      id={id}
      onClick={onClick}
    >
      <PlusIcon />
      <span>Add another {label.toLowerCase()} technical mark</span>
    </button>
  )
}

export function TechnicalMarkSetupControls({
  projectTechnicalMarks,
  handleTechnicalMarkToggle,
  handleTechnicalMarkGroupVisibility,
  handleTechnicalMarkUpload,
  handleTechnicalMarkSourceChange,
  handleTechnicalMarkLayoutChange,
  handleTechnicalMarkLabelChange,
  handleClearTechnicalMarkImage,
  handleAddTechnicalMarkAsset,
  handleRemoveTechnicalMarkAsset,
  renderLayoutControls,
  discGuideTargets,
  idPrefix,
}: TechnicalMarkSetupControlsProps) {
  const fieldId = (id: string) => idPrefix ? `${idPrefix}-${id}` : id
  const [rememberedValues, setRememberedValues] = useState<TechnicalMarkValue[]>([])
  const enabledValues = getEnabledTechnicalMarkValues(projectTechnicalMarks)
  const isEnabled = discGuideTargets ? isDiscTechnicalMarkGroupEnabled(projectTechnicalMarks) : enabledValues.length > 0
  const currentLabel = enabledValues.length > 0 ? enabledValues.map(getTechnicalMarkLabel).join(', ') : 'None selected'

  const toggleEnabled = (enabled: boolean) => {
    if (handleTechnicalMarkGroupVisibility) {
      handleTechnicalMarkGroupVisibility(enabled)
      return
    }
    if (enabled) {
      // Case placement sources retain their existing initial choice.
      const valuesToRestore: TechnicalMarkValue[] = projectTechnicalMarks.values.length ? projectTechnicalMarks.values
        : rememberedValues.length ? rememberedValues : ['audio']
      valuesToRestore.forEach((value) => projectTechnicalMarks.values.includes(value) ? handleTechnicalMarkLayoutChange(value, 'enabled', true) : handleTechnicalMarkToggle(value, true))
      return
    }
    setRememberedValues(getTechnicalMarkValuesForRemember(projectTechnicalMarks))
    projectTechnicalMarks.values.forEach((value) => {
      getProjectTechnicalMarkAssetEntries(projectTechnicalMarks, value)
        .forEach(({ assetId }) =>
          handleTechnicalMarkLayoutChange(value, 'enabled', false, assetId))
    })
  }

  return (
    <div>
      <label className="field-label"><input id={discGuideTargets ? 'disc-technical-enable' : undefined} type="checkbox" checked={isEnabled} onChange={(event) => toggleEnabled(event.target.checked)} /> Show technical marks</label>
      {!isEnabled ? null : (
        <>
          <div className="platform-mark-selection-group spacing-top">
            <span className="field-label">Technical mark types</span>
            <div className="disc-mark-checkbox-list">
              {TECHNICAL_MARK_OPTIONS.map((option) => (
                <label key={option.value} className="field-label"><input id={discGuideTargets ? 'disc-technical-enable-' + option.value : undefined} type="checkbox" checked={enabledValues.includes(option.value)} onChange={(event) => handleTechnicalMarkToggle(option.value, event.target.checked)} /> {option.label}</label>
              ))}
            </div>
          </div>
          <p className="hint">Current technical marks: {currentLabel}. Each selected technical mark has its own image and layout.</p>
          {discGuideTargets && (
            <p className="hint">Unchecking a type removes its cards. To keep them, hide the group or individual cards.</p>
          )}
          {projectTechnicalMarks.values.flatMap((value) => {
            const label = getTechnicalMarkLabel(value)
            const entries = getProjectTechnicalMarkAssetEntries(
              projectTechnicalMarks,
              value,
            )

            const cards = entries.map((entry, entryIndex) => {
            const { asset, assetId } = entry
            const elementId = assetId ?? value
            const isCustomTechnicalMarkSource = asset.source === 'custom'
            const title = entry.isPrimary
              ? `${label} technical mark`
              : `${label} technical mark ${entry.index + 1}`
            const summary = [
              asset.layout.enabled ? 'shown' : 'hidden',
              isCustomTechnicalMarkSource && asset.customImageDataUrl
                ? 'custom image'
                : 'built-in default',
              `scale ${asset.layout.scale.toFixed(2)}`,
            ].join(' · ')
            return (
              <RepeatedVisualElementCard
                key={elementId}
                title={title}
                label={asset.label}
                labelInputId={fieldId(`technical-mark-label-${elementId}`)}
                enabled={asset.layout.enabled}
                enableLabel={`Show ${title.toLowerCase()}`}
                summary={summary}
                deleteLabel={entry.isPrimary
                  ? `Remove ${label.toLowerCase()} technical mark`
                  : `Delete ${title.toLowerCase()}`}
                onEnabledChange={(enabled) =>
                  handleTechnicalMarkLayoutChange(value, 'enabled', enabled, assetId)}
                onLabelChange={(nextLabel) =>
                  handleTechnicalMarkLabelChange(value, nextLabel, assetId)}
                onDelete={() => {
                  if (entry.isPrimary || !assetId) {
                    handleTechnicalMarkToggle(value, false)
                    return
                  }

                  handleRemoveTechnicalMarkAsset(value, assetId)
                }}
              >
                {discGuideTargets && (
                  <DiscMarkSuggestions
                    value={value}
                    title={title}
                    category={label}
                    custom={isCustomTechnicalMarkSource && !!asset.customImageDataUrl}
                    onLabelChange={(name) => handleTechnicalMarkLabelChange(value, name, assetId)}
                  />
                )}
                <EditorMarkImageSourceControls
                  idPrefix={idPrefix}
                  source={asset.source}
                  sourceLabel="Mark source"
                  sourceSelectId={`technical-mark-source-${elementId}`}
                  builtInHint="Using the built-in mark."
                  customImageLabel="Custom technical image"
                  customImageDataUrl={asset.customImageDataUrl}
                  customImageSize={asset.customImageSize}
                  customActiveLabel={`Custom ${label} mark active`}
                  uploadId={`technical-mark-upload-${elementId}`}
                  uploadButtonLabel={`Choose custom ${label}`}
                  emptyCustomHint={`No custom ${label.toLowerCase()} technical image is selected yet. The built-in technical mark remains visible until you upload an image.`}
                  clearCustomLabel={`Clear custom ${label}`}
                  formatSize={formatLogoSize}
                  onSourceChange={(source) =>
                    handleTechnicalMarkSourceChange(
                      value,
                      source as TechnicalMarkSource,
                      assetId,
                    )}
                  onUpload={(event) =>
                    handleTechnicalMarkUpload(value, event, assetId)}
                  onClearCustomImage={() =>
                    handleClearTechnicalMarkImage(value, assetId)}
                >
                  {renderLayoutControls?.(value, label, asset, assetId)}
                  {!discGuideTargets && entryIndex === entries.length - 1 ? (
                    <AddTechnicalMarkAssetButton
                      label={label}
                      onClick={() => handleAddTechnicalMarkAsset(value)}
                    />
                  ) : null}
                </EditorMarkImageSourceControls>
              </RepeatedVisualElementCard>
            )
            })
            if (discGuideTargets) {
              cards.push(
                <AddTechnicalMarkAssetButton
                  key={'add-' + value}
                  id={'disc-technical-add-' + value}
                  label={label}
                  onClick={() => handleAddTechnicalMarkAsset(value)}
                />,
              )
            }
            return cards
          })}
        </>
      )}
    </div>
  )
}

export function TechnicalMarkControls({
  projectTechnicalMarks,
  selectedDiscTemplate,
  handleTechnicalMarkLayoutChange,
  handleResetTechnicalMarkLayout,
  technicalMarkRangeGesture,
  ...props
}: Pick<
  BrandingPanelProps,
  | 'projectTechnicalMarks'
  | 'selectedDiscTemplate'
  | 'technicalMarkRangeGesture'
  | 'handleTechnicalMarkGroupVisibility'
  | 'handleTechnicalMarkToggle'
  | 'handleTechnicalMarkUpload'
  | 'handleTechnicalMarkSourceChange'
  | 'handleTechnicalMarkLayoutChange'
  | 'handleTechnicalMarkLabelChange'
  | 'handleClearTechnicalMarkImage'
  | 'handleResetTechnicalMarkLayout'
  | 'handleAddTechnicalMarkAsset'
  | 'handleRemoveTechnicalMarkAsset'
>) {
  return (
    <TechnicalMarkSetupControls
      {...props}
      discGuideTargets
      projectTechnicalMarks={projectTechnicalMarks}
      handleTechnicalMarkLayoutChange={handleTechnicalMarkLayoutChange}
      renderLayoutControls={(value, label, asset, assetId) => {
        const sliderRanges = getTechnicalMarkLayoutSliderRanges(
          { ...asset, value },
          selectedDiscTemplate,
        )
        const elementId = assetId ?? value

        return (
          <>
            <EditorStackedRangeField
              id={`technical-mark-scale-${elementId}`}
              pointerGesture={technicalMarkRangeGesture?.(value, 'scale', assetId)}
              label="Scale"
              min={0.25}
              max={2}
              step={0.01}
              value={asset.layout.scale}
              onInput={(nextValue) =>
                handleTechnicalMarkLayoutChange(
                  value,
                  'scale',
                  nextValue,
                  assetId,
                )}
              onChange={(nextValue) =>
                handleTechnicalMarkLayoutChange(
                  value,
                  'scale',
                  nextValue,
                  assetId,
                )}
            />
            <EditorStackedRangeField
              id={`technical-mark-x-${elementId}`}
              pointerGesture={technicalMarkRangeGesture?.(value, 'x', assetId)}
              label="X position"
              min={sliderRanges.x.min}
              max={sliderRanges.x.max}
              step={0.1}
              value={asset.layout.x}
              onInput={(nextValue) =>
                handleTechnicalMarkLayoutChange(value, 'x', nextValue, assetId)}
              onChange={(nextValue) =>
                handleTechnicalMarkLayoutChange(value, 'x', nextValue, assetId)}
            />
            <EditorStackedRangeField
              id={`technical-mark-y-${elementId}`}
              pointerGesture={technicalMarkRangeGesture?.(value, 'y', assetId)}
              label="Y position"
              min={sliderRanges.y.min}
              max={sliderRanges.y.max}
              step={0.1}
              value={asset.layout.y}
              onInput={(nextValue) =>
                handleTechnicalMarkLayoutChange(value, 'y', nextValue, assetId)}
              onChange={(nextValue) =>
                handleTechnicalMarkLayoutChange(value, 'y', nextValue, assetId)}
            />
            <button className="secondary-button" type="button" onClick={() => handleResetTechnicalMarkLayout(value, assetId)}>Reset {label} layout</button>
          </>
        )
      }}
    />
  )
}
