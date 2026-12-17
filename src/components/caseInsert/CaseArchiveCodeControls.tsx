import { useLayoutEffect, useRef } from 'react'
import { ARCHIVE_HOME, archivePayload, DEFAULT_ARCHIVE_CODE } from '../../caseInsert/archiveCode'
import type { CaseInsertNavigationSurfaceId } from '../../caseInsert/templateSurfaces'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import type { CaseArchiveCode } from '../../project/projectTypes'
import { EditorFeaturePanel } from '../editor/EditorPanel'
import { EditorStackedRangeField } from '../editor/EditorRangeField'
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
    <EditorFeaturePanel title="Archive Code" variant="branding">
      <label className="field-label" htmlFor="case-archive-style">Archive code style</label>
      <select id="case-archive-style" value={code.mode}
        onChange={event => change({ mode: event.target.value as CaseArchiveCode['mode'] })}>
        <option value="off">Off</option>
        <option value="qr">QR Code</option>
        <option value="scanner">Scanner Code</option>
      </select>
      {payload && <>
        <p className="hint">Back Panel only. For personal archives, never for retail UPC/EAN use.</p>
        {code.mode === 'scanner' && <>
          <label className="field-label" htmlFor="case-archive-source">Code 128 source</label>
          <select id="case-archive-source" value={code.source}
            onChange={event => change({ source: event.target.value as CaseArchiveCode['source'] })}>
            <option value="steam">Steam App ID</option>
            <option value="archive">Archive ID</option>
          </select>
          {code.source === 'archive' && <>
            <label className="field-label spacing-top" htmlFor="case-archive-id">Archive ID</label>
            <input type="text" id="case-archive-id" value={code.archiveId} spellCheck={false}
              aria-describedby="case-archive-result" aria-invalid={Boolean(payload.warning)}
              onChange={event => change({ archiveId: event.target.value })} />
          </>}
        </>}
        <p className="hint" id="case-archive-result" role="status" style={{ overflowWrap: 'anywhere' }}>
          {payload.warning ? 'Will not print. ' + payload.warning : 'Scans to ' + payload.value}
        </p>
        {surface === 'back' ? <>
          {(['x', 'y'] as const).map(axis => (
            <EditorStackedRangeField key={axis} id={'case-archive-' + axis}
              label={'Archive ' + axis.toUpperCase()} unit="%" min={0} max={100} step={0.1}
              value={code[axis]} pointerGesture={archiveRangeGesture(axis)}
              onChange={value => change({ [axis]: value })} />
          ))}
          <button type="button" className="secondary-button" onClick={() => change(ARCHIVE_HOME)}>
            Reset archive position
          </button>
        </> : (
          <button type="button" className="secondary-button" onClick={() => {
            placing.current = true
            onPlace()
          }}>Place on Back</button>
        )}
      </>}
    </EditorFeaturePanel>
  )
}
