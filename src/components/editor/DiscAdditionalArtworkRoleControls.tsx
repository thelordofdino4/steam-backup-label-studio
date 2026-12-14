import {
  useLayoutEffect,
  useMemo,
  useRef,
  type ComponentProps,
} from 'react'
import {
  AdditionalArtworkControls,
} from '../sidebar/artwork/AdditionalArtworkControls.tsx'
import {
  registerAdditionalArtworkAddFocusTarget,
  registerAdditionalArtworkItemFallbacks,
  registerAlwaysMountedAdditionalArtworkFocusTargets,
} from './discAdditionalArtworkRoleFocusRegistration.ts'
import { DiscAdditionalArtworkItemControls } from './DiscAdditionalArtworkItemControls.tsx'
import { useEditorRoleFocus } from './editorRoleFocusContext.ts'

import { PresetArtworkInput, type PresetArtworkGuide, type PresetArtworkUpload } from './PresetArtworkInput.tsx'

export type DiscAdditionalArtworkRoleControlsProps = {
  presetGuides: readonly PresetArtworkGuide[]
  onPresetUpload: PresetArtworkUpload
  artworkControls: ComponentProps<typeof AdditionalArtworkControls>
}

export function DiscAdditionalArtworkRoleControls({
  artworkControls,
  presetGuides,
  onPresetUpload,
}: DiscAdditionalArtworkRoleControlsProps) {
  const {
    registerFocusTarget,
    registerFocusTargetFallback,
  } = useEditorRoleFocus()
  const enableRef = useRef<HTMLInputElement | null>(null)
  const addRef = useRef<HTMLButtonElement | null>(null)
  const additionalArtworkEnabled =
    artworkControls.projectAdditionalArtwork.enabled
  const elementIds = useMemo(
    () => artworkControls.projectAdditionalArtwork.elements.map(({ id }) => id),
    [artworkControls.projectAdditionalArtwork.elements],
  )

  useLayoutEffect(() => registerAlwaysMountedAdditionalArtworkFocusTargets({
    enableElement: () => enableRef.current,
    registerFocusTarget,
    registerFocusTargetFallback,
  }), [registerFocusTarget, registerFocusTargetFallback])

  useLayoutEffect(() => {
    if (!additionalArtworkEnabled) return undefined

    return registerAdditionalArtworkAddFocusTarget({
      addElement: () => addRef.current,
      registerFocusTarget,
    })
  }, [additionalArtworkEnabled, registerFocusTarget])

  useLayoutEffect(() => registerAdditionalArtworkItemFallbacks({
    elementIds,
    registerFocusTargetFallback,
  }), [elementIds, registerFocusTargetFallback])

  return (
    <>
      {presetGuides.length > 0 && (
        <section className="feature-control-body" aria-label="Unfilled preset artwork">
          {presetGuides.map(guide => <PresetArtworkInput key={guide.id} guide={guide} onUpload={onPresetUpload} />)}
        </section>
      )}
      <AdditionalArtworkControls
        {...artworkControls}
        ElementControlsComponent={DiscAdditionalArtworkItemControls}
        addControlRef={addRef}
        enableControlRef={enableRef}
      />
    </>
  )
}
