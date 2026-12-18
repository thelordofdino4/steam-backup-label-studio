import { useLayoutEffect, useRef } from 'react'
import { ARCHIVE_HOME, archivePayload, archiveVisibilityChange, DEFAULT_ARCHIVE_CODE } from '../../caseInsert/archiveCode'
import type { CaseInsertNavigationSurfaceId } from '../../caseInsert/templateSurfaces'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import type { CaseArchiveCode, CaseArchiveCodeStyle } from '../../project/projectTypes'
import { EditorFeaturePanel } from '../editor/EditorPanel'
import { EditorStackedRangeField } from '../editor/EditorRangeField'
import { OptionalFeatureSection } from '../editor/OptionalFeatureSection'
import { revealSidebarControl } from '../editor/revealSidebarControl'

type Props = {
  code?: CaseArchiveCode
  steamAppId: string
  surface: CaseInsertNavigationSurfaceId
  onPlace: () => void
  actions: Pick<CaseInsertTemplateEditorActions, 'changeArchiveCode' | 'archiveRangeGesture'>
}

export function CaseArchiveCodeControls({
  code = DEFAULT_ARCHIVE_CODE, steamAppId, surface, onPlace,
  actions: { changeArchiveCode: change, archiveRangeGesture },
}: Props) {
  const payload = archivePayload(code, steamAppId)
  const placing = useRef(false)
  useLayoutEffect(() => {
    if (placing.current && surface === 'back') revealSidebarControl('case-archive-x')
    placing.current = false
  }, [surface])

  return (
    <EditorFeaturePanel title="Archive code" variant="branding">
      <OptionalFeatureSection
        className="logo-asset-card"
        enabled={code.mode !== 'off'}
        enableLabel="Show archive code"
        onEnabledChange={enabled => change(archiveVisibilityChange(code, enabled))}
      >
        <label className="field-label spacing-top" htmlFor="case-archive-style">Code style</label>
        <select id="case-archive-style" value={code.mode}
          onChange={event => change({ mode: event.target.value as CaseArchiveCodeStyle })}>
          <option value="qr">QR Code</option>
          <option value="scanner">Scanner Code</option>
        </select>
        {code.mode === 'scanner' && <>
          <label className="field-label spacing-top" htmlFor="case-archive-source">Code source</label>
          <select id="case-archive-source" value={code.source}
            onChange={event => change({ source: event.target.value as CaseArchiveCode['source'] })}>
            <option value="steam">Steam App ID</option>
            <option value="archive">Archive ID</option>
          </select>
          {code.source === 'archive' && <>
            <label className="field-label spacing-top" htmlFor="case-archive-id">Archive ID</label>
            <input type="text" id="case-archive-id" value={code.archiveId} spellCheck={false}
              aria-describedby="case-archive-result" aria-invalid={Boolean(payload?.warning)}
              onChange={event => change({ archiveId: event.target.value })} />
          </>}
        </>}
        <p className="hint">
          Back Panel only.{code.mode === 'scanner' && ' Scanner Code uses Code 128 for personal archives, not retail UPC/EAN.'}
        </p>
        {payload && (
          <p className="hint" id="case-archive-result" role="status" style={{ overflowWrap: 'anywhere' }}>
            {payload.warning ? 'Will not print. ' + payload.warning : 'Scans to ' + payload.value}
          </p>
        )}
        {surface === 'back' ? <>
          {(['x', 'y'] as const).map(axis => (
            <EditorStackedRangeField key={axis} id={'case-archive-' + axis}
              label={axis.toUpperCase() + ' position'} unit="%" min={0} max={100} step={0.1}
              value={code[axis]} pointerGesture={archiveRangeGesture(axis)}
              onChange={value => change({ [axis]: value })} />
          ))}
          <button type="button" className="secondary-button" onClick={() => change(ARCHIVE_HOME)}>
            Reset archive code layout
          </button>
        </> : (
          <button type="button" className="secondary-button" onClick={() => {
            placing.current = true
            onPlace()
          }}>Place on Back</button>
        )}
      </OptionalFeatureSection>
    </EditorFeaturePanel>
  )
}
