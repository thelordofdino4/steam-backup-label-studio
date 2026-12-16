import { useCallback, useMemo } from 'react'
import type { LogoCandidateDiscoverySlot } from '../../hooks/useLogoAssetDiscovery'
import type { LogoAssetKind } from '../../editor/logoAsset'
import type { RemoteLogoCandidate } from '../../steam/steamLogoCandidates'
import { ImageCandidatePreviewPicker } from '../sidebar/ImageCandidatePicker'
import { createEditorWebArtworkPickerItems } from './editorImageSourcePickerItems'

function formatCandidateSourceStatus(
  discovery: LogoCandidateDiscoverySlot,
) {
  if (discovery.sourceStatuses.length === 0) return null

  return (
    <div className="logo-candidate-source-status-list">
      {discovery.sourceStatuses.map((sourceStatus) => (
        <p
          className="hint logo-candidate-source-status"
          key={`${sourceStatus.source}-${sourceStatus.label}`}
        >
          <strong>{sourceStatus.label}:</strong>{' '}
          {sourceStatus.status === 'searched'
            ? `${sourceStatus.candidateCount ?? 0} candidate${sourceStatus.candidateCount === 1 ? '' : 's'}`
            : sourceStatus.status === 'unavailable'
              ? 'not available'
              : 'blocked or unavailable'}
          {sourceStatus.detail ? ` · ${sourceStatus.detail}` : ''}
        </p>
      ))}
    </div>
  )
}

export function EditorLogoCandidateControls({
  logoKey,
  label,
  discovery,
  helpText = 'Searches Steam fallback pages and best-effort official-site HTML/CSS for logo candidates. Manual upload remains the reliable fallback.',
  selectLabel,
  handleFindLogoCandidates,
  handleApplyLogoCandidate,
}: {
  logoKey: LogoAssetKind
  label: string
  discovery: LogoCandidateDiscoverySlot
  helpText?: string
  selectLabel?: string
  handleFindLogoCandidates: (logoKey: LogoAssetKind) => void | Promise<void>
  handleApplyLogoCandidate: (
    candidate: RemoteLogoCandidate,
  ) => void | Promise<void>
}) {
  const pickerItems = useMemo(
    () => createEditorWebArtworkPickerItems(discovery.candidates, null, 'logo'),
    [discovery.candidates],
  )
  const selectLogoCandidate = useCallback((itemId: string) => {
    const candidate = discovery.candidates.find(
      (currentCandidate) => currentCandidate.id === itemId,
    )

    if (candidate) return handleApplyLogoCandidate(candidate)
  }, [discovery.candidates, handleApplyLogoCandidate])

  return (
    <div className="logo-candidate-discovery">
      <button
        className="secondary-button"
        type="button"
        disabled={discovery.isLoading || discovery.isApplying}
        onClick={() => handleFindLogoCandidates(logoKey)}
      >
        {discovery.isLoading
          ? 'Finding logo candidates...'
          : 'Find logo candidates'}
      </button>

      <p className="hint">{helpText}</p>

      {discovery.error ? (
        <p className="hint logo-candidate-error">{discovery.error}</p>
      ) : null}
      {formatCandidateSourceStatus(discovery)}

      {!discovery.isLoading &&
      discovery.lastSearchedLabel &&
      discovery.candidates.length === 0 &&
      !discovery.error ? (
        <p className="hint">
          No logo candidates found for {discovery.lastSearchedLabel}. Manual
          upload is still available.
        </p>
      ) : null}

      {discovery.candidates.length > 0 ? (
        <ImageCandidatePreviewPicker
          ariaLabel={`${label} logo candidate previews`}
          title={`${label} Logo Candidates`}
          items={pickerItems}
          disabled={discovery.isApplying}
          selectLabel={selectLabel ?? `Use as ${label.toLowerCase()} logo`}
          onSelect={selectLogoCandidate}
        />
      ) : null}
    </div>
  )
}
