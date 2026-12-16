import type { RemoteLogoCandidate } from '../../steam/steamLogoCandidates'
import type { SteamArtworkAsset } from '../../steam/steamApi'
import { EditorLogoCandidateControls } from '../editor/EditorLogoCandidateControls'
import { CaseInsertImageSourceControls } from '../caseInsert/CaseInsertImageSourceControls'

function png(opaque: boolean, width = 1600, height = 900) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.fillRect(0, 0, opaque ? width : width / 2, height)
  return canvas.toDataURL()
}

export function ImageCandidateSources() {
  const url = png(true)
  const artwork: SteamArtworkAsset[] = [
    { id: 'small', label: 'Header', kind: 'header', url },
    { id: 'large', label: 'Screenshot 1920x1080', kind: 'screenshot', url },
  ]
  const candidates: RemoteLogoCandidate[] = [true, false].map(isLogo => ({
    id: isLogo ? 'studio' : 'scene',
    url, previewUrl: isLogo ? png(false) : url, sourcePageUrl: 'https://example.test/',
    label: isLogo ? 'Studio' : 'Scene', fileType: 'png', sourceKind: 'official-img',
    width: isLogo ? 960 : 1920, height: isLogo ? 480 : 1080,
    score: 0, transparencyHint: true, reasons: ['Official image'], routingReasons: [],
    contentKind: isLogo ? 'logo' : 'artwork', targetWorkflow: isLogo ? 'branding-logo' : 'artwork',
  }))
  const discovery = {
    candidates, sourceStatuses: [], isLoading: false, isApplying: false,
    error: null, inputKey: null,
  }
  const local = { id: 'local', label: 'Local shot', path: 'shot.png', folderPath: '.' }
  const record = (result: string) => { document.querySelector('output')!.textContent = result }
  const noop = () => {}

  return (
    <>
      <output />
      <CaseInsertImageSourceControls
        selectedSteamGame={{ appId: 1, title: 'Demo', developer: [], publisher: [], genres: [], categories: [], storeUrl: '', artwork }}
        title="Logo on the wall" imageCandidateTarget="screenshot"
        uploadId="custom" hasImage={false} imageSource={null}
        localSteamScreenshots={[local]} localSteamScreenshotThumbnails={{ local: png(true, 360, 800) }}
        hasCheckedLocalSteamScreenshots isLocalSteamScreenshotsLoading={false}
        onFindLocalSteamScreenshots={noop} onOpenLocalSteamScreenshotFolder={noop}
        webArtworkDiscovery={{ ...discovery, hasSearched: true }} onFindWebArtworkCandidates={noop}
        onUseSteamArtwork={item => record(item === artwork[1] ? 'Steam' : 'wrong')}
        onUseWebArtworkCandidate={item => record(item === candidates[1] ? 'Web' : 'wrong')}
        onUseLocalSteamScreenshot={item => record(item === local ? 'Local' : 'wrong')}
        onUpload={event => record(event.currentTarget.files![0].name)}
      />
      <EditorLogoCandidateControls
        label="Developer" logoKey="developer" handleFindLogoCandidates={noop}
        discovery={{ ...discovery, artworkCandidates: [], lastSearchedLabel: 'Studio' }}
        handleApplyLogoCandidate={item => record(item === candidates[0] ? 'Developer' : 'wrong')}
      />
    </>
  )
}
