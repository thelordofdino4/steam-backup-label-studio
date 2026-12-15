import type { ReactNode, Ref, RefCallback } from 'react'
import {
  BACKGROUND_SCALE_MAX,
  BACKGROUND_SCALE_MIN,
} from '../../../image/backgroundImage'
import { getDiscPresetScaleControlRange } from '../../../editor/discPresetScaleControlRange'
import {
  canTuneBackgroundArtworkSource,
  NO_BACKGROUND_ARTWORK_SOURCE,
  type ActiveBackgroundArtworkSource,
  type BackgroundArtworkSource,
  type PersistedBackgroundArtworkSource,
  resolveActiveBackgroundArtworkSource,
} from '../../../image/backgroundArtworkSource'
import { getProjectImageAssetStatus } from '../../../project/projectAssetStatus'
import type { ProjectImageAssetProvenance } from '../../../project/projectTypes'
import { EditorRangeField } from '../../editor/EditorRangeField'
import { LocalFileArtworkControls } from './LocalFileArtworkControls'
import { LocalScreenshotControls } from './LocalScreenshotControls'
import { SteamArtworkControls } from './SteamArtworkControls'
import type { ArtworkPanelProps } from './types'

type BackgroundArtworkControlsProps = ArtworkPanelProps & {
  enableControlRef?: Ref<HTMLInputElement>
  localFilePanelOpen?: boolean
  localUploadControlRef?: RefCallback<HTMLInputElement | HTMLButtonElement>
  onLocalFilePanelOpenChange?: (open: boolean) => void
}
import { WebArtworkCandidateControls } from './WebArtworkCandidateControls'

const BACKGROUND_SOURCE_LABELS: Record<ActiveBackgroundArtworkSource, string> = {
  'steam-artwork': 'Imported Steam artwork',
  'web-artwork': 'Web artwork',
  'local-steam-screenshot': 'Local Steam screenshot',
  'local-file': 'Local file',
  none: 'No source',
}

function getPersistedBackgroundArtworkSource(
  imageSource: ProjectImageAssetProvenance | null,
): PersistedBackgroundArtworkSource | null {
  if (!imageSource) return null

  switch (imageSource.source) {
    case 'steam-artwork':
    case 'web-artwork':
    case 'local-steam-screenshot':
      return imageSource.source
    case 'uploaded':
    case 'embedded':
      return imageSource.source
    default:
      return null
  }
}

function BackgroundArtworkFineTuneControls({
  source,
  idPrefix,
  sectionLabel,
  backgroundArtworkSource,
  backgroundScale,
  backgroundOffset,
  backgroundOffsetSliderRanges,
  handleBackgroundScaleChange,
  backgroundRangeGesture,
  handleBackgroundOffsetChange,
  backgroundImageUrl,
  handleResetBackground,
  canFitBackgroundToSteamBannerOpenArea,
  backgroundFitButtonLabel,
  handleFitBackgroundToSteamBannerOpenArea,
}: Pick<
  ArtworkPanelProps,
  | 'backgroundScale'
  | 'backgroundOffset'
  | 'backgroundOffsetSliderRanges'
  | 'handleBackgroundScaleChange'
  | 'backgroundRangeGesture'
  | 'handleBackgroundOffsetChange'
  | 'backgroundImageUrl'
  | 'handleResetBackground'
  | 'canFitBackgroundToSteamBannerOpenArea'
  | 'backgroundFitButtonLabel'
  | 'handleFitBackgroundToSteamBannerOpenArea'
> & {
  backgroundArtworkSource: ActiveBackgroundArtworkSource
  source: BackgroundArtworkSource
  idPrefix: string
  sectionLabel: string
}) {
  const hasBackgroundImage = Boolean(backgroundImageUrl)
  const canTune = canTuneBackgroundArtworkSource(
    backgroundArtworkSource,
    source,
    hasBackgroundImage,
  )
  const activeSourceLabel = BACKGROUND_SOURCE_LABELS[backgroundArtworkSource]
  const backgroundScaleControlRange = getDiscPresetScaleControlRange({
    currentScale: backgroundScale,
    nominalMin: BACKGROUND_SCALE_MIN,
    nominalMax: BACKGROUND_SCALE_MAX,
  })
  const statusMessage = !hasBackgroundImage
    ? `Choose ${sectionLabel.toLowerCase()} to unlock scale, X/Y position, fit, and reset controls here.`
    : canTune
      ? `These controls adjust the current background from ${sectionLabel.toLowerCase()}.`
      : `Inactive while ${activeSourceLabel.toLowerCase()} controls the current background. Choose ${sectionLabel.toLowerCase()} to enable these controls.`

  const pointerGesture = (kind: 'scale' | 'x' | 'y') => {
    if (!backgroundRangeGesture) return undefined
    return {
      ...backgroundRangeGesture,
      update(key: string, value: number) {
        if (kind === 'scale') backgroundRangeGesture.scale(key, value)
        else backgroundRangeGesture.offset(key, kind, value)
      },
    }
  }

  return (
    <fieldset
      className="background-source-layout-controls"
      disabled={!canTune}
      aria-label={`${sectionLabel} background fine tuning controls`}
    >
      <legend>Placement</legend>
      <p className="hint">{statusMessage}</p>

      <div className="editor-control-grid">
        <EditorRangeField
          id={`${idPrefix}-background-scale`}
          label="Scale"
          min={backgroundScaleControlRange.min}
          max={backgroundScaleControlRange.max}
          step={0.01}
          value={backgroundScale}
          pointerGesture={pointerGesture('scale')}
          onInput={handleBackgroundScaleChange}
          onChange={handleBackgroundScaleChange}
        />

        <EditorRangeField
          id={`${idPrefix}-background-offset-x`}
          label="X"
          min={backgroundOffsetSliderRanges.x.min}
          max={backgroundOffsetSliderRanges.x.max}
          step={0.1}
          value={backgroundOffset.x}
          pointerGesture={pointerGesture('x')}
          onInput={(value) => handleBackgroundOffsetChange('x', value)}
          onChange={(value) => handleBackgroundOffsetChange('x', value)}
        />

        <EditorRangeField
          id={`${idPrefix}-background-offset-y`}
          label="Y"
          min={backgroundOffsetSliderRanges.y.min}
          max={backgroundOffsetSliderRanges.y.max}
          step={0.1}
          value={backgroundOffset.y}
          pointerGesture={pointerGesture('y')}
          onInput={(value) => handleBackgroundOffsetChange('y', value)}
          onChange={(value) => handleBackgroundOffsetChange('y', value)}
        />
      </div>

      <button
        className="secondary-button"
        type="button"
        disabled={!canFitBackgroundToSteamBannerOpenArea}
        onClick={handleFitBackgroundToSteamBannerOpenArea}
      >
        {backgroundFitButtonLabel}
      </button>

      <button
        className="secondary-button"
        type="button"
        onClick={handleResetBackground}
      >
        Reset background
      </button>
    </fieldset>
  )
}

export function BackgroundArtworkControls(props: BackgroundArtworkControlsProps) {
  const {
    isBackgroundArtworkEnabled,
    handleBackgroundArtworkEnabledChange,
    backgroundImageUrl,
    backgroundImageSource,
    selectedArtworkId,
    selectedSteamGame,
    webArtworkDiscovery,
    localSteamScreenshots,
    enableControlRef,
    localFilePanelOpen,
    localUploadControlRef,
    onLocalFilePanelOpenChange,
  } = props
  const backgroundStatus = getProjectImageAssetStatus({
    imageDataUrl: backgroundImageUrl,
    provenance: backgroundImageSource,
    fallbackLabel: 'No background image selected',
  })
  const backgroundArtworkSource = resolveActiveBackgroundArtworkSource({
    backgroundImageUrl,
    persistedSource: getPersistedBackgroundArtworkSource(backgroundImageSource),
    selectedArtworkId,
    steamArtwork: selectedSteamGame?.artwork ?? [],
    webArtworkCandidates: webArtworkDiscovery.candidates,
    localSteamScreenshots,
  })
  // A blank project can retain an enabled preference without an image.
  // Keep the checkbox focusable for guided setup while visibility is unavailable.
  const hasBackground = backgroundArtworkSource !== NO_BACKGROUND_ARTWORK_SOURCE
  const renderFineTuneControls = (
    source: BackgroundArtworkSource,
    idPrefix: string,
    sectionLabel: string,
  ): ReactNode => !isBackgroundArtworkEnabled ? null : (
    <BackgroundArtworkFineTuneControls
      {...props}
      backgroundArtworkSource={backgroundArtworkSource}
      source={source}
      idPrefix={idPrefix}
      sectionLabel={sectionLabel}
    />
  )

  return (
    <div className="logo-asset-card artwork-feature-card">
      <label className="field-label">
        <input
          ref={enableControlRef}
          type="checkbox"
          checked={hasBackground && isBackgroundArtworkEnabled}
          aria-disabled={!hasBackground}
          aria-describedby="disc-background-status"
          onChange={(event) => {
            if (hasBackground) handleBackgroundArtworkEnabledChange(event.target.checked)
          }}
        />
        Show background image
      </label>

      <p className="hint" id="disc-background-status">
        {hasBackground ? (
          <>
            Current background: {backgroundStatus.summary}. {backgroundStatus.availabilityLabel}
            {!isBackgroundArtworkEnabled ? ' Background image is hidden from preview and export.' : ''}
          </>
        ) : 'Choose an image below to show it on the disc.'}
      </p>
      <SteamArtworkControls
        {...props}
        fineTuneControls={renderFineTuneControls(
          'steam-artwork',
          'steam-artwork',
          'Imported Steam artwork',
        )}
      />
      <WebArtworkCandidateControls
        {...props}
        fineTuneControls={renderFineTuneControls(
          'web-artwork',
          'web-artwork',
          'Web artwork',
        )}
      />
      <LocalScreenshotControls
        {...props}
        fineTuneControls={renderFineTuneControls(
          'local-steam-screenshot',
          'local-steam-screenshot',
          'Local Steam screenshot',
        )}
      />
      <LocalFileArtworkControls
        {...props}
        open={localFilePanelOpen}
        onOpenChange={onLocalFilePanelOpenChange}
        uploadControlRef={localUploadControlRef}
        fineTuneControls={renderFineTuneControls(
          'local-file',
          'local-file',
          'Local file',
        )}
      />
    </div>
  )
}
