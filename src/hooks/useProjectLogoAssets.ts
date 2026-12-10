import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import type { ChangeEvent } from 'react'
import {
  clampLogoAssetLayoutToSafeZone,
} from '../layout/discElementSafeZone'
import { isDiscGuidedPrimaryLogoOwnerSatisfied } from '../guidedPresets/discGuidedCompletion.ts'
import { useDiscBrandingMark, type DiscMarkCommitEffects } from './useDiscBrandingMark.ts'
import { createProjectImageAssetProvenance } from '../project/projectAssetStatus'
import {
  addAdditionalLogoAsset,
  clearLogoAsset,
  readCommittedLogoAssets,
  createDefaultProjectLogoAssets,
  getLogoAssetLayout,
  getLogoAssetSize,
  removeAdditionalLogoAsset,
  resetProjectLogoAssetLayout,
  setLogoAssetLayout,
  updateAdditionalLogoAssetLabel,
  type LogoAssetKey,
  type LogoAssetLayoutField,
} from '../project/projectLogoAssets'
import { applyImportedLogoAsset } from '../project/projectVisualAssetImport'
import type { ImportedImageAsset } from '../utils/importedImageAsset.ts'
import type {
  ProjectImageAssetProvenance,
  ProjectLogoAssets,
} from '../project/projectTypes'
import type { DiscTemplate } from '../types/template'
import { preserveDiscPointOwnerPlacement } from '../presets/discPresetOwnerPlacement.ts'

type UseProjectLogoAssetsOptions = DiscMarkCommitEffects & {
  selectedDiscTemplate: DiscTemplate
  announceStatus: (message: string) => void
  applyActivePresetPlacement?: (
    logoAssets: ProjectLogoAssets,
    logoKey: LogoAssetKey,
  ) => ProjectLogoAssets | null
}

export function useProjectLogoAssets({
  selectedDiscTemplate,
  announceStatus,
  applyActivePresetPlacement = (logoAssets) => logoAssets,
  finishOtherGesture, afterGuidedChange,
}: UseProjectLogoAssetsOptions) {
  const asyncWork = useProjectAsyncWork()
  const owner = useDiscBrandingMark<'logoAssets', ProjectLogoAssets, LogoAssetKey>(
    'logoAssets', selectedDiscTemplate, readCommittedLogoAssets, createDefaultProjectLogoAssets,
    (logos, completeRole) => ({ kind: 'company-logos', logos, completeRole }), { finishOtherGesture, afterGuidedChange },
  )
  const { current: projectLogoAssets, read, commit, gesture } = owner

  function applySemanticPrimaryLogoChange(
    logoAssets: ProjectLogoAssets,
    logoKey: LogoAssetKey,
    complete = false,
  ) {
    const fittedLogoAssets = applyActivePresetPlacement(
      logoAssets,
      logoKey,
    ) ?? (logoKey === 'developer'
      ? {
          ...logoAssets,
          developerLogoLayout: preserveDiscPointOwnerPlacement(
            logoAssets.developerLogoLayout,
            read().developerLogoLayout,
          ),
        }
      : {
          ...logoAssets,
          publisherLogoLayout: preserveDiscPointOwnerPlacement(
            logoAssets.publisherLogoLayout,
            read().publisherLogoLayout,
          ),
        })
    return commit(fittedLogoAssets, complete && isDiscGuidedPrimaryLogoOwnerSatisfied(fittedLogoAssets, logoKey) ? logoKey : false)
  }

  function applyLogoAssetImport(
    logoKey: LogoAssetKey,
    importedImage: ImportedImageAsset,
    imageSource: ProjectImageAssetProvenance | null = null,
    additionalLogoId?: string,
  ) {
    const nextLogoAssets = applyImportedLogoAsset(
      read(),
      logoKey,
      importedImage,
      selectedDiscTemplate,
      imageSource,
      additionalLogoId,
    )

    if (additionalLogoId) {
      return commit(nextLogoAssets)
    }

    return applySemanticPrimaryLogoChange(nextLogoAssets, logoKey, true)
  }

  function resetProjectLogoAssets(template: DiscTemplate = selectedDiscTemplate) {
    asyncWork.invalidateAll()
    owner.resetCaseSource(template)
  }

  const imageImport = useDiscImageImport(projectLogoAssets, asyncWork, 'image.disc-logo-import', announceStatus)

  async function handleLogoAssetUpload(
    logoKey: LogoAssetKey,
    event: ChangeEvent<HTMLInputElement>,
    additionalLogoId?: string,
  ) {
    await imageImport.upload<ProjectLogoAssets | undefined>({
      event,
      lane: `image:logo:${logoKey}:${additionalLogoId ?? "primary"}`,
      selectSize: state => getLogoAssetSize(state, logoKey, additionalLogoId),
      acceptedSize: result => result && getLogoAssetSize(result, logoKey, additionalLogoId),
      invalidFileMessage: 'Choose an image file for the logo asset.',
      successMessage: file => `Using ${file.name} as the ${additionalLogoId ? `additional ${logoKey}` : logoKey} logo.`,
      apply: (importedImage, file) => {
        return applyLogoAssetImport(
          logoKey,
          importedImage,
          createProjectImageAssetProvenance({
            source: 'uploaded',
            sourceLabel: file.name,
          }),
          additionalLogoId,
        )
      },
    })
  }

  function changeLayout(before: ProjectLogoAssets, logoKey: LogoAssetKey,
    patch: Partial<ProjectLogoAssets['developerLogoLayout']>, additionalLogoId?: string) {
    const layout = { ...getLogoAssetLayout(before, logoKey, additionalLogoId), ...patch }
    const clamped = clampLogoAssetLayoutToSafeZone(layout, selectedDiscTemplate, getLogoAssetSize(before, logoKey, additionalLogoId))
    return setLogoAssetLayout(before, logoKey, clamped, additionalLogoId)
  }

  function handleLogoAssetLayoutChange(logoKey: LogoAssetKey, field: LogoAssetLayoutField, value: boolean | number, additionalLogoId?: string) {
    const logos = changeLayout(read(), logoKey, { [field]: value }, additionalLogoId)
    if (!additionalLogoId && field === 'enabled' && value === true) return applySemanticPrimaryLogoChange(logos, logoKey, true)
    return commit(logos)
  }

  function handleLogoAssetAlignment(logoKey: LogoAssetKey, point: { x: number; y: number }, additionalLogoId?: string) {
    return commit(changeLayout(read(), logoKey, point, additionalLogoId))
  }

  function logoRangeGesture(logoKey: LogoAssetKey, field: 'scale' | 'x' | 'y', additionalLogoId?: string) {
    return { begin: gesture.begin, finish: gesture.finish, cancel: gesture.cancel,
      update: (key: string, value: number) => gesture.update(key, before => changeLayout(before, logoKey, { [field]: value }, additionalLogoId)) }
  }

  function handleClearLogoAsset(logoKey: LogoAssetKey, additionalLogoId?: string) {
    asyncWork.invalidateAll()
    const nextLogoAssets = clearLogoAsset(
      read(),
      logoKey,
      additionalLogoId,
    )
    const nextLayout = clampLogoAssetLayoutToSafeZone(
      getLogoAssetLayout(nextLogoAssets, logoKey, additionalLogoId),
      selectedDiscTemplate,
      getLogoAssetSize(nextLogoAssets, logoKey, additionalLogoId),
    )
    const clampedLogoAssets = setLogoAssetLayout(
      nextLogoAssets,
      logoKey,
      nextLayout,
      additionalLogoId,
    )
    if (additionalLogoId) {
      commit(clampedLogoAssets)
    } else {
      applySemanticPrimaryLogoChange(clampedLogoAssets, logoKey)
    }

    announceStatus(`Cleared ${additionalLogoId ? `additional ${logoKey}` : logoKey} logo asset.`)
  }

  function handleResetLogoAssetLayout(logoKey: LogoAssetKey, additionalLogoId?: string) {
    asyncWork.invalidateAll()
    const currentLogoAssets = read()
    const nextLogoAssets = resetProjectLogoAssetLayout(
      currentLogoAssets,
      logoKey,
      selectedDiscTemplate,
      additionalLogoId,
    )
    const nextLayout = clampLogoAssetLayoutToSafeZone(
      getLogoAssetLayout(nextLogoAssets, logoKey, additionalLogoId),
      selectedDiscTemplate,
      getLogoAssetSize(nextLogoAssets, logoKey, additionalLogoId),
    )

    commit(setLogoAssetLayout(nextLogoAssets, logoKey, nextLayout, additionalLogoId))

    announceStatus(`Reset ${additionalLogoId ? `additional ${logoKey}` : logoKey} logo layout.`)
  }

  function handleAddAdditionalLogoAsset(logoKey: LogoAssetKey) {
    commit(addAdditionalLogoAsset(read(), logoKey, selectedDiscTemplate))
    announceStatus(`Added an additional ${logoKey} logo.`)
  }

  function handleRemoveAdditionalLogoAsset(
    logoKey: LogoAssetKey,
    additionalLogoId: string,
  ) {
    asyncWork.invalidateAll()
    commit(removeAdditionalLogoAsset(read(), logoKey, additionalLogoId))
    announceStatus(`Deleted an additional ${logoKey} logo.`)
  }

  function handleAdditionalLogoAssetLabelChange(
    logoKey: LogoAssetKey,
    additionalLogoId: string,
    label: string,
  ) {
    commit(updateAdditionalLogoAssetLabel(read(), logoKey, additionalLogoId, label))
  }

  return {
    projectLogoAssets,
    visibleLogoAssets: owner.visible, logoDrag: gesture, logoRangeGesture, handleLogoAssetAlignment,
    applyLogoAssetImport,
    resetProjectLogoAssets,
    handleLogoAssetUpload,
    handleLogoAssetLayoutChange,
    handleClearLogoAsset,
    handleResetLogoAssetLayout,
    handleAddAdditionalLogoAsset,
    handleRemoveAdditionalLogoAsset,
    handleAdditionalLogoAssetLabelChange,
  }
}
