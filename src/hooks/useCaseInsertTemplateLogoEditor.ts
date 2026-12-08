import type { useCaseArtworkUpload } from './useCaseArtworkUpload.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type {
  ChangeEvent,
  Dispatch,
  SetStateAction,
} from 'react'
import {
  getCaseInsertPrimaryLogoLabel,
  getCaseInsertPrimaryLogoSlot,
} from '../caseInsert/brandingLogoSlots'
import {
  normalizeCaseInsertLabel,
} from '../caseInsert/labelText'
import {
  createLogoCandidateCaseInsertImageSlotImage,
} from '../caseInsert/imageSlotSourceImport'
import {
  addCaseInsertTemplateAdditionalLogoSlot,
  clearCaseInsertTemplatePrimaryLogoSlotImage,
  resetCaseInsertTemplatePrimaryLogoSlotDefaultLayout,
  setCaseInsertTemplatePrimaryLogoSlotEnabled,
  setCaseInsertTemplatePrimaryLogoSlotImage,
  updateCaseInsertTemplatePrimaryLogoSlotLayoutValue,
} from '../caseInsert/templateSurfaceLogoActions'
import type {
  CaseInsertTemplatePaneId,
} from '../caseInsert/templateSurfaces'
import type {
  ProjectCaseInsertLayout,
  ProjectJewelCaseState,
} from '../project/projectTypes'
import type {
  LogoAssetKey,
} from '../project/projectLogoAssets'
import type {
  RemoteLogoCandidate,
} from '../steam/steamLogoCandidates'

type UseCaseInsertTemplateLogoEditorOptions = {
  uploadCaseArtwork: ReturnType<typeof useCaseArtworkUpload>['upload']
  applyCaseArtworkSource: ReturnType<typeof useCaseArtworkUpload>['applySource']
  setProjectJewelCase: Dispatch<SetStateAction<ProjectJewelCaseState>>
  announceStatus: (message: string) => void
}

export function useCaseInsertTemplateLogoEditor({
  uploadCaseArtwork,
  applyCaseArtworkSource,
  setProjectJewelCase,
  announceStatus,
}: UseCaseInsertTemplateLogoEditorOptions) {
  const asyncWork = useProjectAsyncWork()
  function handlePrimaryLogoSlotEnabledChange(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
    enabled: boolean,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      setCaseInsertTemplatePrimaryLogoSlotEnabled(
        currentCaseInsert,
        paneId,
        logoKey,
        enabled,
      ),
    )
  }

  async function handlePrimaryLogoSlotUpload(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    return uploadCaseArtwork(
      `image:case:${paneId}:logo:${logoKey}`,
      getCaseInsertPrimaryLogoLabel(logoKey),
      event,
      state => getCaseInsertPrimaryLogoSlot(state.templates[paneId], logoKey),
      image => setProjectJewelCase(state => setCaseInsertTemplatePrimaryLogoSlotImage(state, paneId, logoKey, image)),
      { workflowId: 'image.case-logo-import' },
    )
  }

  function handlePrimaryLogoSlotLayoutChange(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
    field: keyof ProjectCaseInsertLayout,
    value: number,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      updateCaseInsertTemplatePrimaryLogoSlotLayoutValue(
        currentCaseInsert,
        paneId,
        logoKey,
        field,
        value,
      ),
    )
  }

  function handleResetPrimaryLogoSlotLayout(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
  ) {
    asyncWork.invalidateAll()
    setProjectJewelCase((currentCaseInsert) =>
      resetCaseInsertTemplatePrimaryLogoSlotDefaultLayout(
        currentCaseInsert,
        paneId,
        logoKey,
      ),
    )
    announceStatus(`Reset ${normalizeCaseInsertLabel(getCaseInsertPrimaryLogoLabel(logoKey))} layout.`)
  }

  function handleClearPrimaryLogoSlot(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
  ) {
    asyncWork.invalidateAll()
    setProjectJewelCase((currentCaseInsert) =>
      clearCaseInsertTemplatePrimaryLogoSlotImage(
        currentCaseInsert,
        paneId,
        logoKey,
      ),
    )
    announceStatus(`Cleared ${normalizeCaseInsertLabel(getCaseInsertPrimaryLogoLabel(logoKey))} image.`)
  }

  function handleAddAdditionalLogoSlot(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
  ) {
    setProjectJewelCase((currentCaseInsert) =>
      addCaseInsertTemplateAdditionalLogoSlot(currentCaseInsert, paneId, logoKey),
    )
    announceStatus(`Added additional ${logoKey} logo.`)
  }

  async function handleUseLogoCandidate(
    paneId: CaseInsertTemplatePaneId,
    logoKey: LogoAssetKey,
    candidate: RemoteLogoCandidate,
  ) {
    const label = normalizeCaseInsertLabel(getCaseInsertPrimaryLogoLabel(logoKey))
    return applyCaseArtworkSource(
      `image:case:${paneId}:logo:${logoKey}`,
      'download',
      async (announce, onStage) => {
        announce(`Adding ${candidate.label} to ${label}...`)
        return {
          image: await createLogoCandidateCaseInsertImageSlotImage(candidate, onStage),
          successStatus: `Added ${candidate.label} as the ${label}.`,
        }
      },
      state => getCaseInsertPrimaryLogoSlot(state.templates[paneId], logoKey),
      image => setProjectJewelCase(state => setCaseInsertTemplatePrimaryLogoSlotImage(state, paneId, logoKey, image)),
      'image.case-logo-candidate-import',
    )
  }

  return {
    handlePrimaryLogoSlotEnabledChange,
    handlePrimaryLogoSlotUpload,
    handlePrimaryLogoSlotLayoutChange,
    handleResetPrimaryLogoSlotLayout,
    handleClearPrimaryLogoSlot,
    handleAddAdditionalLogoSlot,
    handleUseLogoCandidate,
  }
}
