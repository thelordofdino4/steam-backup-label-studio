import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { NamedGuideId } from '../../presets/discNamedGuideSlots.ts'
import { RepeatedVisualItemDisclosure } from '../sidebar/RepeatedVisualElementCard.tsx'
import { AdditionalArtworkSources, type AdditionalArtworkControlsProps } from '../sidebar/artwork/AdditionalArtworkControls.tsx'
import { TrashIcon } from '../sidebar/PanelIcons.tsx'
import {
  getPendingAdditionalArtworkItemFocusTarget,
  registerAdditionalArtworkItemUploadFocusTarget,
} from './discAdditionalArtworkRoleFocusRegistration.ts'
import { useEditorRoleFocus } from './editorRoleFocusContext.ts'

export type PresetArtworkGuide = { id: NamedGuideId; label: string; omit(): void }

export function PresetArtworkInput({ guide, artworkControls }: {
  guide: PresetArtworkGuide
  artworkControls: AdditionalArtworkControlsProps
}) {
  const { registerFocusTarget, state } = useEditorRoleFocus()
  const uploadRef = useRef<HTMLInputElement | null>(null)
  const [cardOpen, setCardOpen] = useState(true)
  const [localFileOpen, setLocalFileOpen] = useState(false)
  const openItemCard = useCallback(() => setCardOpen(true), [])
  const openLocalFilePanel = useCallback(() => setLocalFileOpen(true), [])
  const pending = getPendingAdditionalArtworkItemFocusTarget(state.pendingRequest, guide.id) === 'disc:additional-artwork:upload'

  useLayoutEffect(() => registerAdditionalArtworkItemUploadFocusTarget({
    elementId: guide.id,
    openItemCard,
    openLocalFilePanel,
    registerFocusTarget,
    uploadElement: () => uploadRef.current,
  }), [guide.id, openItemCard, openLocalFilePanel, registerFocusTarget])

  return (
    <RepeatedVisualItemDisclosure
      title={guide.label}
      summary="Awaiting image"
      presetSlotId={guide.id}
      open={cardOpen || pending}
      onOpenChange={setCardOpen}
    >
      <div className="repeated-visual-card-toolbar">
        <button type="button" className="icon-button danger-icon-button"
          aria-label={'Remove ' + guide.label + ' from layout'}
          title={'Remove ' + guide.label + ' from layout'} onClick={guide.omit}>
          <TrashIcon />
        </button>
      </div>
      <AdditionalArtworkSources
        {...artworkControls}
        target={{ slotId: guide.id, label: guide.label }}
        title={guide.label}
        hasImage={false}
        uploadId={'preset-artwork-upload-' + guide.id}
        actionLabel={'Upload image for ' + guide.label}
        localFilePanelOpen={localFileOpen || pending}
        onLocalFilePanelOpenChange={setLocalFileOpen}
        localFileUploadControlRef={uploadRef}
      />
    </RepeatedVisualItemDisclosure>
  )
}
