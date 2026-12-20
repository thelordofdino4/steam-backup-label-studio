import { previewDiscLayout } from './appDiscLayoutPreview'
import { projectBackgroundImageLayout, resolveBackgroundImageLayout } from '../image/backgroundImage'
import { getBackgroundCoordinateSize } from '../image/backgroundImage.ts'
import { caseInsertDocumentView } from '../caseInsert/documentView.ts'
import { readCommittedLogoAssets } from '../project/projectLogoAssets.ts'
import { readCommittedPlatformMarks } from '../project/projectPlatformMarks.ts'
import { readCommittedMediaMark } from '../project/projectMediaMark.ts'
import { readCommittedRatingBadge } from '../project/projectRatingBadge.ts'
import { readCommittedTechnicalMarks } from '../project/projectTechnicalMarks.ts'
import { normalizeProjectTitleArtwork } from '../project/projectTitleArtwork.ts'
import { normalizeProjectAdditionalArtwork } from '../project/projectAdditionalArtwork.ts'
import { getDiscTextKeysForProjectMetadataField, resolveMetadataBoundDiscTextTitle } from '../project/metadataDiscText.ts'
import { usePresetHistory } from '../hooks/usePresetHistory.ts'
import { isNamedArtworkGuideId } from '../presets/discNamedGuideSlots.ts'
import { discProfileActions } from './appDiscStyleProfile.ts'
import { applyNamedDiscPreset, captureCurrentDiscPreset } from './appNamedDiscPreset.ts'
import type { NamedDiscPreset } from '../presets/discUserPresetLibrary.ts'
import { readDiscBannerAppearance } from '../branding/discBannerAppearance.ts'
import { createCaseTextRangeGesture } from '../hooks/useCaseArtworkDraft.ts'
import {
  applyCaseSteamDocumentImport, readCaseSteamDocumentBasis, stepProjectedCaseHistory, shouldEnableCaseHistoryRating,
} from './appCaseSteamDocumentCommand.ts'
import { planCaseSteamDocumentImport } from './appCaseSteamDocumentPlan.ts'
import { planDiscMetadataSuggestions, planDiscSteamDocumentImport } from './appDiscSteamDocumentPlan.ts'
import { createDiscTextContentSelector, readCommittedDiscTextLayout } from '../discText/committedContent.ts'
import { readDiscEditorDocumentBasis, applyDiscEditorDocumentEdit, type DiscEditorDocumentOperation } from './appDiscEditorDocumentCommand.ts'
import { planDiscTemplateDocumentEdit } from './appDiscTemplateDocumentPlan.ts'
import { readSavedDiscTemplate, getDiscTemplateExportPreviewFallbackSize, type DiscTemplateState } from '../templates/discTemplateStateModel.ts'
import { prepareDiscHistoryGuidedAttachment, readDiscHistoryTemplate, stepProjectedDiscHistory } from './appDiscHistoryProjection.ts'
import { captureDiscBackgroundExportInput, normalizedProjectValueMatches } from '../lifecycle/canonicalProject.ts'
import { readDiscBackgroundAsset } from '../image/discBackgroundAsset.ts'
import { useApplicationTerminationIngress } from './useApplicationTerminationIngress'

import { useApplicationHelp } from './useApplicationHelp'
import { confirm, open, save } from '@tauri-apps/plugin-dialog'
import { buildSteamMetadataCandidatesFromImportedGame } from '../steam/steamMetadataCandidates'
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { unstable_batchedUpdates } from 'react-dom'
import type { CaseInsertTemplatePaneId } from '../caseInsert/templateSurfaces'
import { clampProjectRatingBadgeToSafeZone } from '../layout/discElementSafeZone'
import { ArtworkColorSources, discColorSources } from '../components/editor/artworkColorSources'
import '../styles/App.css'
import '../styles/layoutFix.css'
import { CaseInsertEditorShell } from '../components/caseInsert/CaseInsertEditorShell'
import { casePresetControls } from './appCaseInsertPresetWorkflow'
import {
  DiscAdditionalTextRoleControls,
} from '../components/editor/DiscAdditionalTextRoleControls'
import {
  DiscAdditionalArtworkRoleControls,
} from '../components/editor/DiscAdditionalArtworkRoleControls'
import {
  DiscBackgroundArtworkRoleControls,
} from '../components/editor/DiscBackgroundArtworkRoleControls'
import {
  DiscEditorNavigationRolePanel,
} from '../components/editor/DiscEditorNavigationRolePanel'
import {
  DiscGameTitleRoleControls,
} from '../components/editor/DiscGameTitleRoleControls'
import {
  DiscGameInfoLogoRoleControls,
} from '../components/editor/DiscGameInfoLogoRoleControls'
import {
  DiscCompanyLogosRoleControls,
} from '../components/editor/DiscCompanyLogosRoleControls'
import {
  DiscLegalInfoRoleControls,
} from '../components/editor/DiscLegalInfoRoleControls'
import {
  EditorRoleFocusProvider,
} from '../components/editor/EditorRoleFocusProvider'
import {
  ApplicationWorkflowHostBoundary,
  WorkflowPresentationOutlet,
} from '../components/editor/ApplicationWorkflowHost'
import {
  useApplicationWorkflowNavigationRouter,
} from '../components/editor/applicationWorkflowNavigation'
import { focusApplicationEditorSurface } from '../editor/applicationEditorFocusAdapter'
import {
  getEditorNavigationShellRoleSectionItems,
} from '../components/editor/editorNavigationShellViewModel'
import { useGuidedStart, type GuidedWorkspace } from './useGuidedStart'
import { useGuidedSteps } from '../components/home/useGuidedSteps'
import { GuidedBoard } from '../components/home/GuidedWorkspace'
import { ApplicationLifecycleRuntimeContext } from './applicationLifecycleRuntimeContext'
import { HomeScreen } from '../components/home/HomeScreen'
import type { EditorWorkspace } from '../editor/editorTypes'
import {
  getCaseInsertNavigationRoute,
  type CaseInsertNavigationSurfaceId,
} from '../editor/editorNavigationShell'
import { DiscPreview } from '../components/preview/DiscPreview'
import type { ArtworkPanelProps } from '../components/sidebar/artwork/types'
import { DiscSteamBrandingControls } from '../components/sidebar/branding/DiscSteamBrandingControls'
import type { BrandingPanelProps } from '../components/sidebar/branding/types'
import { ExportOptionsPanel } from '../components/sidebar/ExportOptionsPanel'
import { GamePanel, type GamePanelProps } from '../components/sidebar/GamePanel'
import { ProjectPanel } from '../components/sidebar/ProjectPanel'
import {
  ProjectReplacementDialog,
} from '../components/project/ProjectReplacementDialog'
import {
  useProjectReplacementPrompt,
} from '../components/project/useProjectReplacementPrompt'
import { DiscLayoutPresetsPanel } from '../components/sidebar/DiscLayoutPresetsPanel'
import { TemplatePanel } from '../components/sidebar/TemplatePanel'
import type { TextPanelProps } from '../components/sidebar/textPanelTypes'
import { useAdditionalArtwork } from '../hooks/useAdditionalArtwork'
import { normalizeProjectDiscNumberArtwork } from '../discText/discNumberArtwork'
import { readDiscExportGuides } from '../export/exportGuides'
import { useDiscDocumentField } from '../hooks/useDiscDocumentField.ts'
import { useDiscExportGuides } from '../hooks/useDiscExportGuides'
import { useDiscPreviewSize } from '../hooks/useDiscPreviewSize'
import { useDiscTemplate } from '../hooks/useDiscTemplate'
import { useDiscReadability } from '../hooks/useDiscReadability'
import type { DiscProjectSession } from '../lifecycle/projectSession'
import { useDiscTextEditor } from '../hooks/useDiscTextEditor'
import { useLogoAssetDiscovery } from '../hooks/useLogoAssetDiscovery'
import { useLocalSteamScreenshots } from '../hooks/useLocalSteamScreenshots'
import { useBackgroundImage } from '../hooks/useBackgroundImage'
import { useCaseInsertBrandingMarkSync } from '../hooks/useCaseInsertBrandingMarkSync'
import { useCaseInsertEditorState } from '../hooks/useCaseInsertEditorState'
import { useCaseInsertTemplateEditor } from '../hooks/useCaseInsertTemplateEditor'
import { useJewelCaseSpineEditor } from '../hooks/useJewelCaseSpineEditor'
import { useMediaMarkState } from '../hooks/useMediaMarkState'
import { usePlatformMarksState } from '../hooks/usePlatformMarksState'
import { useProjectLogoAssets } from '../hooks/useProjectLogoAssets'
import { useRatingBadgeState } from '../hooks/useRatingBadgeState'
import { useStatusToasts } from '../hooks/useStatusToasts'
import { useSteamMetadataAssistance } from '../hooks/useSteamMetadataAssistance'
import { useSteamBannerState } from '../hooks/useSteamBannerState'
import { useSteamImport } from '../hooks/useSteamImport'
import { useTechnicalMarks } from '../hooks/useTechnicalMarks'
import { useTitleArtwork } from '../hooks/useTitleArtwork'
import { useWebArtworkDiscovery } from '../hooks/useWebArtworkDiscovery'
import {
  completeDiscGuidedSlot,
} from '../guidedPresets/discGuidedWorkflow'
import {
  isDiscGuidedRatingBadgeOwnerSatisfied,
  getSatisfiedDiscGuidedSlotIdsForMetadataAction,
} from '../guidedPresets/discGuidedCompletion'
import type { DiscGuidedSlotState } from '../guidedPresets/discGuidedSlots'
import { getNextDiscGuidedWorkflowForPresetApplication, useDiscGuidedPlaceholderPreview } from '../hooks/useDiscGuidedPlaceholderPreview'
import { useActiveDiscPreset } from '../hooks/useActiveDiscPreset'
import {
  applyActiveDiscPresetToBackgroundState,
  isActiveDiscPresetBackgroundFitImpossible,
} from './appActiveDiscPresetBackground'
import {
  applyActiveDiscPresetToPlatformMarkState,
  isActiveDiscPresetPlatformFitImpossible,
} from './appActiveDiscPresetPlatformMarks'
import {
  applyActiveDiscPresetToLogoAssetsState,
  applyActiveDiscPresetToMediaMarkState,
  applyActiveDiscPresetToRatingBadgeState,
  applyActiveDiscPresetToTitleArtworkState,
  isActiveDiscPresetPointFitImpossible,
} from './appActiveDiscPresetPointOwners'
import {
  planDiscSupplementalUskEdit,
} from './appSupplementalUskRatingCandidate'
import {
  ACTIVE_DISC_PRESET_LEGAL_FIT_IMPOSSIBLE_MESSAGE,
  applyActiveDiscPresetToLegalTextState,
  hasDiscPresetLegalFitImpossibleWarning,
  isActiveDiscPresetLegalFitImpossible,
} from './appActiveDiscPresetLegalText'
import {
  ACTIVE_DISC_PRESET_TITLE_FIT_IMPOSSIBLE_MESSAGE,
  applyActiveDiscPresetToTitleTextState,
  hasDiscPresetTitleFitImpossibleWarning,
  isActiveDiscPresetTitleFitImpossible,
} from './appActiveDiscPresetTitleText'
import type {
  ActiveDiscPresetRef,
} from '../presets/discPresetTargetedApplication'
import {
  preserveDiscPointOwnerPlacement,
  type DiscBackgroundPresetOwnerState,
} from '../presets/discPresetOwnerPlacement'
import { DEFAULT_DISC_PROJECT_TITLE, normalizeProjectMetadata } from '../project/projectMetadata'
import {
  DEFAULT_CASE_INSERT_PROJECT_TITLE,
  createBlankJewelCaseSavedProject,
} from '../project/projectCaseInsert'
import type {
  CaseInsertPreviewTextTarget,
} from '../caseInsert/previewTextSelection'
import { createFittedSteamBackCoverCopy } from '../caseInsert/backCoverCopyFit'
import {
  createSteamCaseInsertTitleArtworkSeed,
} from '../caseInsert/titleArtwork'
import {
  updateRatingBadgeEnabledState,
} from '../project/projectRatingBadge'
import type {
  ProjectLogoAssets,
  ProjectMediaMark,
  ProjectMetadata,
  ProjectRatingBadge,
  ProjectTitleArtwork,
} from '../project/projectTypes'
import { readProjectFile } from '../tauri/fileSystem'
import { writePngFile } from '../tauri/pngFile.ts'
import { decodeProjectPackageFile } from '../tauri/packageProjectFile'
import { recognizeProjectFileFormat } from '../tauri/projectFileFormat'
import { encodeAndWriteProjectPackageFile } from '../tauri/projectPackageWrite'
import {
  type LegalTextCandidate,
  type RatingBoardCandidate,
  type SteamMetadataCandidateDiscoveryResult,
} from '../steam/steamMetadataCandidates'
import {
  loadImage,
} from '../export/canvasImage'
import { buildCaseInsertExportPreflightSummary } from '../export/caseInsertExportPreflight'
import { exportCaseInsertPngBytes } from '../export/exportCaseInsertPng'
import { exportDiscLabelPngBytes } from '../export/exportPng'
import { buildExportPreflightSummary } from '../export/exportPreflight'
import { inspectArtwork } from '../image/inspectArtwork.ts'
import {
  DEFAULT_STEAM_BANNER_LOCKUP_IMAGE_URL,
} from '../branding/steamBanner'
import { useCaseInsertPreviewPointerDrag } from '../interaction/useCaseInsertPreviewPointerDrag'
import { useDiscPreviewPointerDrag } from '../interaction/useDiscPreviewPointerDrag'
import {
  getDiscTextPreviewTransform,
  type SteamLogoPlacement,
} from '../discText/index'
import {
  captureDiscPngLayout,
  createCaseInsertPngExportInput,
  createDiscPngExportInput,
  getDiscPngExportPreviewWidth,
} from './appPngExportInputs'
import {
  createCaseInsertPreviewTextHandlers,
} from './appCaseInsertPreviewTextHandlers'
import {
  createSteamMetadataAutoApplyPlan,
  createSteamImportMetadataPlan,
  getAutoAppliedMetadataCandidateStatusMessage,
} from './appSteamImportPlan'
import {
  prepareSteamDiscVisualDefaultImport,
} from './appSteamDiscVisualImport'
import {
  stageAppProjectOpen,
} from './appProjectLoad'
import {
  createApplicationEditorAggregateApplier,
} from './appProjectRestore'
import {
  publishApplicationCommandFeedback,
} from './appApplicationCommandFeedback'
import {
  useApplicationLifecycleRoot,
} from './useApplicationLifecycleRoot'
import {
  useApplicationMenuCommandIngress,
} from './useApplicationMenuLifecycleIngress'
import {
  useApplicationDocumentSelectionOwnership,
} from './applicationDocumentSelectionOwnership'
import { useApplicationModalPresence } from './useApplicationModalPresence'
import {
  type DiscRolePresetBackgroundRestoreState,
} from './appDiscRolePresetApplication'
import { createBlankDiscSavedProject } from '../project/blankDiscProject'
import { planDiscPresetDocument } from './appDiscPresetDocumentPlan.ts'
import { commitPreparedDiscBackgroundCompound, projectDiscPresetSiblingFields } from './appDiscBackgroundCompoundCommand.ts'
import { createSavedDiscGuidedLayout, restoreSavedDiscGuidedWorkflow } from '../project/projectGuidedWorkflow.ts'
import {
  prepareNewProjectEditorApply,
} from './appProjectNewEditorApply'
import {
  prepareApplicationWorkspaceNavigationApply,
  type ApplicationWorkspaceDestination,
} from './appWorkspaceNavigationApply'
import { selectHomeResumeProjectSummary } from './appHomeResume'
import type {
  ApplicationCommandId,
} from '../lifecycle/applicationCommandTypes'

type SteamMetadataApplyOptions = {
  announce?: boolean
  mode?: 'primary' | 'supplemental-usk'
  applyDiscVisualDefaults?: boolean
}

type DiscHistoryDiagnostic = (
  step: (direction: 'undo' | 'redo') => ReturnType<typeof stepProjectedDiscHistory>,
) => () => void

type CaseHistoryDiagnostic = (
  step: (direction: 'undo' | 'redo') => ReturnType<typeof stepProjectedCaseHistory>,
) => () => void

function App({ connectDiscHistoryDiagnostic, connectCaseHistoryDiagnostic, draft }: {
  draft?: GuidedWorkspace
  connectDiscHistoryDiagnostic?: DiscHistoryDiagnostic
  connectCaseHistoryDiagnostic?: CaseHistoryDiagnostic
} = {}) {
  const [activeWorkspace, setActiveWorkspace] = useState<EditorWorkspace>(draft?.kind ?? 'home')
  const [restoreGeometry, setRestoreGeometry] = useState<{ id: string; revision: number } | null>(null)
  const [homeStatusMessage, setHomeStatusMessage] = useState<string | null>(null)
  const editorField = useDiscDocumentField('editor')
  const renderedDisc = editorField.readSession()
  const discGuidedWorkflow = useMemo(() => restoreSavedDiscGuidedWorkflow(editorField.value), [editorField.value])
  const { projectStatus, statusToasts, announceStatus } = useStatusToasts()
  const replacementPrompt = useProjectReplacementPrompt()
  const applicationModalActive = useApplicationModalPresence()
  const discPreviewRef = useRef<HTMLDivElement | null>(null)
  const caseInsertPreviewRef = useRef<HTMLDivElement | null>(null)
  const discEditorHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const caseEditorHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const workspaceFocusRequestRef =
    useRef<ApplicationWorkspaceDestination | null>(null)
  const { live: discPreviewSize, opening: openingDiscSize } = useDiscPreviewSize({
    sessionId: renderedDisc?.id,
    activeWorkspace,
    discPreviewRef,
  })
  const { value: discGame } = useDiscDocumentField('game')
  const discSteamGame = discGame?.selectedSteamGame ?? null
  const { value: documentTemplate } = useDiscDocumentField('template')
  const {
    selectedDiscTemplateId,
    selectedDiscTemplate,
    defaultDiscTemplate,
    discTemplateOptions,
    customDimensionFields,
    geometryReview,
    isCustomDiscTemplate,
    guideOverlay,
    resetDiscTemplateState,
    restoreDiscTemplateState,
    handleTemplateChange,
    handleCustomDimensionChange,
  } = useDiscTemplate({
    template: documentTemplate,
    announceStatus,
    session: activeWorkspace === 'disc' ? renderedDisc : null,
    prepareTemplateChange: prepareDiscTemplateChange,
    getGeometryGuardrailState,
  })
  const {
    exportGuides,
    handleExportGuideToggle,
  } = useDiscExportGuides()
  const discManualTitle = discGame?.manualTitle ?? DEFAULT_DISC_PROJECT_TITLE
  const { value: acceptedDiscMetadata } = useDiscDocumentField('metadata')
  const { projectJewelCase, caseDocument, editCaseMetadata, readProjectJewelCase, editCaseMarks, artworkDraft, editTemplateArtwork, editSpineArtwork, editTemplateTextContent, editSpineText, editSpineTitlePlacement, setSpineMirrored, handleCaseInsertExportGuideToggle } = useCaseInsertEditorState()
  const [activeCaseInsertTemplatePane, setActiveCaseInsertTemplatePane] =
    useState<CaseInsertTemplatePaneId>('cover')
  const [
    activeCaseInsertNavigationSurface,
    setActiveCaseInsertNavigationSurface,
  ] = useState<CaseInsertNavigationSurfaceId>('front')
  const [selectedCaseInsertTextTarget, setSelectedCaseInsertTextTarget] =
    useState<CaseInsertPreviewTextTarget | null>(null)
  const caseInsertTemplateEditor = useCaseInsertTemplateEditor({
    editTemplateArtwork, artworkDraft, editTemplateTextContent, projectJewelCase,
    announceStatus,
  })
  const discRoleSectionItems =
    getEditorNavigationShellRoleSectionItems('disc-label')
  const jewelCaseSpineEditor = useJewelCaseSpineEditor({
    editSpineArtwork, artworkDraft, editSpineText, editSpineTitlePlacement, setSpineMirrored, projectJewelCase,
    announceStatus,
  })
  const discMetadata = useMemo(() => normalizeProjectMetadata(acceptedDiscMetadata, discManualTitle, discSteamGame?.appId),
    [acceptedDiscMetadata, discManualTitle, discSteamGame?.appId])
  const manualGameTitle = activeWorkspace === 'caseInsert' ? caseDocument?.game.manualTitle ?? DEFAULT_CASE_INSERT_PROJECT_TITLE : discManualTitle
  const projectMetadata = activeWorkspace === 'caseInsert' && caseDocument?.metadata ? caseDocument.metadata : discMetadata
  const {
    gameSearchQuery,
    setGameSearchQuery,
    steamSearchResults,
    isSteamSearchLoading,
    isSteamImportLoading,
    resetSteamImportState,
    clearSteamSearchResults,
    runSteamImport,
    handleSteamSearch,
  } = useSteamImport({
    announceStatus,
  })
  const selectedSteamGame = activeWorkspace === 'caseInsert' ? caseDocument?.game.selectedSteamGame ?? null : discSteamGame
  const {
    steamBannerColors,
    steamLogoPlacement, changeBannerVisibility,
    steamBannerLockupImageUrl,
    steamBannerLockupImageSource,
    steamBannerLockupImageSize,
    steamBannerLockupLayout,
    steamBannerUseTextFallback,
    steamBannerFallbackText,
    invalidateSteamBannerImport,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
  } = useSteamBannerState({
    announceStatus,
  })
  const activeDiscPreset = useActiveDiscPreset()

  function applyActiveBackgroundPresetPlacement(
    background: DiscBackgroundPresetOwnerState,
  ) {
    const result = applyActiveDiscPresetToBackgroundState({
      presetState: activeDiscPreset.getActivePresetState(),
      selectedDiscTemplate,
      background,
    })
    return {
      background: isActiveDiscPresetBackgroundFitImpossible(result.application) ? null : result.background,
      acceptPlacement: () => activeDiscPreset.recordTargetedPresetApplication(result.application),
    }
  }
  const {
    backgroundImageUrl,
    backgroundImageSource,
    backgroundImageSize,
    backgroundScale,
    backgroundOffset,
    backgroundCoordinateSize,
    beginBackgroundDrag,
    updateBackgroundDragOffset,
    finishBackgroundDrag,
    cancelBackgroundDrag,
    backgroundRangeGesture,
    isBackgroundArtworkEnabled,
    selectedArtworkId,
    setSelectedArtworkId,
    isArtworkLoading,
    backgroundLayout,
    backgroundOffsetSliderRanges,
    effectiveBackgroundImageUrl,
    effectiveBackgroundImageSize,
    applyBackgroundImageImport,
    clearSelectedArtwork,
    handleBackgroundUpload,
    handlePickNativeBackgroundFile,
    handleResetBackground,
    handleUseSteamArtwork,
    handleBackgroundArtworkEnabledChange,
    handleBackgroundScaleChange,
    handleBackgroundOffsetChange,
    handleFitBackgroundToSteamBannerOpenArea,
    invalidateBackgroundWorkAfterPreset,
    getDiscSession,
  } = useBackgroundImage({
    discPreviewSize,
    openingDiscSize,
    steamLogoPlacement,
    announceStatus,
    applyActivePresetPlacement: applyActiveBackgroundPresetPlacement,
    prepareGuidedCompletion(slotId, session) {
      const committed = restoreSavedDiscGuidedWorkflow(session.project.editor)
      const next = completeDiscGuidedSlot(committed, slotId)
      if (next.outcome !== 'completed') return null
      const guidedLayout = createSavedDiscGuidedLayout(next.state)
      if (!guidedLayout) return null
      return { guidedLayout }
    },
  })
  const {
    localSteamScreenshots,
    localSteamScreenshotThumbnails,
    hasCheckedLocalSteamScreenshots,
    isLocalSteamScreenshotsLoading,
    resetLocalSteamScreenshotSearch,
    clearLocalSteamScreenshotResults,
    handleFindLocalSteamScreenshots,
    handleUseLocalSteamScreenshot,
    handleOpenLocalSteamScreenshotFolder,
  } = useLocalSteamScreenshots({
    selectedSteamGame,
    applyBackgroundImageImport,
    setSelectedArtworkId,
    announceStatus,
  })
  const lastAnnouncedImpossibleTitlePresetRef =
    useRef<ActiveDiscPresetRef | null>(null)
  const lastAnnouncedImpossibleLegalPresetRef =
    useRef<ActiveDiscPresetRef | null>(null)

  function applyActiveTitleArtworkPresetPlacement(
    titleArtwork: ProjectTitleArtwork,
  ) {
    const result = applyActiveDiscPresetToTitleArtworkState({
      presetState: activeDiscPreset.getActivePresetState(),
      selectedDiscTemplate,
      titleArtwork,
    })
    activeDiscPreset.recordTargetedPresetApplication(result.application)
    return isActiveDiscPresetPointFitImpossible(
      result.application,
      'game-title.artwork',
    )
      ? null
      : result.titleArtwork
  }

  function applyActiveRatingBadgePresetPlacement(
    ratingBadge: ProjectRatingBadge,
    metadata: Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>,
  ) {
    const result = applyActiveDiscPresetToRatingBadgeState({
      presetState: activeDiscPreset.getActivePresetState(),
      selectedDiscTemplate,
      ratingBadge,
      metadata,
    })
    activeDiscPreset.recordTargetedPresetApplication(result.application)
    return isActiveDiscPresetPointFitImpossible(
      result.application,
      'rating.primary',
    )
      ? null
      : result.ratingBadge
  }

  function applyActiveMediaMarkPresetPlacement(
    mediaMark: ProjectMediaMark,
  ) {
    const result = applyActiveDiscPresetToMediaMarkState({
      presetState: activeDiscPreset.getActivePresetState(),
      selectedDiscTemplate,
      mediaMark,
    })
    activeDiscPreset.recordTargetedPresetApplication(result.application)
    return isActiveDiscPresetPointFitImpossible(
      result.application,
      'media-format.primary',
    )
      ? null
      : result.mediaMark
  }

  function applyActiveLogoPresetPlacement(
    logoAssets: ProjectLogoAssets,
    logoKey: 'developer' | 'publisher',
  ) {
    const result = applyActiveDiscPresetToLogoAssetsState({
      presetState: activeDiscPreset.getActivePresetState(),
      selectedDiscTemplate,
      logoAssets,
      logoKey,
    })
    activeDiscPreset.recordTargetedPresetApplication(result.application)
    const target = logoKey === 'developer'
      ? 'developer-logo.primary' as const
      : 'publisher-logo.primary' as const
    return isActiveDiscPresetPointFitImpossible(
      result.application,
      target,
    )
      ? null
      : result.logoAssets
  }
  const {
    projectDiscNumberArtwork,
    discTextSettings,
    discTextValues,
    discTextValueSources,
    discTextTitleValue,
    discTextHtmlSources,
    discTextLayout,
    discTextStyles,
    discTextRangeGestures,
    discTextDrag,
    visibleDiscTextStyles,
    visibleDiscTextLayout,
    selectedDiscTextKey,
    setSelectedDiscTextKey,
    metadataBoundDiscTextValues,
    resolvedDiscTextTitle,
    getCurrentDiscTextContent,
    planDiscTextLayoutClamp,
    planDiscTextForSteamLogoPlacement,
    planDiscMetadataTextLayouts,
    handleDiscTextToggle,
    handleDiscTextPreviewEditStart,
    noticeBasis,
    handleDiscTextContentChange,
    handleDiscTextContentModeChange,
    handleDiscTextInlineDraftChange,
    finalizeDiscTextInlineDraft,
    handleUseMetadataDiscTextValue,
    handleDiscTextLayoutChange,
    handleDiscTextAlignmentChange,
    handleDiscTextModeChange,
    handleDiscTextArcSideChange,
    handleDiscTextVisualAvoidanceChange,
    handleResetDiscTextLayout,
    handleDiscTextStyleChange,
    applyReadableTextStyle,
    handleDiscTextRichTextCommand,
    handleDiscTextRichTextKeyboardCommand,
    getDiscTextRichTextCommandState,
    handleResetDiscTextStyle,
    handleApplyDiscTextStylePreset,
    handleApplyDiscTextLayoutPreset,
    handleDiscNumberArtworkModeChange,
    handleDiscNumberArtworkBadgeSetChange,
  } = useDiscTextEditor({
    projectMetadata,
    selectedDiscTemplate,
    steamLogoPlacement,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
    applyActivePresetTitlePlacement: (input) => {
      const result = applyActiveDiscPresetToTitleTextState({
        presetState: activeDiscPreset.getActivePresetState(),
        selectedDiscTemplate,
        titleText: {
          key: 'title',
          ...input,
        },
      })
      const activePresetRef = activeDiscPreset.getActivePresetRef()
      const fitIsImpossible =
        isActiveDiscPresetTitleFitImpossible(result.application)

      if (
        fitIsImpossible &&
        activePresetRef &&
        lastAnnouncedImpossibleTitlePresetRef.current !== activePresetRef
      ) {
        lastAnnouncedImpossibleTitlePresetRef.current = activePresetRef
        announceStatus(ACTIVE_DISC_PRESET_TITLE_FIT_IMPOSSIBLE_MESSAGE)
      } else if (!fitIsImpossible) {
        lastAnnouncedImpossibleTitlePresetRef.current = null
      }

      activeDiscPreset.recordTargetedPresetApplication(result.application)
      return fitIsImpossible ? null : result.titleText.layout
    },
    applyActivePresetLegalPlacement: (input) => {
      const result = applyActiveDiscPresetToLegalTextState({
        presetState: activeDiscPreset.getActivePresetState(),
        selectedDiscTemplate,
        legalText: {
          key: 'copyright',
          ...input,
        },
      })
      const activePresetRef = activeDiscPreset.getActivePresetRef()
      const fitIsImpossible =
        isActiveDiscPresetLegalFitImpossible(result.application)

      if (
        fitIsImpossible &&
        activePresetRef &&
        lastAnnouncedImpossibleLegalPresetRef.current !== activePresetRef
      ) {
        lastAnnouncedImpossibleLegalPresetRef.current = activePresetRef
        announceStatus(ACTIVE_DISC_PRESET_LEGAL_FIT_IMPOSSIBLE_MESSAGE)
      } else if (!fitIsImpossible) {
        lastAnnouncedImpossibleLegalPresetRef.current = null
      }

      activeDiscPreset.recordTargetedPresetApplication(result.application)
      return fitIsImpossible ? null : result.legalText.layout
    },
  })
  const {
    projectLogoAssets,
    visibleLogoAssets, logoDrag, logoRangeGesture, handleLogoAssetAlignment,
    applyLogoAssetImport,
    resetProjectLogoAssets,
    handleLogoAssetUpload,
    handleLogoAssetLayoutChange,
    handleClearLogoAsset,
    handleResetLogoAssetLayout,
    handleAddAdditionalLogoAsset,
    handleRemoveAdditionalLogoAsset,
    handleAdditionalLogoAssetLabelChange,
  } = useProjectLogoAssets({
    selectedDiscTemplate,
    announceStatus,
    applyActivePresetPlacement: applyActiveLogoPresetPlacement,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
  })
  const ratingField = useDiscDocumentField('ratingBadge')
  const {
    projectRatingBadge, visibleRatingBadge, ratingRangeGesture, ratingDrag,
    setCaseRatingSource,
    resetProjectRatingBadge,
    handleRatingBadgeUpload,
    handleRatingBadgeSourceChange,
    handleRatingBadgeLayoutChange,
    handleRatingBadgeLayoutPreset,
    handleSupplementalUskRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeValueChange,
    handleSupplementalUskRatingBadgeLayoutChange,
    handleClearRatingBadgeImage,
    handleResetRatingBadgeLayout,
    handleResetSupplementalUskRatingBadgeLayout,
  } = useRatingBadgeState({
    document: activeWorkspace === 'disc' ? {
      badge: readCommittedRatingBadge(ratingField.value, selectedDiscTemplate, projectMetadata),
      read: ratingField.readField,
    } : undefined,
    selectedDiscTemplate,
    projectMetadata,
    announceStatus,
    commitAppearance: activeWorkspace === 'disc'
      ? (badge, change, completeSlot) => finishBackgroundDrag().status === 'success' && commitDiscRatingEdit({
          kind: 'rating-appearance', change, layout: badge.layout, uskLayout: badge.uskBadge.layout, completeSlot,
        })
      : undefined,
    commitManualLayout: activeWorkspace === 'disc'
      ? badge => finishBackgroundDrag().status === 'success' && commitDiscPrimaryRating(projectMetadata, badge, false)
      : undefined,
    applyActivePresetPlacement: applyActiveRatingBadgePresetPlacement,
  })
  const {
    projectMediaMark, visibleMediaMark, mediaRangeGesture, mediaDrag, resetCaseMediaSource,
    handleMediaMarkUpload,
    handleMediaMarkValueChange,
    handleMediaMarkSourceChange,
    handleMediaMarkThemeChange,
    handleMediaMarkLayoutChange,
    handleClearMediaMarkImage,
    handleResetMediaMarkLayout,
  } = useMediaMarkState({
    selectedDiscTemplate,
    announceStatus,
    applyActivePresetPlacement: applyActiveMediaMarkPresetPlacement,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
  })
  const {
    projectPlatformMarks, visiblePlatformMarks, platformDrag, platformRangeGesture, handlePlatformMarkGroupVisibility, resetCasePlatformSources,
    handlePlatformMarkToggle,
    handlePlatformMarkUpload,
    handlePlatformMarkSourceChange,
    handlePlatformMarkThemeChange,
    handlePlatformMarkLayoutChange,
    handleClearPlatformMarkImage,
    handleResetPlatformMarkLayout,
  } = usePlatformMarksState({
    selectedDiscTemplate,
    selectedSteamGame,
    announceStatus,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
    applyActivePresetPlacement: (platformMarks) => {
      const result = applyActiveDiscPresetToPlatformMarkState({
        presetState: activeDiscPreset.getActivePresetState(),
        selectedDiscTemplate,
        platformMarks,
      })
      activeDiscPreset.recordTargetedPresetApplication(result.application)
      return isActiveDiscPresetPlatformFitImpossible(result.application)
        ? null
        : result.platformMarks
    },
  })
  const {
    projectTechnicalMarks,
    visibleTechnicalMarks, technicalMarkRangeGesture, technicalMarkDrag, setGroupVisibility: handleTechnicalMarkGroupVisibility,
    resetCaseTechnicalSources,
    handleTechnicalMarkToggle,
    handleTechnicalMarkUpload,
    handleTechnicalMarkSourceChange,
    handleTechnicalMarkLayoutChange,
    handleTechnicalMarkLabelChange,
    handleClearTechnicalMarkImage,
    handleResetTechnicalMarkLayout,
    handleAddTechnicalMarkAsset,
    handleRemoveTechnicalMarkAsset,
  } = useTechnicalMarks({
    selectedDiscTemplate,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
    announceStatus,
  })
  const {
    projectTitleArtwork, visibleTitleArtwork, titleArtworkRangeGesture, titleArtworkDrag,
    invalidateTitleArtworkImport,
    planTitleArtworkLayoutForPlacement,
    handleTitleArtworkLayoutChange,
    handleResetTitleArtworkLayout,
    handleRestoreTitleArtworkDefault,
    handleTitleArtworkUpload,
    prepareSteamTitleArtworkImport,
  } = useTitleArtwork({
    selectedDiscTemplate,
    steamLogoPlacement,
    announceStatus,
    applyActivePresetPlacement: applyActiveTitleArtworkPresetPlacement,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
  })
  const {
    visibleAdditionalArtwork, artworkRangeGesture, artworkDrag,
    projectAdditionalArtwork,
    invalidateAdditionalArtworkImport,
    handleAdditionalArtworkEnabledChange,
    handleAddAdditionalArtworkElement,
    handleAdditionalArtworkUpload,
    handleUseSteamArtworkAsAdditionalArtwork,
    handleUseWebArtworkCandidateAsAdditionalArtwork,
    handleUseLocalSteamScreenshotAsAdditionalArtwork,
    handleAdditionalArtworkLayoutChange,
    handleAdditionalArtworkLabelChange,
    handleResetAdditionalArtworkElementLayout,
    handleAdditionalArtworkFrameChange,
    handleResetAdditionalArtworkElementFrame,
    handleClearAdditionalArtworkElementImage,
    handleRemoveAdditionalArtworkElement,
  } = useAdditionalArtwork({
    selectedDiscTemplate,
    announceStatus,
    finishOtherGesture: () => finishBackgroundDrag().status === 'success',
  })
  const {
    logoCandidateDiscovery,
    findLogoCandidates,
    applyLogoCandidate,
  } = useLogoAssetDiscovery({
    selectedSteamGame,
    projectMetadata,
    applyLogoAssetImport,
    announceStatus,
  })
  const {
    steamMetadataAssistance,
    canFindMetadataCandidates,
    findSteamMetadataCandidates,
    loadImportedSteamMetadataCandidates,
  } = useSteamMetadataAssistance({
    selectedSteamGame,
    projectMetadata,
    announceStatus,
  })
  const {
    webArtworkDiscovery,
    findWebArtworkCandidates,
    applyWebArtworkCandidate,
  } = useWebArtworkDiscovery({
    selectedSteamGame,
    projectMetadata,
    applyBackgroundImageImport,
    announceStatus,
  })
  const caseInsertBrandingSources = {
    projectMetadata,
    projectLogoAssets,
    projectRatingBadge,
    projectMediaMark,
    projectPlatformMarks,
    projectTechnicalMarks,
  }
  const caseInsertBrandingMarkSync = useCaseInsertBrandingMarkSync({
    editCaseMarks,
    selectedDiscTemplate,
    brandingSources: caseInsertBrandingSources,
    handleProjectMetadataFieldsChange: editCaseMetadata,
    handleRatingBadgeUpload,
    handleRatingBadgeSourceChange,
    handleRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeValueChange,
    handleClearRatingBadgeImage,
    handleMediaMarkUpload,
    handleMediaMarkValueChange,
    handleMediaMarkSourceChange,
    handleMediaMarkThemeChange,
    handleMediaMarkLayoutChange,
    handleClearMediaMarkImage,
    handlePlatformMarkToggle,
    handlePlatformMarkUpload,
    handlePlatformMarkSourceChange,
    handlePlatformMarkThemeChange,
    handlePlatformMarkLayoutChange,
    handleClearPlatformMarkImage,
    handleTechnicalMarkToggle,
    handleTechnicalMarkUpload,
    handleTechnicalMarkSourceChange,
    handleTechnicalMarkLayoutChange,
    handleTechnicalMarkLabelChange,
    handleClearTechnicalMarkImage,
    handleAddTechnicalMarkAsset,
    handleRemoveTechnicalMarkAsset,
  })

  const {
    cancelPreviewPointerDrag,
    previewPointerHandlers,
  } = useDiscPreviewPointerDrag({
    preview: {
      discPreviewRef,
      selectedDiscTemplate,
    },
    background: {
      imageUrl: effectiveBackgroundImageUrl,
      imageSize: backgroundImageSize,
      scale: backgroundScale,
      offset: backgroundOffset,
      coordinateSize: backgroundCoordinateSize,
      begin: beginBackgroundDrag,
      updateOffset: updateBackgroundDragOffset,
      finish: finishBackgroundDrag,
      cancel: cancelBackgroundDrag,
    },
    discText: {
      placement: steamLogoPlacement,
      layout: discTextLayout,
      titleEnabled: discTextSettings.title,
      styles: discTextStyles,
      getTextContent: getCurrentDiscTextContent,
      ...discTextDrag,
    },
    logoAssets: {
      value: visibleLogoAssets, ...logoDrag,
    },
    titleArtwork: { value: visibleTitleArtwork, ...titleArtworkDrag },
    additionalArtwork: { value: visibleAdditionalArtwork, ...artworkDrag },
    ratingBadge: {
      projectMetadata,
      value: visibleRatingBadge,
      ...ratingDrag,
    },
    mediaMark: {
      value: projectMediaMark,
      ...mediaDrag,
    },
    platformMarks: {
      value: projectPlatformMarks,
      ...platformDrag,
    },
    technicalMarks: { value: visibleTechnicalMarks, ...technicalMarkDrag },
  })
  const {
    cancelCaseInsertPreviewPointerDrag,
    caseInsertPreviewPointerHandlers,
  } = useCaseInsertPreviewPointerDrag({
    artworkDraft,
    preview: {
      caseInsertPreviewRef,
      activeTemplatePane: activeCaseInsertTemplatePane,
    },
    caseInsert: projectJewelCase,
  })

  const {
    getCaseInsertPreviewTextRichTextCommandState,
    handleCaseInsertPreviewTextAlignChange,
    handleCaseInsertPreviewTextApplyLayoutPreset,
    handleCaseInsertPreviewTextApplyStylePreset,
    handleCaseInsertPreviewTextAvoidVisualElementsChange,
    handleCaseInsertPreviewTextContentModeChange,
    handleCaseInsertPreviewTextEditComplete,
    handleCaseInsertPreviewTextEnabledChange,
    handleCaseInsertPreviewTextLayoutChange,
    handleCaseInsertPreviewTextResetLayout,
    handleCaseInsertPreviewTextResetStyle,
    handleCaseInsertPreviewTextRichTextCommand,
    handleCaseInsertPreviewTextRichTextKeyboardCommand,
    handleCaseInsertPreviewTextStyleChange,
    handleCaseInsertPreviewTextUseMetadataValue,
    handleCaseInsertPreviewTextValueChange,
  } = createCaseInsertPreviewTextHandlers({
    editSpineText, editSpineTitlePlacement, editTemplateTextContent, projectJewelCase,
    projectMetadata,
    setSelectedCaseInsertTextTarget,
    resetSpineTitleLayout: jewelCaseSpineEditor.handleResetSpineTitleLayout,
    resetTemplateTextBlockLayout:
      caseInsertTemplateEditor.handleResetTextBlockLayout,
  })
  const discGuidedSlotState = {
    background: {
      enabled: isBackgroundArtworkEnabled,
      imageDataUrl: backgroundImageUrl,
      imageSize: backgroundImageSize,
    },
    titleArtwork: projectTitleArtwork,
    metadata: projectMetadata,
    ratingBadge: projectRatingBadge,
    mediaMark: projectMediaMark,
    platformMarks: projectPlatformMarks,
    logoAssets: projectLogoAssets,
    additionalArtwork: projectAdditionalArtwork,
    discText: {
      settings: discTextSettings,
      values: discTextValues,
      valueSources: discTextValueSources,
      titleValue: discTextTitleValue,
      htmlSources: discTextHtmlSources,
    },
  } satisfies DiscGuidedSlotState
  const discGuidedPlaceholderPreview = useDiscGuidedPlaceholderPreview({
    state: discGuidedSlotState,
    workflow: discGuidedWorkflow,
    activePresetState: activeDiscPreset.activePresetState,
    namedActions: {
      choose: slotId => {
        if (!renderedDisc) return
        applicationLifecycleRoot.preferNamedGuide(renderedDisc, slotId)
        if (isNamedArtworkGuideId(slotId) && !projectAdditionalArtwork.enabled) handleAdditionalArtworkEnabledChange(true)
      },
      omit: slotId => handleDiscGuidedDocumentEdit({ kind: 'omit-named-slot', slotId }),
    },
    editSlot: (action, slotId) => handleDiscGuidedDocumentEdit({ kind: 'edit-guided-slot', action, slotId }),
  })

  function getDiscDocumentRenderedOwners() {
    return {
      titleArtwork: projectTitleArtwork, additionalArtwork: projectAdditionalArtwork,
      ratingBadge: projectRatingBadge, mediaMark: projectMediaMark, platformMarks: projectPlatformMarks,
      logoAssets: projectLogoAssets, technicalMarks: projectTechnicalMarks, metadata: projectMetadata,
      discTextSettings, discTextLayout, discTextValues, discTextValueSources,
      discTextTitleValue, discTextHtmlSources, discTextStyles,
    }
  }

  function prepareDiscTemplateChange(next: DiscTemplateState) {
    const basis = readDiscEditorDocumentBasis(applicationLifecycleRoot, renderedDisc)
    if (!basis) return null
    const { fields, template, moved } = planDiscTemplateDocumentEdit(next, getDiscDocumentRenderedOwners(), planDiscTextLayoutClamp)
    const { template: savedTemplate, ...mirrorOwners } = fields
    void savedTemplate
    const workflow = discGuidedWorkflow
    const guided = workflow.activeLayout ? prepareDiscHistoryGuidedAttachment({
      workflow, target: basis.current.project,
      plan: mirrorOwners, template,
    }) : null
    if (workflow.activeLayout && !guided) return null
    return {
      moved,
      apply(projectTemplate: () => void) {
        // Save As may advance the generation while keeping the reviewed document.
        if (finishBackgroundDrag().status !== 'success') return false
        const fresh = readDiscEditorDocumentBasis(applicationLifecycleRoot, basis.current)
        if (!fresh) return false
        return applyDiscEditorDocumentEdit(applicationLifecycleRoot, fresh, { kind: 'template', fields },
          unstable_batchedUpdates, accepted => {
            projectTemplate()
            if (accepted.revision === basis.current.revision) return
            if (guided) activeDiscPreset.restoreActivePresetState(guided.attachment)
            // Stock selection is immediate. Keep geometry recovery for custom dimension edits.
            if (next.selectedDiscTemplateId === 'custom' && selectedDiscTemplateId === 'custom')
              setRestoreGeometry({ id: accepted.id, revision: accepted.revision })
          })
      },
    }
  }

  function handleDiscGuidedDocumentEdit(operation: Extract<DiscEditorDocumentOperation, { kind: 'reset-guided-progress' | 'edit-guided-slot' | 'omit-named-slot' }>) {
    if (finishBackgroundDrag().status !== 'success') return
    const basis = readDiscEditorDocumentBasis(applicationLifecycleRoot, renderedDisc)
    if (!basis) return
    applyDiscEditorDocumentEdit(applicationLifecycleRoot, basis, operation, unstable_batchedUpdates)
  }

  function getGeometryGuardrailState() {
    return {
      discTextSettings,
      discTextValues: metadataBoundDiscTextValues,
      discTextTitle: resolvedDiscTextTitle,
      discTextLayout,
      projectLogoAssets,
      projectMetadata,
      projectRatingBadge,
      projectMediaMark,
      projectPlatformMarks,
      projectTechnicalMarks,
    }
  }

  function currentLayoutOwners(background: NonNullable<typeof renderedDisc>['project']['background']) {
    return {
      background: {
        enabled: background.enabled ?? true,
        scale: background.scale,
        offset: background.offset,
        imageDataUrl: readDiscBackgroundAsset(background.asset),
        imageSource: background.imageSource ?? null,
        imageSize: background.imageSize ?? null,
      },
      titleArtwork: projectTitleArtwork,
      discTextSettings,
      discTextValues,
      discTextValueSources,
      discTextTitleValue,
      discTextHtmlSources,
      discTextLayout,
      discTextStyles,
      logoAssets: projectLogoAssets,
      ratingBadge: projectRatingBadge,
      mediaMark: projectMediaMark,
      platformMarks: projectPlatformMarks,
      technicalMarks: projectTechnicalMarks,
      additionalArtwork: projectAdditionalArtwork,
      metadata: projectMetadata,
    }
  }

  const [peek, setPeek] = useState<ReturnType<typeof previewDiscLayout>>()
  const layoutPreview = peek && peek.current === renderedDisc ? peek : undefined
  const look = layoutPreview?.owners
  function previewLayout(id: string, named?: NamedDiscPreset) {
    if (!id || !renderedDisc || geometryReview) return setPeek(undefined)
    setPeek(previewDiscLayout(renderedDisc, {
      presetId: id, currentState: currentLayoutOwners(renderedDisc.project.background), selectedDiscTemplate,
      clampDiscTextLayout: planDiscTextLayoutClamp,
    }, discGuidedSlotState, named))
  }

  function handleApplyDiscRolePreset(presetId: string, named?: NamedDiscPreset) {
    if (finishBackgroundDrag().status !== 'success') return false
    if (named && named.id === presetId) {
      const result = unstable_batchedUpdates(() => applyNamedDiscPreset(applicationLifecycleRoot, renderedDisc,
        selectedDiscTemplate, named, changed => {
          activeDiscPreset.recordPresetApplication(null, null, true)
          const accepted = getDiscSession()
          if (changed && accepted) presetHistory.remember(accepted)
        }))
      announceStatus(result.message, { wrapDescription: true })
      return result.ok
    }
    const session = getDiscSession()
    if (!session || !applicationLifecycleRoot.canCommitDiscBackground()) return false
    const background = session.project.background
    const currentState = currentLayoutOwners(background)
    const plan = planDiscPresetDocument({
      presetId, currentState, selectedDiscTemplate, clampDiscTextLayout: planDiscTextLayoutClamp,
    })
    const { result } = plan

    if (!result.applied) {
      activeDiscPreset.recordPresetApplication(null, null, false)
      announceStatus('Layout preset is unavailable. Choose another preset.')
      return false
    }

    const preparedBackground: DiscRolePresetBackgroundRestoreState | null = plan.background
    const fields = projectDiscPresetSiblingFields(
      currentState, plan.owners, result.dispatchedOwners, result.activePresetRef ? 'preserve' : 'explicit',
    )
    const guided = getNextDiscGuidedWorkflowForPresetApplication({
      currentWorkflow: restoreSavedDiscGuidedWorkflow(session.project.editor),
      presetId: result.canonicalPresetId ?? result.preset.id,
      applied: true,
      ownerState: discGuidedSlotState,
    })
    const outcome = unstable_batchedUpdates(() => commitPreparedDiscBackgroundCompound(applicationLifecycleRoot, {
      sessionId: session.id, expectedRevision: session.revision,
      operation: { kind: 'asset', background: preparedBackground ? {
        note: background.note,
        enabled: preparedBackground.isBackgroundArtworkEnabled,
        scale: preparedBackground.backgroundScale,
        offset: preparedBackground.backgroundOffset,
        imageDataUrl: preparedBackground.backgroundImageUrl,
        imageSource: preparedBackground.backgroundImageSource,
        imageSize: preparedBackground.backgroundImageSize,
      } : {
        note: background.note, enabled: background.enabled, scale: background.scale,
        offset: background.offset, imageSource: background.imageSource,
        imageSize: background.imageSize, imageDataUrl: readDiscBackgroundAsset(background.asset),
      } },
    }, { kind: 'preset', fields, guidedLayout: createSavedDiscGuidedLayout(guided) }, mirror => {
      if (!mirror.currentInteraction) return
      const accepted = getDiscSession()
      if (accepted?.id === session.id && accepted.revision === session.revision + 1)
        presetHistory.remember(accepted)
      if (preparedBackground) invalidateBackgroundWorkAfterPreset()
      activeDiscPreset.recordPresetApplication(
        result.activePresetRef,
        result.activeResolvedPreset,
        true,
      )

      let announcedFitIssue = false
      if (hasDiscPresetTitleFitImpossibleWarning(result.warnings)) {
        lastAnnouncedImpossibleTitlePresetRef.current =
          result.activePresetRef
        announceStatus(ACTIVE_DISC_PRESET_TITLE_FIT_IMPOSSIBLE_MESSAGE)
        announcedFitIssue = true
      }

      if (hasDiscPresetLegalFitImpossibleWarning(result.warnings)) {
        lastAnnouncedImpossibleLegalPresetRef.current =
          result.activePresetRef
        announceStatus(ACTIVE_DISC_PRESET_LEGAL_FIT_IMPOSSIBLE_MESSAGE)
        announcedFitIssue = true
      }

      if (!announcedFitIssue) announceStatus(`Applied ${result.preset.label} layout preset.`)
    }))
    if (outcome !== 'committed' && outcome !== 'no-op') {
      announceStatus('The Disc preset could not be applied safely.')
      return false
    }
    return true
  }

  function handleRatingBadgeEnabledChange(enabled: boolean) {
    if (activeWorkspace === 'disc' && finishBackgroundDrag().status !== 'success') return
    const nextState = updateRatingBadgeEnabledState(
      projectMetadata,
      projectRatingBadge,
      enabled,
    )
    const nextRatingBadge = clampProjectRatingBadgeToSafeZone(
      nextState.ratingBadge,
      selectedDiscTemplate,
      nextState.metadata,
    )
    const finalRatingBadge = enabled
      ? applyActiveRatingBadgePresetPlacement(
          nextRatingBadge,
          nextState.metadata,
        ) ?? {
          ...nextRatingBadge,
          layout: preserveDiscPointOwnerPlacement(
            nextRatingBadge.layout,
            projectRatingBadge.layout,
          ),
        }
      : nextRatingBadge

    if (activeWorkspace === 'disc') {
      commitDiscPrimaryRating(nextState.metadata, finalRatingBadge)
      return
    }
    editCaseMetadata({ ratingSystem: nextState.metadata.ratingSystem, ratingValue: nextState.metadata.ratingValue })
    setCaseRatingSource(finalRatingBadge)

  }

  function handleSteamLogoPlacementChange(placement: SteamLogoPlacement) {
    if (placement === steamLogoPlacement || finishBackgroundDrag().status !== 'success') return
    if (placement === 'none' || steamLogoPlacement === 'none') {
      changeBannerVisibility(placement)
      return
    }
    const basis = readDiscEditorDocumentBasis(applicationLifecycleRoot, renderedDisc)
    if (!basis || basis.current.project.steamBackupLogo.placement !== steamLogoPlacement) return
    const artwork = planTitleArtworkLayoutForPlacement(placement)
    const layout = planDiscTextForSteamLogoPlacement(placement)
    applyDiscEditorDocumentEdit(applicationLifecycleRoot, basis, {
      kind: 'flip-banner', placement, artworkLayout: artwork.layout, discTextLayout: layout,
    }, unstable_batchedUpdates, () => {
      invalidateTitleArtworkImport()
    })
  }

  function planRatingBadgeForMetadata(metadata: ProjectMetadata) {
    const clamped = clampProjectRatingBadgeToSafeZone(projectRatingBadge, selectedDiscTemplate, metadata)
    return applyActiveRatingBadgePresetPlacement(clamped, metadata) ?? { ...clamped, layout: projectRatingBadge.layout }
  }

  function commitDiscPrimaryRating(metadata: ProjectMetadata, badge: ProjectRatingBadge, completeSlot = isDiscGuidedRatingBadgeOwnerSatisfied(metadata, badge)) {
    return commitDiscRatingEdit({
      kind: 'primary-rating', system: metadata.ratingSystem, value: metadata.ratingValue,
      layout: badge.layout, uskLayout: badge.uskBadge.layout, completeSlot,
    })
  }

  function commitDiscRatingEdit(edit: Extract<DiscEditorDocumentOperation, { kind: 'primary-rating' | 'rating-appearance' }>) {
    const snapshot = applicationLifecycleRoot.getStateSnapshot()
    const session = snapshot.state.activeSession
    const rendered = applicationCommandSnapshot.lifecycle.activeSession
    if (!applicationLifecycleRoot.canCommitDiscBackground() || session?.kind !== 'disc' ||
        session.id !== rendered?.id || session.revision !== rendered.revision ||
        !normalizedProjectValueMatches(session.project.metadata, projectMetadata) ||
        !normalizedProjectValueMatches(session.project.ratingBadge, projectRatingBadge)) return false
    return applyDiscEditorDocumentEdit(applicationLifecycleRoot, { current: session, expectedGeneration: snapshot.generation }, edit, unstable_batchedUpdates)
  }

  function handleDisplayedMetadataFieldsChange(fields: Partial<Pick<ProjectMetadata, 'ratingSystem' | 'ratingValue'>>) {
    if (activeWorkspace === 'caseInsert') {
      editCaseMetadata(fields)
      return
    }
    if (finishBackgroundDrag().status !== 'success') return
    const metadata = { ...projectMetadata, ...fields }
    commitDiscPrimaryRating(metadata, planRatingBadgeForMetadata(metadata))
  }

  function handleProjectMetadataChange(field: keyof ProjectMetadata, value: string) {
    if (activeWorkspace === 'caseInsert') {
      editCaseMetadata({ [field]: value })
      return
    }
    if (field === 'ratingSystem' || field === 'ratingValue') {
      handleDisplayedMetadataFieldsChange({ [field]: value })
      return
    }
    if (finishBackgroundDrag().status !== 'success') return
    const snapshot = applicationLifecycleRoot.getStateSnapshot()
    const session = snapshot.state.activeSession
    if (!applicationLifecycleRoot.canCommitDiscBackground() || session?.kind !== 'disc' ||
        session !== applicationCommandSnapshot.lifecycle.activeSession ||
        !normalizedProjectValueMatches(projectMetadata, session.project.metadata)) return
    const basis = { current: session, expectedGeneration: snapshot.generation }
    const metadata = { ...projectMetadata, [field]: value }
    const { layout } = planDiscMetadataTextLayouts([field], metadata)
    const [key] = getDiscTextKeysForProjectMetadataField(field)
    const completeSlot = getSatisfiedDiscGuidedSlotIdsForMetadataAction({ ...discGuidedSlotState, metadata }, [field]).length > 0
    applyDiscEditorDocumentEdit(applicationLifecycleRoot, basis, {
      kind: 'game-text-field', field, value, completeSlot,
      ...(key && layout[key] !== discTextLayout[key] && { textLayout: layout[key] }),
    }, unstable_batchedUpdates)
  }

  function commitDiscMetadataSuggestions(rating: RatingBoardCandidate | null, legal: LegalTextCandidate | null) {
    if (finishBackgroundDrag().status !== 'success') return false
    const snapshot = applicationLifecycleRoot.getStateSnapshot()
    const session = snapshot.state.activeSession
    const rendered = applicationCommandSnapshot.lifecycle.activeSession
    if (!applicationLifecycleRoot.canCommitDiscBackground() || session?.kind !== 'disc' ||
        session.id !== rendered?.id || session.revision !== rendered.revision ||
        !normalizedProjectValueMatches(session.project.metadata, projectMetadata) ||
        !normalizedProjectValueMatches(session.project.ratingBadge, projectRatingBadge)) return false
    const plan = planDiscMetadataSuggestions(getDiscDocumentRenderedOwners(), rating, legal,
      selectedDiscTemplate, steamLogoPlacement, activeDiscPreset.getActivePresetState())
    return applyDiscEditorDocumentEdit(applicationLifecycleRoot, { current: session, expectedGeneration: snapshot.generation },
      plan.edit, unstable_batchedUpdates, accepted => {
        if (accepted.revision === session.revision) return
        activeDiscPreset.restoreActivePresetState(plan.presetState)
      })
  }

  function applyRatingCandidateToProject(
    candidate: RatingBoardCandidate,
    options: SteamMetadataApplyOptions = {},
  ) {
    const applyDiscVisualDefaults = options.applyDiscVisualDefaults ?? true

    if (!candidate.canApply) {
      announceStatus('That rating candidate is informational only.')
      return
    }

    const shouldApplyAsSupplementalUsk =
      applyDiscVisualDefaults &&
      options.mode !== 'primary' &&
      candidate.applyKind === 'rating' &&
      candidate.ratingSystem === 'USK' &&
      projectMetadata.ratingSystem === 'PEGI'

    if (shouldApplyAsSupplementalUsk) {
      const accepted = applyDiscSupplementalUskAction(candidate.ratingValue, true)
      if (!accepted) return

      if (options.announce ?? true) {
        announceStatus(
          `Applied ${candidate.boardLabel} ${candidate.displayRating} as an additional badge alongside PEGI.`,
        )
      }
      return
    }

    if (applyDiscVisualDefaults) {
      if (!commitDiscMetadataSuggestions(candidate, null)) return
    } else {
      editCaseMetadata({ ratingSystem: candidate.ratingSystem, ratingValue: candidate.ratingValue })
    }

    if (options.announce ?? true) announceStatus(
      candidate.applyKind === 'none'
        ? `Using no rating badge value from ${candidate.boardLabel} candidate.`
        : `Applied ${candidate.boardLabel} ${candidate.displayRating} to rating metadata.`,
    )
  }

  function announceAutoAppliedMetadataCandidates(
    ratingCandidate: RatingBoardCandidate | null,
    legalCandidate: LegalTextCandidate | null,
    options: { applyDiscVisualDefaults?: boolean } = {},
  ) {
    const statusMessage = getAutoAppliedMetadataCandidateStatusMessage(
      ratingCandidate,
      legalCandidate,
      options,
    )

    if (statusMessage) announceStatus(statusMessage)
  }

  function autoApplySteamMetadataCandidates(
    result: SteamMetadataCandidateDiscoveryResult,
    options: { applyDiscVisualDefaults?: boolean } = {},
  ) {
    const applyDiscVisualDefaults = options.applyDiscVisualDefaults ?? true
    const {
      ratingCandidate,
      legalCandidate,
      metadataFields,
    } = createSteamMetadataAutoApplyPlan({
      metadataCandidateResult: result,
      projectMetadata,
    })

    if (applyDiscVisualDefaults && (ratingCandidate || legalCandidate)) {
      if (!commitDiscMetadataSuggestions(ratingCandidate, legalCandidate)) return
    } else if (Object.keys(metadataFields).length > 0) {
      editCaseMetadata(metadataFields)
    }

    announceAutoAppliedMetadataCandidates(ratingCandidate, legalCandidate, {
      applyDiscVisualDefaults,
    })
  }

  async function handleFindAndApplySteamMetadataCandidates(
    options: { applyDiscVisualDefaults?: boolean } = {},
  ) {
    await findSteamMetadataCandidates((result) => {
      autoApplySteamMetadataCandidates(result, options)
      if (options.applyDiscVisualDefaults === false) {
        caseInsertBrandingMarkSync.scheduleCaseInsertBrandingMarkSlotSync()
      }
    })
  }

  function handleApplyRatingCandidate(
    candidate: RatingBoardCandidate,
    options?: { mode?: 'primary' | 'supplemental-usk' },
  ) {
    applyRatingCandidateToProject(candidate, options)
  }

  function applyDiscSupplementalUskAction(ratingValue: string, applySuggestion: boolean) {
    const basis = applicationLifecycleRoot.getStateSnapshot()
    const disc = basis.state.activeSession
    if (disc?.kind !== 'disc' || basis.state.visibleWorkspace !== 'disc') return false
    const planned = planDiscSupplementalUskEdit(disc.project.ratingBadge ?? projectRatingBadge,
      applySuggestion ? {
        kind: 'apply-suggestion', metadata: disc.project.metadata ?? projectMetadata, ratingValue,
        selectedDiscTemplate, presetState: activeDiscPreset.getActivePresetState(),
      } : { kind: 'choose-value', ratingValue })
    let accepted = false
    unstable_batchedUpdates(() => {
      const result = applicationLifecycleRoot.commitDiscSupplementalUsk({
        sessionId: disc.id, expectedGeneration: basis.generation, ratingValue: planned.badge.uskBadge.ratingValue,
        ...(applySuggestion ? { placement: { layout: planned.badge.layout, uskLayout: planned.badge.uskBadge.layout } } : {}),
      })
      const now = applicationLifecycleRoot.getStateSnapshot()
      const current = now.state.activeSession
      if ((result !== 'committed' && result !== 'no-op') || current?.kind !== 'disc' ||
          current.id !== disc.id || now.state.visibleWorkspace !== 'disc') return
      const badge = current.project.ratingBadge
      if (!badge) return
      accepted = (result === 'committed' ? basis.generation + 1 : basis.generation) === now.generation
      if (accepted && planned.placementApplication) {
        activeDiscPreset.recordTargetedPresetApplication(planned.placementApplication)
      }
    })
    return accepted
  }

  function handleDiscSupplementalUskValueChange(ratingValue: string) {
    applyDiscSupplementalUskAction(ratingValue, false)
  }

  function handleApplyCaseInsertRatingCandidate(
    candidate: RatingBoardCandidate,
    options?: { mode?: 'primary' | 'supplemental-usk' },
  ) {
    applyRatingCandidateToProject(candidate, {
      ...options,
      applyDiscVisualDefaults: false,
    })
    caseInsertBrandingMarkSync.scheduleCaseInsertBrandingMarkSlotSync()
  }

  function handleApplyLegalCandidate(candidate: LegalTextCandidate) {
    if (commitDiscMetadataSuggestions(null, candidate)) {
      announceStatus('Applied suggested legal text and enabled curved copyright text.')
    }
  }

  function handleApplyCaseInsertLegalCandidate(candidate: LegalTextCandidate) {
    const session = applicationLifecycleRoot.getLifecycleState().activeSession
    if (session?.kind !== 'caseInsert') return
    const result = applicationLifecycleRoot.commitCaseLegalSuggestion({
      sessionId: session.id, expectedRevision: session.revision, text: candidate.text,
    })
    if (result !== 'committed' && result !== 'no-op') return
    announceStatus('Applied suggested legal text to metadata and tray card.')
  }

  async function handleCopyLegalCandidate(candidate: LegalTextCandidate) {
    if (!navigator.clipboard?.writeText) {
      announceStatus('Clipboard copy is unavailable in this runtime. The legal text field remains editable.')
      return
    }

    try {
      await navigator.clipboard.writeText(candidate.text)
      announceStatus('Copied suggested legal text.')
    } catch (error) {
      announceStatus(`Copying legal text failed: ${String(error)}`)
    }
  }

  function resetDiscProjectState() {
    cancelPreviewPointerDrag()
    cancelCaseInsertPreviewPointerDrag()
    activeDiscPreset.clearActivePreset()

    resetDiscTemplateState()
    invalidateSteamBannerImport()
    clearSelectedArtwork()
    resetProjectLogoAssets(defaultDiscTemplate)
    invalidateTitleArtworkImport()
    invalidateAdditionalArtworkImport()
    resetProjectRatingBadge(defaultDiscTemplate)
    resetCaseMediaSource(defaultDiscTemplate)
    resetCasePlatformSources()
    resetCaseTechnicalSources()
    resetSteamImportState()
    resetLocalSteamScreenshotSearch()
  }

  function resetCaseInsertProjectState() {
    cancelCaseInsertPreviewPointerDrag()
    resetSteamImportState()
    activeDiscPreset.clearActivePreset()

    resetProjectLogoAssets(defaultDiscTemplate)
    resetProjectRatingBadge(defaultDiscTemplate)
    resetCaseMediaSource(defaultDiscTemplate)
    resetCasePlatformSources()
    resetCaseTechnicalSources()
    invalidateAdditionalArtworkImport()
    setActiveCaseInsertTemplatePane('cover')
    setActiveCaseInsertNavigationSurface('front')
  }

  function handleCaseInsertNavigationSurfaceChange(
    surfaceId: CaseInsertNavigationSurfaceId,
  ) {
    const route = getCaseInsertNavigationRoute(surfaceId)

    setActiveCaseInsertNavigationSurface(route.navigationSurfaceId)
    setActiveCaseInsertTemplatePane(route.caseInsertPane)
  }

  async function dispatchApplicationCommand(commandId: ApplicationCommandId) {
    const result = await applicationLifecycleRoot.dispatch(commandId)
    publishApplicationCommandFeedback(result, {
      announceStatus,
      setHomeStatusMessage,
    })
    return result
  }

  async function dispatchNewProject(
    commandId: 'project.new-disc' | 'project.new-case',
  ) {
    await dispatchApplicationCommand(commandId)
  }

  async function handleNewProject() {
    await dispatchNewProject('project.new-disc')
  }

  async function handleStartNewDiscProject() {
    await dispatchNewProject('project.new-disc')
  }

  async function handleOpenCaseInsertEditor() {
    await dispatchNewProject('project.new-case')
  }

  async function handleReturnToHome() {
    await dispatchApplicationCommand('workspace.return-home')
  }

  async function handleResumeProject() {
    await dispatchApplicationCommand('project.resume')
  }

  async function handleSwitchToCaseInsertFromDisc() {
    await dispatchNewProject('project.new-case')
  }

  async function handleSteamImport(appId: number) {
    if (activeWorkspace !== 'disc' && activeWorkspace !== 'caseInsert') return
    const applyDiscVisualDefaults = activeWorkspace === 'disc'

    clearSelectedArtwork()

    await runSteamImport(appId, async (importedState, request) => {
      const metadataCandidateResult = buildSteamMetadataCandidatesFromImportedGame(
        importedState.importedGame,
      )
      const {
        isDifferentSelectedSteamGame,
        autoRatingCandidate,
        autoLegalCandidate,
        nextProjectMetadata,
        shouldResetGameScopedRating,
        shouldResetGameScopedLegal,
        shouldUpdateCopyrightDiscTextSource,
      } = createSteamImportMetadataPlan({
        importedGame: importedState.importedGame,
        selectedSteamGame,
        projectMetadata,
        metadataCandidateResult,
      })
      const preparedDiscVisualImport = applyDiscVisualDefaults
        ? await prepareSteamDiscVisualDefaultImport({
          importedGame: importedState.importedGame,
          nextProjectMetadata,
          shouldUpdateCopyrightDiscTextSource,
          projectPlatformMarks,
          selectedDiscTemplate,
          selectedSteamGame,
          prepareSteamTitleArtworkImport,
        })
        : null
      const caseInsertTitleArtworkSeed = activeWorkspace === 'caseInsert'
        ? await createSteamCaseInsertTitleArtworkSeed(importedState.importedGame)
        : null
      const caseInsertBackCoverCopyFit = activeWorkspace === 'caseInsert'
        ? createFittedSteamBackCoverCopy(importedState.importedGame, {
          legalText: nextProjectMetadata.copyrightText,
        })
        : null

      return () => {
        if (activeWorkspace === 'disc' && preparedDiscVisualImport) {
          // The async hook has just admitted the session/content revision. A
          // same-content Save As can change generation while the PNG decodes.
          const basis = readDiscEditorDocumentBasis(applicationLifecycleRoot, renderedDisc)
          if (!basis || basis.current.id !== request.sessionId ||
              basis.current.revision !== request.contentRevision || importedState.importedGame.appId !== appId) return 'declined' as const
          const plan = planDiscSteamDocumentImport(preparedDiscVisualImport, {
            isDifferentSelectedSteamGame, autoRatingCandidate, autoLegalCandidate, nextProjectMetadata,
            shouldResetGameScopedRating, shouldResetGameScopedLegal, shouldUpdateCopyrightDiscTextSource,
          }, getDiscDocumentRenderedOwners(), selectedDiscTemplate, steamLogoPlacement,
          activeDiscPreset.getActivePresetState())
          let changed = false
          const committed = applyDiscEditorDocumentEdit(applicationLifecycleRoot, basis, {
            kind: 'steam-import', expectedRevision: request.contentRevision, after: plan.after,
          }, unstable_batchedUpdates, accepted => {
            changed = accepted.revision !== basis.current.revision
            if (changed) {
              activeDiscPreset.restoreActivePresetState(plan.presetState)
            }
            loadImportedSteamMetadataCandidates(importedState.importedGame)
            clearSteamSearchResults()
          })
          if (!committed) throw new Error('The checked Disc import could not be applied.')
          announceStatus(importedState.statusMessage)
          announceStatus(plan.titleArtworkStatusMessage)
          announceStatus(preparedDiscVisualImport.platform.statusMessage)
          announceAutoAppliedMetadataCandidates(autoRatingCandidate, plan.autoLegalCandidate, { applyDiscVisualDefaults })
          return changed ? 'committed' as const : 'no-op' as const
        }
        if (activeWorkspace === 'caseInsert') {
          const basis = readCaseSteamDocumentBasis(applicationLifecycleRoot, caseDocument)
          if (!basis || basis.current.id !== request.sessionId ||
              basis.current.revision !== request.contentRevision || importedState.importedGame.appId !== appId) return 'declined' as const
          const plan = planCaseSteamDocumentImport({
            current: { caseInsert: readProjectJewelCase(), game: basis.current.project.game, savedAt: basis.current.project.savedAt,
              editor: { activeCaseInsertTemplatePane } },
            importedGame: importedState.importedGame,
            titleArtworkSeed: caseInsertTitleArtworkSeed,
            metadataPlan: {
              isDifferentSelectedSteamGame, autoRatingCandidate, autoLegalCandidate, nextProjectMetadata,
              shouldResetGameScopedRating, shouldResetGameScopedLegal, shouldUpdateCopyrightDiscTextSource,
            },
            brandingSources: {
              projectMetadata, projectLogoAssets, projectRatingBadge, projectMediaMark, projectPlatformMarks, projectTechnicalMarks,
            },
          })
          let acceptedChange = false
          const committed = applyCaseSteamDocumentImport(applicationLifecycleRoot, {
            sessionId: request.sessionId, expectedRevision: request.contentRevision,
            expectedGeneration: basis.expectedGeneration, proposed: plan.project,
          }, unstable_batchedUpdates, changed => {
            acceptedChange = changed
            if (changed) setCaseRatingSource(plan.ratingBadge)
            loadImportedSteamMetadataCandidates(importedState.importedGame)
            clearSteamSearchResults()
          })
          if (!committed) throw new Error('The checked Case import could not be applied.')
          announceStatus(importedState.statusMessage)
          caseInsertBackCoverCopyFit?.warnings.forEach(warning => announceStatus(warning))
          if (caseInsertTitleArtworkSeed) announceStatus(caseInsertTitleArtworkSeed.statusMessage)
          announceAutoAppliedMetadataCandidates(autoRatingCandidate, autoLegalCandidate, { applyDiscVisualDefaults })
          announceStatus(plan.backCoverStatus, { wrapDescription: true })
          return acceptedChange ? 'committed' as const : 'no-op' as const
        }
        return 'declined' as const
      }
    })
  }

  const [selectExportDiscContent] = useState(createDiscTextContentSelector)
  function captureDiscRender(session: DiscProjectSession) {
    const template = readSavedDiscTemplate(session.project.template)
    const game = session.project.game
    const metadata = normalizeProjectMetadata(session.project.metadata, session.project.title, game.selectedSteamGame?.appId)
    const content = selectExportDiscContent(session.project.discText, session.project.game.selectedSteamGame?.appId, session.project.metadata)
    return {
      ...createDiscPngExportInput({
        selectedDiscTemplateId: template.selectedDiscTemplateId,
        selectedDiscTemplate: template.selectedDiscTemplate,
        ...captureDiscBackgroundExportInput(session.project.background),
        ...captureDiscPngLayout(session.project, {
          discTextSettings: content.settings,
          discTextLayout: readCommittedDiscTextLayout(session.project.discText?.layout,
            session.project.steamBackupLogo.placement, template.selectedDiscTemplate),
          projectRatingBadge: readCommittedRatingBadge(session.project.ratingBadge, template.selectedDiscTemplate, metadata),
        }),
        selectedSteamGame: game.selectedSteamGame,
        manualGameTitle: game.manualTitle,
        steamLogoPlacement: session.project.steamBackupLogo.placement,
        ...readDiscBannerAppearance(session.project.steamBackupLogo, DEFAULT_STEAM_BANNER_LOCKUP_IMAGE_URL),
        projectLogoAssets: readCommittedLogoAssets(session.project.logoAssets, template.selectedDiscTemplate),
        projectTitleArtwork: normalizeProjectTitleArtwork(session.project.titleArtwork, template.selectedDiscTemplate, session.project.steamBackupLogo.placement),
        projectMetadata: metadata,
        projectMediaMark: readCommittedMediaMark(session.project.mediaMark, template.selectedDiscTemplate),
        projectPlatformMarks: readCommittedPlatformMarks(session.project.platformMarks, template.selectedDiscTemplate),
        projectTechnicalMarks: readCommittedTechnicalMarks(session.project.technicalMarks, template.selectedDiscTemplate),
        exportGuides: readDiscExportGuides(session.project.export),
        resolvedDiscTextTitle: resolveMetadataBoundDiscTextTitle(content.titleValue, metadata, content.valueSources),
        projectDiscNumberArtwork: normalizeProjectDiscNumberArtwork(session.project.discNumberArtwork),
        projectAdditionalArtwork: normalizeProjectAdditionalArtwork(session.project.additionalArtwork, template.selectedDiscTemplate),
        discTextValues: content.values,
        discTextValueSources: content.valueSources,
        discTextHtmlSources: content.htmlSources,
        discTextStyles: content.styles,
      }),
      getPreviewSize: () => getBackgroundCoordinateSize(
        session.project.background.offset,
        getDiscPngExportPreviewWidth(
          discPreviewRef.current,
          getDiscTemplateExportPreviewFallbackSize(template.selectedDiscTemplate),
        ),
        openingDiscSize,
      ),
    }
  }

  const fixDiscReadability = useDiscReadability({
    session: renderedDisc,
    selected: selectedDiscTextKey,
    capture: session => {
      const { exportInput, getPreviewSize } = captureDiscRender(session)
      return { ...exportInput, previewSize: getPreviewSize() }
    },
    commit: applyReadableTextStyle,
    announce: message => announceStatus(message, { kind: 'text', toastOnly: true }),
  })

  async function handleSaveProject() {
    await dispatchApplicationCommand('project.save')
  }

  const guidedStart = useGuidedStart()
  const applicationLifecycleRoot = useApplicationLifecycleRoot({
    caseInsertContinuousEdit: artworkDraft,
    open: {
      stageCandidate: () => stageAppProjectOpen({
      openDialog: async (options) => open({
        multiple: options.multiple,
        filters: options.filters?.map((filter) => ({
          name: filter.name,
          extensions: [...filter.extensions],
        })),
      }),
      readProjectFileCommand: readProjectFile,
      recognizeProjectFileFormatCommand: recognizeProjectFileFormat,
      decodeProjectPackageFileCommand: decodeProjectPackageFile,
      defaultSteamBannerLockupImageUrl:
        DEFAULT_STEAM_BANNER_LOCKUP_IMAGE_URL,
      resolveBackgroundImageSize: async (imageDataUrl) =>
        inspectArtwork(await loadImage(imageDataUrl)),
      caseInsertBrandingSources,
    }),
      prepareEditorAggregateApply: (candidate) =>
        createApplicationEditorAggregateApplier({
        batchReactUpdates: (apply) => unstable_batchedUpdates(apply),
        shell: {
          setActiveWorkspace,
          setHomeStatusMessage,
          restoreCaseInsertRoute: (pane, surface) => {
            setActiveCaseInsertTemplatePane(pane)
            setActiveCaseInsertNavigationSurface(surface)
          },
        },
        discProject: {
          restoreDiscTemplateState,
        },
        transientEditor: {
          clearPreviewSelections: () => {
            setSelectedCaseInsertTextTarget(null)
            setSelectedDiscTextKey(null)
          },
          clearDiscArtworkSelection: clearSelectedArtwork,
          clearDiscLocalScreenshotResults: clearLocalSteamScreenshotResults,
          restoreActiveDiscPresetState:
            activeDiscPreset.restoreActivePresetState,
        },
        }).prepare(candidate),
    },
    save: {
      saveDialog: async (options) => save({
        defaultPath: options.defaultPath,
        filters: options.filters.map((filter) => ({
          name: filter.name,
          extensions: [...filter.extensions],
        })),
      }),
      packageWrite: Object.freeze({
        encodeAndWrite: encodeAndWriteProjectPackageFile,
      }),
    },
    replacement: {
      promptForReplacementDecision: replacementPrompt.requestDecision,
    },
    newProject: {
      readSeed: guidedStart.readSeed,
      createBlankProject: (kind) => kind === 'disc'
        ? createBlankDiscSavedProject()
        : createBlankJewelCaseSavedProject(),
      prepareEditorApply: (kind, project, seed) => prepareNewProjectEditorApply({
        batchReactUpdates: (apply) => unstable_batchedUpdates(apply),
        resetDiscProject: () => {
          resetDiscProjectState()
          if (seed && project.template.type === 'disc') {
            restoreDiscTemplateState(readSavedDiscTemplate(project.template))
            activeDiscPreset.restoreActivePresetState(seed.preset)
          }
        },
        resetCaseProject: resetCaseInsertProjectState,
        setActiveWorkspace,
        setHomeStatusMessage,
      }, kind, project),
    },
    workspaceNavigation: {
      prepareWorkspaceApply: (destination) =>
        prepareApplicationWorkspaceNavigationApply({
          batchReactUpdates: (apply) => unstable_batchedUpdates(apply),
          cancelActivePointerGestures: () => {
            cancelPreviewPointerDrag()
            cancelCaseInsertPreviewPointerDrag()
          },
          setActiveWorkspace,
          restoreCaseInsertRoute: (pane, surface) => {
            setActiveCaseInsertTemplatePane(pane)
            setActiveCaseInsertNavigationSurface(surface)
          },
          requestFocus: (requestedDestination) => {
            workspaceFocusRequestRef.current = requestedDestination
          },
        }, destination),
    },
    exportPng: {
      getCaseInsertAdapter: () => activeWorkspace === 'caseInsert'
        ? Object.freeze({
            kind: 'caseInsert',
            physicalTarget: activeCaseInsertTemplatePane === 'cover'
              ? 'case-cover-sheet'
              : 'case-tray-card',
            captureInvocation: session => ({
              ...createCaseInsertPngExportInput({
                caseInsert: caseInsertDocumentView(session.project.caseInsert),
                activeTemplatePane: activeCaseInsertTemplatePane,
                projectMetadata: normalizeProjectMetadata(session.project.metadata, session.project.game.manualTitle, session.project.game.selectedSteamGame?.appId),
                projectLogoAssets,
                projectRatingBadge,
                projectMediaMark,
                projectPlatformMarks,
                projectTechnicalMarks,
              }),
              saveDialog: save,
              confirmDialog: confirm,
              writePngFileCommand: writePngFile,
              buildPreflightSummary: buildCaseInsertExportPreflightSummary,
              exportPngBytes: exportCaseInsertPngBytes,
            }),
          })
        : null,
      getDiscAdapter: () => activeWorkspace === 'disc'
        ? Object.freeze({
          kind: 'disc',
          physicalTarget: 'disc-label',
          captureInvocation: session => {
            return {
              ...captureDiscRender(session),
              saveDialog: save,
              confirmDialog: confirm,
              writePngFileCommand: writePngFile,
              buildPreflightSummary: buildExportPreflightSummary,
              exportPngBytes: exportDiscLabelPngBytes,
            }
          },
        })
        : null,
    },
  })
  const applicationCommandSnapshot = useSyncExternalStore(
    applicationLifecycleRoot.subscribe,
    applicationLifecycleRoot.getSnapshot,
    applicationLifecycleRoot.getSnapshot,
  )
  const presetHistory = usePresetHistory(applicationCommandSnapshot.lifecycle.activeSession ?? null)
  const caseInsertPresetPresentation = casePresetControls(applicationLifecycleRoot, dispatch =>
    publishApplicationCommandFeedback(dispatch, { announceStatus, setHomeStatusMessage }), stepCaseHistory)
  const exportPngDisabled =
    !applicationCommandSnapshot.capabilities['export.png'].canExecute
  const getWorkflowFallbackFocus = useCallback(() => {
    if (activeWorkspace === 'disc') return discEditorHeadingRef.current
    if (activeWorkspace === 'caseInsert') return caseEditorHeadingRef.current
    return document.getElementById('home-title')
  }, [activeWorkspace])
  const workflowNavigationRouter = useApplicationWorkflowNavigationRouter({
    environment: {
      sessionId: applicationCommandSnapshot.lifecycle.activeSession?.id ?? null,
      workspaceId: activeWorkspace === 'disc'
        ? 'workspace.disc'
        : activeWorkspace === 'caseInsert'
          ? 'workspace.case'
          : null,
      surfaceId: activeWorkspace === 'disc'
        ? 'surface.disc'
        : activeWorkspace === 'caseInsert'
          ? activeCaseInsertNavigationSurface === 'front'
            ? 'surface.case.front'
            : activeCaseInsertNavigationSurface === 'back'
              ? 'surface.case.back'
              : 'surface.case.spine'
          : null,
      lifecycleTransitionActive:
        applicationCommandSnapshot.busy.occupiedScopes.includes(
          'lifecycle.transition',
        ),
      applicationModalActive,
    },
    getFallbackFocus: getWorkflowFallbackFocus,
    focusApplicationSurface: focusApplicationEditorSurface,
    onCapabilitiesChanged:
      applicationLifecycleRoot.refreshCommandCapabilities,
  })
  useApplicationTerminationIngress({ announceStatus, setHomeStatusMessage, applicationModalActive }, !draft)

  const applicationHelp = useApplicationHelp({
    getFallbackFocus: getWorkflowFallbackFocus,
    announceStatus,
    setHomeStatusMessage,
    closeWorkflow: workflowNavigationRouter.controller.closeActiveWorkflow,
    modalActive: applicationModalActive,
  })
  useApplicationMenuCommandIngress({
    announceStatus,
    setHomeStatusMessage,
    workflowNavigation: workflowNavigationRouter.menuPort,
    informational: applicationHelp.menuPort,
  }, !draft)
  useApplicationDocumentSelectionOwnership(!draft)

  const flow = useGuidedSteps(
    draft, handleCaseInsertNavigationSurfaceChange, activeDiscPreset.getActivePresetState,
    handleExportPng, exportPngDisabled,
    isSteamSearchLoading || isSteamImportLoading || isArtworkLoading ||
      !!geometryReview || (isCustomDiscTemplate && customDimensionFields.some(field => field.messages.length > 0)),
    projectMetadata.title || manualGameTitle, statusToasts.at(-1)?.message,
    () => {
      setSelectedCaseInsertTextTarget(null)
      setSelectedDiscTextKey(null)
    },
  )
  const renderedSessionId = applicationCommandSnapshot.lifecycle.activeSession?.id
  const historyProjectionPending =
    applicationLifecycleRoot.getStateSnapshot().discHistoryProjectionPending === true
  const caseSteamProjectionPending =
    applicationLifecycleRoot.getStateSnapshot().caseSteamProjectionPending === true
  useLayoutEffect(() => {
    if (activeWorkspace === 'home') return
    const lifecycle = applicationLifecycleRoot.getStateSnapshot()
    const session = lifecycle.state.activeSession
    if (!session || session.id !== renderedSessionId || session.kind !== activeWorkspace) return

    if (activeWorkspace === 'disc') {
      if (!renderedDisc || renderedDisc.id !== session.id || renderedDisc.project !== session.project) return
      if (lifecycle.discHistoryProjectionPending) {
        applicationLifecycleRoot.acknowledgeDiscDocumentRender({
          sessionId: renderedDisc.id, expectedGeneration: lifecycle.generation, project: renderedDisc.project,
        })
        return
      }
    } else if (lifecycle.caseSteamProjectionPending) {
      if (caseDocument) applicationLifecycleRoot.acknowledgeCaseSteamProjection({
        sessionId: session.id, expectedGeneration: lifecycle.generation, document: caseDocument,
      })
      return
    }
    applicationLifecycleRoot.synchronizeCurrentEditorRoute({
      sessionId: session.id,
      kind: activeWorkspace,
      route: activeWorkspace === 'disc'
        ? { workspace: 'disc' }
        : {
            workspace: 'caseInsert',
            surface: activeCaseInsertNavigationSurface,
          },
    })
  }, [
    activeCaseInsertNavigationSurface,
    activeWorkspace,
    applicationLifecycleRoot,
    renderedDisc,
    caseSteamProjectionPending,
    caseDocument,
    historyProjectionPending,
    renderedSessionId,
  ])

  function stepDiscHistory(direction: 'undo' | 'redo') {
    return stepProjectedDiscHistory(applicationLifecycleRoot, direction, {
      batch: unstable_batchedUpdates,
      setTemplate: restoreDiscTemplateState,
      prepareGuidedAttachment(workflow, target, plan, current) {
        if (renderedDisc?.project !== current) return null
        const template = plan.template ? readDiscHistoryTemplate(plan.template) : selectedDiscTemplate
        if (!template) return null
        const prepared = prepareDiscHistoryGuidedAttachment({
          workflow, target, plan, template,
        })
        return prepared ? () => {
          activeDiscPreset.restoreActivePresetState(prepared.attachment)
        } : null
      },
    })
  }

  const canRestoreGeometry = activeWorkspace === 'disc' && !!restoreGeometry &&
    renderedDisc?.id === restoreGeometry.id && renderedDisc.revision === restoreGeometry.revision
  if (restoreGeometry && !canRestoreGeometry) setRestoreGeometry(null)

  function restorePreviousGeometry() {
    if (finishBackgroundDrag().status !== 'success') return
    const current = getDiscSession()
    if (!restoreGeometry || current?.id !== restoreGeometry.id || current.revision !== restoreGeometry.revision) return
    if (stepDiscHistory('undo') === 'committed') {
      setRestoreGeometry(null)
      announceStatus('Previous disc layout restored.')
    } else {
      announceStatus('The previous disc layout is unavailable.')
    }
  }

  useLayoutEffect(() => connectDiscHistoryDiagnostic?.(stepDiscHistory))

  function stepCaseHistory(direction: 'undo' | 'redo') {
    return stepProjectedCaseHistory(applicationLifecycleRoot, direction, caseDocument,
      unstable_batchedUpdates, target => {
        if (!target.metadata) return
        const metadata = target.metadata
        const enabled = shouldEnableCaseHistoryRating(target)
        setCaseRatingSource(current => updateRatingBadgeEnabledState(metadata, current, enabled).ratingBadge)
      })
  }
  useLayoutEffect(() => connectCaseHistoryDiagnostic?.(stepCaseHistory))

  useLayoutEffect(() => {
    const destination = workspaceFocusRequestRef.current
    if (!destination) return
    workspaceFocusRequestRef.current = null

    const target = destination.workspace === 'home'
      ? document.getElementById('home-resume-project') ??
        document.getElementById('home-title')
      : document.getElementById(
          destination.workspace === 'disc'
            ? 'disc-editor-heading'
            : 'case-insert-editor-heading',
        )
    target?.focus({ preventScroll: true })
  })

  async function handleLoadProject() {
    await dispatchApplicationCommand('project.open')
  }

  async function handleExportPng() {
    await dispatchApplicationCommand('export.png')
  }

  const displayedDisc = applicationCommandSnapshot.lifecycle.activeSession
  const gamePanelProps: GamePanelProps = {
    manualGameTitle: displayedDisc?.kind === 'disc' ? displayedDisc.project.game.manualTitle : manualGameTitle,
    projectMetadata: displayedDisc?.kind === 'disc' ? displayedDisc.project.metadata ?? projectMetadata : projectMetadata,
    handleProjectMetadataChange,
    handleProjectMetadataFieldsChange: handleDisplayedMetadataFieldsChange,
    gameSearchQuery,
    setGameSearchQuery,
    handleSteamSearch,
    steamSearchResults,
    handleSteamImport,
    selectedSteamGame,
    isSteamSearchLoading,
    isSteamImportLoading,
    metadataAssistance: steamMetadataAssistance,
    canFindMetadataCandidates,
    handleFindMetadataCandidates: handleFindAndApplySteamMetadataCandidates,
    handleApplyRatingCandidate,
    handleApplyLegalCandidate,
    handleCopyLegalCandidate,
  }
  const caseInsertGamePanelProps: GamePanelProps = {
    ...gamePanelProps,
    handleProjectMetadataChange:
      caseInsertBrandingMarkSync.handleCaseInsertProjectMetadataChange,
    handleProjectMetadataFieldsChange:
      caseInsertBrandingMarkSync.handleCaseInsertProjectMetadataFieldsChange,
    handleFindMetadataCandidates: async () => {
      await handleFindAndApplySteamMetadataCandidates({
        applyDiscVisualDefaults: false,
      })
    },
    handleApplyRatingCandidate: handleApplyCaseInsertRatingCandidate,
    handleApplyLegalCandidate: handleApplyCaseInsertLegalCandidate,
  }
  const artworkPanelProps: ArtworkPanelProps = {
    selectedSteamGame,
    selectedArtworkId,
    isArtworkLoading,
    handleUseSteamArtwork,
    webArtworkDiscovery,
    handleFindWebArtworkCandidates: findWebArtworkCandidates,
    handleUseWebArtworkCandidate: applyWebArtworkCandidate,
    localSteamScreenshots,
    localSteamScreenshotThumbnails,
    hasCheckedLocalSteamScreenshots,
    isLocalSteamScreenshotsLoading,
    handleFindLocalSteamScreenshots,
    handleOpenLocalSteamScreenshotFolder,
    handleUseLocalSteamScreenshot,
    handleBackgroundUpload,
    handlePickNativeBackgroundFile,
    isBackgroundArtworkEnabled,
    handleBackgroundArtworkEnabledChange,
    backgroundScale,
    backgroundOffset,
    backgroundOffsetSliderRanges,
    handleBackgroundScaleChange,
    handleBackgroundOffsetChange,
    backgroundRangeGesture,
    backgroundImageUrl,
    backgroundImageSource,
    handleResetBackground,
    canFitBackgroundToSteamBannerOpenArea: Boolean(backgroundImageUrl),
    backgroundFitButtonLabel:
      steamLogoPlacement === 'none'
        ? 'Fit edge to edge'
        : 'Fit between Steam banner and disc edge',
    handleFitBackgroundToSteamBannerOpenArea,
    projectTitleArtwork: visibleTitleArtwork,
    titleArtworkRangeGesture,
    selectedDiscTemplate,
    handleTitleArtworkLayoutChange,
    handleResetTitleArtworkLayout,
    handleRestoreTitleArtworkDefault,
    handleTitleArtworkUpload,
    projectAdditionalArtwork: visibleAdditionalArtwork,
    artworkRangeGesture,
    handleAdditionalArtworkEnabledChange,
    handleAddAdditionalArtworkElement,
    handleAdditionalArtworkUpload,
    handleUseSteamArtworkAsAdditionalArtwork,
    handleUseWebArtworkCandidateAsAdditionalArtwork,
    handleUseLocalSteamScreenshotAsAdditionalArtwork,
    handleAdditionalArtworkLayoutChange,
    handleAdditionalArtworkLabelChange,
    handleAdditionalArtworkFrameChange,
    handleResetAdditionalArtworkElementLayout,
    handleResetAdditionalArtworkElementFrame,
    handleClearAdditionalArtworkElementImage,
    handleRemoveAdditionalArtworkElement,
  }

  const brandingPanelProps: BrandingPanelProps = {
    steamLogoPlacement,
    handleSteamLogoPlacementChange,
    steamBannerLockupImageUrl,
    steamBannerLockupImageSource,
    steamBannerLockupImageSize,
    steamBannerLockupLayout,
    steamBannerUseTextFallback,
    steamBannerFallbackText,
    steamBannerColors,
    projectLogoAssets: visibleLogoAssets, logoRangeGesture, handleLogoAssetAlignment,
    projectMetadata,
    projectRatingBadge: visibleRatingBadge,
    ratingRangeGesture, mediaRangeGesture,
    projectMediaMark: visibleMediaMark,
    projectPlatformMarks: visiblePlatformMarks, platformRangeGesture, handlePlatformMarkGroupVisibility,
    projectTechnicalMarks: visibleTechnicalMarks,
    selectedDiscTemplate,
    handleProjectMetadataChange,
    handleProjectMetadataFieldsChange: handleDisplayedMetadataFieldsChange,
    handleSteamBannerLockupUpload,
    handleClearSteamBannerLockup,
    handleSteamBannerLockupLayoutChange,
    handleResetSteamBannerLockupLayout,
    handleSteamBannerUseTextFallbackChange,
    handleSteamBannerFallbackTextChange,
    handleSteamBannerColorChange,
    handleResetSteamBannerColors,
    handleLogoAssetUpload,
    logoCandidateDiscovery,
    handleFindLogoCandidates: findLogoCandidates,
    handleApplyLogoCandidate: applyLogoCandidate,
    handleLogoAssetLayoutChange,
    handleClearLogoAsset,
    handleResetLogoAssetLayout,
    handleAddAdditionalLogoAsset,
    handleAdditionalLogoAssetLabelChange,
    handleRemoveAdditionalLogoAsset,
    handleRatingBadgeUpload,
    handleRatingBadgeSourceChange,
    handleRatingBadgeEnabledChange,
    handleRatingBadgeLayoutChange,
    handleRatingBadgeLayoutPreset,
    handleSupplementalUskRatingBadgeEnabledChange,
    handleSupplementalUskRatingBadgeValueChange: handleDiscSupplementalUskValueChange,
    handleSupplementalUskRatingBadgeLayoutChange,
    handleClearRatingBadgeImage,
    handleResetRatingBadgeLayout,
    handleResetSupplementalUskRatingBadgeLayout,
    handleMediaMarkUpload,
    handleMediaMarkValueChange,
    handleMediaMarkSourceChange,
    handleMediaMarkThemeChange,
    handleMediaMarkLayoutChange,
    handleClearMediaMarkImage,
    handleResetMediaMarkLayout,
    handlePlatformMarkToggle,
    handlePlatformMarkUpload,
    handlePlatformMarkSourceChange,
    handlePlatformMarkThemeChange,
    handlePlatformMarkLayoutChange,
    handleClearPlatformMarkImage,
    handleResetPlatformMarkLayout,
    handleTechnicalMarkGroupVisibility, technicalMarkRangeGesture,
    handleTechnicalMarkToggle,
    handleTechnicalMarkUpload,
    handleTechnicalMarkSourceChange,
    handleTechnicalMarkLayoutChange,
    handleTechnicalMarkLabelChange,
    handleClearTechnicalMarkImage,
    handleResetTechnicalMarkLayout,
    handleAddTechnicalMarkAsset,
    handleRemoveTechnicalMarkAsset,
  }
  const textPanelProps: TextPanelProps = {
    noticeBasis,
    noticeHtmlSources: discTextHtmlSources,
    discTextSettings,
    discTextLayout,
    discTextStyles,
    projectDiscNumberArtwork,
    discTextValues,
    discTextValueSources,
    metadataBoundDiscTextValues,
    discTextTitleValue,
    resolvedDiscTextTitle,
    selectedDiscTemplate,
    selectedDiscTextKey,
    handleDiscTextToggle,
    handleDiscTextPreviewEditStart,
    handleDiscTextContentChange,
    handleUseMetadataDiscTextValue,
    handleDiscTextLayoutChange,
    handleDiscTextAlignmentChange,
    handleDiscTextModeChange,
    handleDiscTextArcSideChange,
    handleDiscTextVisualAvoidanceChange,
    handleResetDiscTextLayout,
    handleDiscTextStyleChange,
    handleApplyDiscTextStylePreset,
    handleDiscNumberArtworkModeChange,
    handleDiscNumberArtworkBadgeSetChange,
    handleResetDiscTextStyle,
    steamLogoPlacement,
  }

  const homeResumeProject = selectHomeResumeProjectSummary(
    applicationLifecycleRoot.getLifecycleState(),
  )

  if (activeWorkspace === 'home') {
    return (
      <>
        {guidedStart.draft ? (
          <ApplicationLifecycleRuntimeContext.Provider value={guidedStart.draft.runtime}>
            <App draft={guidedStart.workspace} />
          </ApplicationLifecycleRuntimeContext.Provider>
        ) : (
          <HomeScreen
            onGuidedStart={guidedStart.start}
            onOpenHelp={applicationHelp.open}
            helpDisabled={!applicationHelp.canOpen}
            onLoadProject={handleLoadProject}
            onNewDisc={handleStartNewDiscProject}
            onNewCaseInsert={handleOpenCaseInsertEditor}
            onResumeProject={handleResumeProject}
            resumeProject={homeResumeProject}
            statusMessage={homeStatusMessage}
          />
        )}
        {applicationHelp.surface}
        <ProjectReplacementDialog
          onDecision={replacementPrompt.decide}
          open={replacementPrompt.open}
        />
      </>
    )
  }

  if (activeWorkspace === 'caseInsert') {
    return (
      <>
        <ApplicationWorkflowHostBoundary
          controller={workflowNavigationRouter.controller}
          hostContentRef={workflowNavigationRouter.hostContentRef}
        >
        <CaseInsertEditorShell
        deleteOwners={{ editTemplateArtwork, editSpineArtwork, editTemplateTextContent, editSpineText }}
        flow={flow}
        sessionId={renderedSessionId}
        menuRevision={applicationCommandSnapshot.lifecycle.activeSession?.revision}
        editorHeadingRef={caseEditorHeadingRef}
        caseInsert={projectJewelCase}
        activeTemplatePane={activeCaseInsertTemplatePane}
        activeNavigationSurface={activeCaseInsertNavigationSurface}
        selectedTextTarget={selectedCaseInsertTextTarget}
        caseInsertPreviewRef={caseInsertPreviewRef}
        pointerHandlers={caseInsertPreviewPointerHandlers}
        editor={caseInsertTemplateEditor}
        spineEditor={jewelCaseSpineEditor}
        imageSources={{
          selectedSteamGame,
          localSteamScreenshots,
          localSteamScreenshotThumbnails,
          hasCheckedLocalSteamScreenshots,
          isLocalSteamScreenshotsLoading,
          onFindLocalSteamScreenshots: handleFindLocalSteamScreenshots,
          onOpenLocalSteamScreenshotFolder: handleOpenLocalSteamScreenshotFolder,
          webArtworkDiscovery,
          onFindWebArtworkCandidates: findWebArtworkCandidates,
        }}
        brandingSources={{
          projectMetadata,
          projectLogoAssets,
          projectRatingBadge,
          projectMediaMark,
          projectPlatformMarks,
          projectTechnicalMarks,
        }}
        getBrandingControls={
          caseInsertBrandingMarkSync.getCaseInsertBrandingControlsForTarget
        }
        logoCandidateDiscovery={logoCandidateDiscovery}
        handleFindLogoCandidates={findLogoCandidates}
        gamePanelProps={caseInsertGamePanelProps}
        caseInsertPresetPresentation={caseInsertPresetPresentation}
        presetHistory={presetHistory}
        projectStatus={projectStatus}
        statusToasts={statusToasts}
        onMainMenu={handleReturnToHome}
        onNewCaseInsert={handleOpenCaseInsertEditor}
        onNewDisc={handleStartNewDiscProject}
        onSaveProject={handleSaveProject}
        onLoadProject={handleLoadProject}
        onExportPng={handleExportPng}
        exportPngDisabled={exportPngDisabled}
        onExportGuideToggle={handleCaseInsertExportGuideToggle}
        onNavigationSurfaceChange={handleCaseInsertNavigationSurfaceChange}
        onSelectedTextTargetChange={setSelectedCaseInsertTextTarget}
        onTextTargetValueChange={handleCaseInsertPreviewTextValueChange}
        onTextTargetEditComplete={handleCaseInsertPreviewTextEditComplete}
        previewTextControlHandlers={{
        onEnabledChange: handleCaseInsertPreviewTextEnabledChange,
        onStyleChange: handleCaseInsertPreviewTextStyleChange,
        onRichTextCommand: handleCaseInsertPreviewTextRichTextCommand,
        onRichTextKeyboardCommand:
          handleCaseInsertPreviewTextRichTextKeyboardCommand,
        getRichTextCommandState:
          getCaseInsertPreviewTextRichTextCommandState,
        onApplyStylePreset: handleCaseInsertPreviewTextApplyStylePreset,
        onApplyLayoutPreset: handleCaseInsertPreviewTextApplyLayoutPreset,
        onResetStyle: handleCaseInsertPreviewTextResetStyle,
        onResetLayout: handleCaseInsertPreviewTextResetLayout,
          textRangeGesture: (target, field) => createCaseTextRangeGesture(artworkDraft, target, field),
          onLayoutChange: handleCaseInsertPreviewTextLayoutChange,
          onAlignChange: handleCaseInsertPreviewTextAlignChange,
          onAvoidVisualElementsChange:
            handleCaseInsertPreviewTextAvoidVisualElementsChange,
          onContentModeChange: handleCaseInsertPreviewTextContentModeChange,
          onUseMetadataValue: handleCaseInsertPreviewTextUseMetadataValue,
        }}
        />
        </ApplicationWorkflowHostBoundary>
        {applicationHelp.surface}
        <ProjectReplacementDialog
          onDecision={replacementPrompt.decide}
          open={replacementPrompt.open}
        />
      </>
    )
  }

  return (
    <>
      <ArtworkColorSources.Provider value={discColorSources(
        renderedSessionId, selectedDiscTextKey, effectiveBackgroundImageUrl, visibleTitleArtwork,
      )}>
      <EditorRoleFocusProvider>
      <ApplicationWorkflowHostBoundary
        controller={workflowNavigationRouter.controller}
        hostContentRef={workflowNavigationRouter.hostContentRef}
      >
      <GuidedBoard flow={flow} className="app-shell">
      <aside className={flow ? 'guided-controls' : 'sidebar'}>
        {!flow && <>
        <h1 id="disc-editor-heading" ref={discEditorHeadingRef} tabIndex={-1}>
          Steam Backup Label Studio
        </h1>
        <p className="muted">Alpha disc label editor</p>

        <ProjectPanel
          projectStatus={projectStatus}
          handleNewProject={handleNewProject}
          handleSaveProject={handleSaveProject}
          handleLoadProject={handleLoadProject}
          handleExportPng={handleExportPng}
          exportPngDisabled={exportPngDisabled}
          handleMainMenu={handleReturnToHome}
          handleNewCaseInsert={handleSwitchToCaseInsertFromDisc}
        />

        <WorkflowPresentationOutlet workflowId="workflow.export-options">
          <ExportOptionsPanel
            exportGuides={exportGuides}
            handleExportGuideToggle={handleExportGuideToggle}
          />
        </WorkflowPresentationOutlet>

        </>}
        {(!flow || flow.show('template')) && <WorkflowPresentationOutlet workflowId="workflow.disc-template">
          <TemplatePanel
            selectedDiscTemplateId={selectedDiscTemplateId}
            selectedDiscTemplate={selectedDiscTemplate}
            isCustomDiscTemplate={isCustomDiscTemplate}
            discTemplateOptions={discTemplateOptions}
            geometryReview={geometryReview}
            restorePreviousLayout={canRestoreGeometry ? restorePreviousGeometry : undefined}
            customDimensionFields={customDimensionFields}
            handleTemplateChange={handleTemplateChange}
            handleCustomDimensionChange={handleCustomDimensionChange}
          />
        </WorkflowPresentationOutlet>}

        {(!flow || flow.show('game')) && <WorkflowPresentationOutlet workflowId="workflow.game">
          <GamePanel {...gamePanelProps} />
        </WorkflowPresentationOutlet>}

        {!flow && <DiscSteamBrandingControls {...brandingPanelProps} />}

        {(!flow || flow.show('layoutPresets')) && <WorkflowPresentationOutlet workflowId="workflow.disc-layout-presets">
          <DiscLayoutPresetsPanel
            onPreviewPreset={previewLayout}
            revision={renderedDisc?.id + ':' + renderedDisc?.revision}
            onApplyPreset={handleApplyDiscRolePreset}
            profiles={discProfileActions({
              root: applicationLifecycleRoot, rendered: renderedDisc,
              draftPending: !!geometryReview || (isCustomDiscTemplate && customDimensionFields.some(field => field.messages.length)),
              geometry: () => ({ guard: getGeometryGuardrailState(), clampText: planDiscTextLayoutClamp }),
              batch: unstable_batchedUpdates, restoreTemplate: restoreDiscTemplateState,
              restoreAttachment: activeDiscPreset.restoreActivePresetState, remember: presetHistory.remember,
              announce: announceStatus,
            })}
            historyDirection={presetHistory.direction}
            onStepHistory={() => {
              if (finishBackgroundDrag().status !== 'success') return
              const direction = presetHistory.direction
              if (presetHistory.step(getDiscSession, stepDiscHistory)) announceStatus(direction === 'undo' ? 'Previous layout restored.' : 'Preset redone.')
              else announceStatus('The preset history step is unavailable.')
            }}
            captureCurrentLayout={() => captureCurrentDiscPreset(applicationLifecycleRoot, renderedDisc, selectedDiscTemplate, discPreviewRef.current)}
          />
        </WorkflowPresentationOutlet>}

        {discRoleSectionItems.map((section) => (!flow || flow.show(section.id)) && (
          <DiscEditorNavigationRolePanel
            key={section.id}
            label={section.label}
            roleId={section.id}
            smokeId={section.smokeId}
          >
            {section.id === 'background-artwork' ? (
              <DiscBackgroundArtworkRoleControls
                artworkControls={artworkPanelProps}
              />
            ) : section.id === 'game-title' ? (
              <DiscGameTitleRoleControls
                artworkControls={artworkPanelProps}
                textControls={textPanelProps}
              />
            ) : section.id === 'game-info-logos' ? (
              <DiscGameInfoLogoRoleControls
                brandingControls={brandingPanelProps}
              />
            ) : section.id === 'company-logos' ? (
              <DiscCompanyLogosRoleControls
                brandingControls={brandingPanelProps}
              />
            ) : section.id === 'legal-info' ? (
              <DiscLegalInfoRoleControls textControls={textPanelProps} />
            ) : section.id === 'additional-artwork' ? (
              <DiscAdditionalArtworkRoleControls
                artworkControls={artworkPanelProps}
                presetGuides={discGuidedPlaceholderPreview.artworkGuides}
              />
            ) : section.id === 'additional-text' ? (
              <DiscAdditionalTextRoleControls textControls={textPanelProps} />
            ) : null}
          </DiscEditorNavigationRolePanel>
        ))}
        {flow?.show('branding') && <DiscSteamBrandingControls {...brandingPanelProps} />}
      </aside>

      <DiscPreview
        sessionId={renderedSessionId}
        menuRevision={applicationCommandSnapshot.lifecycle.activeSession?.revision}
        discPreviewRef={discPreviewRef}
        selectedDiscTemplateId={selectedDiscTemplateId}
        statusToasts={statusToasts}
        background={{
          imageUrl: effectiveBackgroundImageUrl,
          imageSize: effectiveBackgroundImageSize,
          layout: look ? projectBackgroundImageLayout(resolveBackgroundImageLayout(
            effectiveBackgroundImageSize, look.backgroundScale, look.backgroundOffset, backgroundCoordinateSize,
          ), discPreviewSize) : backgroundLayout,
          offset: look?.backgroundOffset ?? backgroundOffset,
          scale: look?.backgroundScale ?? backgroundScale,
        }}
        steamBanner={{
          logoPlacement: look?.steamLogoPlacement ?? steamLogoPlacement,
          colors: look?.steamBannerColors ?? steamBannerColors,
          lockupImageUrl: steamBannerLockupImageUrl,
          lockupImageSize: steamBannerLockupImageSize,
          lockupLayout: look?.steamBannerLockupLayout ?? steamBannerLockupLayout,
          useTextFallback: steamBannerUseTextFallback,
          fallbackText: steamBannerFallbackText,
        }}
        artwork={{
          logoAssets: look?.projectLogoAssets ?? visibleLogoAssets,
          titleArtwork: look?.projectTitleArtwork ?? visibleTitleArtwork,
          additionalArtwork: look?.projectAdditionalArtwork ?? visibleAdditionalArtwork,
        }}
        metadata={projectMetadata}
        marks={{
          ratingBadge: look?.projectRatingBadge ?? visibleRatingBadge,
          mediaMark: look?.projectMediaMark ?? visibleMediaMark,
          platformMarks: look?.projectPlatformMarks ?? visiblePlatformMarks,
          technicalMarks: look?.projectTechnicalMarks ?? visibleTechnicalMarks,
        }}
        discText={{
          settings: look?.discTextSettings ?? discTextSettings,
          values: discTextValues,
          valueSources: discTextValueSources,
          htmlSources: discTextHtmlSources,
          styles: look?.discTextStyles ?? visibleDiscTextStyles,
          manualGameTitle: resolvedDiscTextTitle,
          layout: look?.discTextLayout ?? visibleDiscTextLayout,
          rangeGestures: discTextRangeGestures,
          discNumberArtwork: look?.projectDiscNumberArtwork ?? projectDiscNumberArtwork,
          selectedDiscTemplate,
          selectedKey: selectedDiscTextKey,
          getPreviewTransform: getDiscTextPreviewTransform,
          onSelectedKeyChange: setSelectedDiscTextKey,
          onTextEnabledChange: handleDiscTextToggle,
          onTextValueChange: handleDiscTextInlineDraftChange,
          onTextContentModeChange: handleDiscTextContentModeChange,
          onUseMetadataTextValue: handleUseMetadataDiscTextValue,
          onTextEditComplete: finalizeDiscTextInlineDraft,
          onTextStyleChange: handleDiscTextStyleChange,
          onFixReadability: fixDiscReadability,
          onTextRichTextCommand: handleDiscTextRichTextCommand,
          onTextRichTextKeyboardCommand:
            handleDiscTextRichTextKeyboardCommand,
          getTextRichTextCommandState: getDiscTextRichTextCommandState,
          onApplyTextStylePreset: handleApplyDiscTextStylePreset,
          onApplyTextLayoutPreset: handleApplyDiscTextLayoutPreset,
          onResetTextStyle: handleResetDiscTextStyle,
          onTextLayoutChange: handleDiscTextLayoutChange,
          onTextAlignmentChange: handleDiscTextAlignmentChange,
          onTextArcSideChange: handleDiscTextArcSideChange,
          onTextVisualAvoidanceChange: handleDiscTextVisualAvoidanceChange,
          onResetTextLayout: handleResetDiscTextLayout,
        }}
        pointerHandlers={previewPointerHandlers}
        guideOverlay={guideOverlay}
        editorAffordances={{
          guided: !!flow,
          deleteItem: id => {
            if (finishBackgroundDrag().status !== 'success') return
            const basis = readDiscEditorDocumentBasis(applicationLifecycleRoot, renderedDisc)
            if (!basis) return
            applyDiscEditorDocumentEdit(applicationLifecycleRoot, basis, { kind: 'delete-preview-item', id }, unstable_batchedUpdates, () => {
              if (id === 'disc:background') clearSelectedArtwork()
              announceStatus('Removed from the design.')
            })
          },
          editNote: () => handleDiscTextPreviewEditStart('customNote'),
          addArtwork: handleAddAdditionalArtworkElement,
          fitBackground: effectiveBackgroundImageUrl ? {
            label: artworkPanelProps.backgroundFitButtonLabel,
            run: handleFitBackgroundToSteamBannerOpenArea,
          } : undefined,
          previewing: !!layoutPreview,
          guidedPlaceholders: layoutPreview?.guides ?? discGuidedPlaceholderPreview.placeholders,
          guidedWorkflow: discGuidedWorkflow,
          onOmitGuidedSlot: discGuidedPlaceholderPreview.omitSlot,
        }}
      />
      </GuidedBoard>
      </ApplicationWorkflowHostBoundary>
      </EditorRoleFocusProvider>
      </ArtworkColorSources.Provider>
      {applicationHelp.surface}
      <ProjectReplacementDialog
        onDecision={replacementPrompt.decide}
        open={replacementPrompt.open}
      />
    </>
  )
}

export default App
