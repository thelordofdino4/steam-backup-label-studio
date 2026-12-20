import { GuidedBoard, type GuidedFlow } from '../home/GuidedWorkspace'
import { CaseArchiveCodeControls } from './CaseArchiveCodeControls'
import { ArtworkColorSources, caseColorSources } from '../editor/artworkColorSources'
import { useState } from 'react'
import type { MouseEvent, RefObject } from 'react'
import {
  getCaseInsertTemplatePaneConfig,
  getCaseInsertFormatNavigationSurfaces,
  type CaseInsertTemplatePaneId,
} from '../../caseInsert/templateSurfaces'
import {
  getCaseInsertSidebarSetupPanels,
  getCaseInsertSidebarStatusLabel,
  type CaseInsertSidebarPanel,
} from '../../caseInsert/sidebarWorkflow'
import {
  countSelectedCaseInsertExportGuideOptions,
  getCaseInsertExportGuideOptions,
  isCaseInsertExportGuideOptionSelected,
} from '../../caseInsert/exportGuideOptions'
import {
  getCaseInsertTemplate,
  type JewelCaseGuideId,
} from '../../templates/caseInsertTemplates'
import { getTemplateSurfaceExportPixelSize } from '../../templates/templateModel'
import type { PreviewToast } from '../preview/PreviewToastStack'
import type { ProjectJewelCaseState } from '../../project/projectTypes'
import type { CaseInsertTemplateEditorActions } from '../../hooks/useCaseInsertTemplateEditor'
import type { JewelCaseSpineEditorActions } from '../../hooks/useJewelCaseSpineEditor'
import type { LogoCandidateDiscoveryState } from '../../hooks/useLogoAssetDiscovery'
import type { LogoAssetKey } from '../../project/projectLogoAssets'
import type { CaseInsertBrandingSourceCatalog } from '../../caseInsert/brandingSlotSources'
import type {
  CaseInsertBrandingMarkTarget,
  CaseInsertBrandingMarkTargetState,
} from '../../caseInsert/brandingMarkSlots'
import type {
  CaseInsertBrandingSetupControlsProps,
} from './CaseInsertBrandingSetupControls'
import {
  CaseInsertTemplateCompanyLogoControls,
} from './CaseInsertTemplateCompanyLogoControls'
import {
  CaseInsertTemplateBackgroundArtworkControls,
} from './CaseInsertTemplateBackgroundArtworkControls'
import {
  CaseInsertTemplateGameTitleControls,
} from './CaseInsertTemplateGameTitleControls'
import {
  CaseInsertSpineBackgroundArtworkControls,
} from './CaseInsertSpineBackgroundArtworkControls'
import {
  CaseInsertSpineGameTitleControls,
} from './CaseInsertSpineGameTitleControls'
import {
  CaseInsertSpineGameInfoLogoControls,
} from './CaseInsertSpineGameInfoLogoControls'
import {
  CaseInsertTemplateAdditionalArtworkControls,
} from './CaseInsertTemplateAdditionalArtworkControls'
import {
  CaseInsertTemplateAdditionalTextControls,
} from './CaseInsertTemplateAdditionalTextControls'
import {
  CaseInsertSpineAdditionalArtworkControls,
} from './CaseInsertSpineAdditionalArtworkControls'
import {
  CaseInsertSpineAdditionalTextControls,
} from './CaseInsertSpineAdditionalTextControls'
import {
  CaseInsertSpineCompanyLogoControls,
} from './CaseInsertSpineCompanyLogoControls'
import {
  CaseInsertSpineOptionalMediaFormatTypeControls,
} from './CaseInsertSpineOptionalMediaFormatTypeControls'
import {
  CaseInsertSpineLegalInfoControls,
} from './CaseInsertSpineLegalInfoControls'
import {
  CaseInsertSpineSteamBrandingControls,
} from './CaseInsertSpineSteamBrandingControls'
import {
  CaseInsertTemplateGameInfoLogoControls,
} from './CaseInsertTemplateGameInfoLogoControls'
import {
  CaseInsertTemplateLegalInfoControls,
} from './CaseInsertTemplateLegalInfoControls'
import {
  CaseInsertTemplateGameDescriptionTextControls,
} from './CaseInsertTemplateGameDescriptionTextControls'
import {
  CaseInsertTemplateFeatureBulletsControls,
} from './CaseInsertTemplateFeatureBulletsControls'
import {
  CaseInsertTemplateSystemRequirementsControls,
} from './CaseInsertTemplateSystemRequirementsControls'
import {
  CaseInsertTemplateScreenshotsControls,
} from './CaseInsertTemplateScreenshotsControls'
import {
  CaseInsertTemplateSteamBrandingControls,
} from './CaseInsertTemplateSteamBrandingControls'
import type { CaseInsertImageSourceCatalog } from './CaseInsertImageSourceControls'
import { CaseInsertPreview } from '../preview/CaseInsertPreview'
import {
  EditorNavigationRolePanel,
  CaseInsertSurfaceTabs,
} from '../editor/EditorNavigationShell'
import {
  getEditorNavigationShellRoleSectionItems,
} from '../editor/editorNavigationShellViewModel'
import { GamePanel, type GamePanelProps } from '../sidebar/GamePanel'
import type { usePresetHistory } from '../../hooks/usePresetHistory'
import { CaseInsertLayoutPresetsPanel } from './CaseInsertLayoutPresetsPanel'
import type {
  CasePresetControls,
} from '../../app/appCaseInsertPresetWorkflow'
import { EditorPanel } from '../editor/EditorPanel'
import {
  WorkflowPresentationOutlet,
} from '../editor/ApplicationWorkflowHost'
import {
  useRegisteredWorkflowNavigationControl,
} from '../editor/applicationWorkflowNavigation'
import { MirrorIcon } from '../sidebar/PanelIcons'
import type {
  CaseInsertPreviewPointerHandlers,
} from '../../interaction/useCaseInsertPreviewPointerDrag'
import type {
  CaseInsertPreviewTextTarget,
} from '../../caseInsert/previewTextSelection'
import type {
  CaseInsertPreviewTextControlHandlers,
} from '../preview/caseInsertInlineTextEditorControls'
import type {
  CaseInsertNavigationSurfaceId,
} from '../../editor/editorNavigationShell'

export type CaseInsertEditorShellProps = {
  flow?: GuidedFlow
  deleteOwners?: import('../../caseInsert/deletePreviewItem').CaseDeleteOwners
  sessionId?: string
  menuRevision?: number
  editorHeadingRef: RefObject<HTMLHeadingElement | null>
  caseInsert: ProjectJewelCaseState
  activeTemplatePane: CaseInsertTemplatePaneId
  activeNavigationSurface: CaseInsertNavigationSurfaceId
  selectedTextTarget: CaseInsertPreviewTextTarget | null
  caseInsertPreviewRef: RefObject<HTMLDivElement | null>
  pointerHandlers: CaseInsertPreviewPointerHandlers
  editor: CaseInsertTemplateEditorActions
  spineEditor: JewelCaseSpineEditorActions
  imageSources: CaseInsertImageSourceCatalog
  brandingSources: CaseInsertBrandingSourceCatalog
  getBrandingControls: (
    target: CaseInsertBrandingMarkTarget,
    targetState: CaseInsertBrandingMarkTargetState,
  ) => CaseInsertBrandingSetupControlsProps
  logoCandidateDiscovery: LogoCandidateDiscoveryState
  handleFindLogoCandidates: (logoKey: LogoAssetKey) => void | Promise<void>
  gamePanelProps: GamePanelProps
  caseInsertPresetPresentation: CasePresetControls
  presetHistory: ReturnType<typeof usePresetHistory>
  projectStatus: string
  statusToasts: PreviewToast[]
  onMainMenu: () => void
  onNewCaseInsert: () => void
  onNewDisc: () => void
  onSaveProject: () => void
  onLoadProject: () => void
  onExportPng: () => void
  exportPngDisabled: boolean
  onExportGuideToggle: (
    guideIds: readonly JewelCaseGuideId[],
    checked: boolean,
  ) => void
  onNavigationSurfaceChange: (
    surfaceId: CaseInsertNavigationSurfaceId,
  ) => void
  onSelectedTextTargetChange: (
    target: CaseInsertPreviewTextTarget | null,
  ) => void
  onTextTargetValueChange: (
    target: CaseInsertPreviewTextTarget,
    value: string,
    options?: { sourceMode?: boolean },
  ) => void
  onTextTargetEditComplete: (target: CaseInsertPreviewTextTarget) => void
  previewTextControlHandlers: CaseInsertPreviewTextControlHandlers
}

function getSurfaceMetrics(
  paneId: CaseInsertTemplatePaneId,
  caseInsert: ProjectJewelCaseState,
) {
  const template = getCaseInsertTemplate(caseInsert.templateType)
  const pane = getCaseInsertTemplatePaneConfig(paneId)
  const surface = template.surfaces?.find(({ id }) => id === pane.surfaceId)
  const exportSize = getTemplateSurfaceExportPixelSize(
    template,
    pane.surfaceId,
  )

  return surface && exportSize
    ? {
        name: surface.name,
        label: pane.label,
        widthMm: surface.widthMm,
        heightMm: surface.heightMm,
        widthPx: exportSize.widthPx,
        heightPx: exportSize.heightPx,
      }
    : null
}

function CaseInsertProjectPanel({
  projectStatus,
  onMainMenu,
  onNewCaseInsert,
  onNewDisc,
  onSaveProject,
  onLoadProject,
  onExportPng,
  exportPngDisabled,
}: Omit<
  CaseInsertEditorShellProps,
  | 'editorHeadingRef'
  | 'caseInsert'
  | 'activeTemplatePane'
  | 'activeNavigationSurface'
  | 'selectedTextTarget'
  | 'caseInsertPreviewRef'
  | 'pointerHandlers'
  | 'editor'
  | 'spineEditor'
  | 'imageSources'
  | 'brandingSources'
  | 'getBrandingControls'
  | 'logoCandidateDiscovery'
  | 'handleFindLogoCandidates'
  | 'gamePanelProps'
  | 'caseInsertPresetPresentation'
  | 'presetHistory'
  | 'statusToasts'
  | 'onNavigationSurfaceChange'
  | 'onSelectedTextTargetChange'
  | 'onTextTargetValueChange'
  | 'onTextTargetEditComplete'
  | 'previewTextControlHandlers'
  | 'onExportGuideToggle'
>) {
  return (
    <EditorPanel title="Project File">
        <div className="button-row">
          <button className="secondary-button" type="button" onClick={onMainMenu}>
            Main Menu
          </button>
          <button className="secondary-button" type="button" onClick={onNewCaseInsert}>
            New Case Insert
          </button>
          <button className="secondary-button" type="button" onClick={onNewDisc}>
            New Disc
          </button>
          <button className="secondary-button" type="button" onClick={onSaveProject}>
            Save Project
          </button>
          <button className="secondary-button" type="button" onClick={onLoadProject}>
            Load Project
          </button>
          <button
            className="secondary-button"
            type="button"
            disabled={exportPngDisabled}
            onClick={onExportPng}
          >
            Export PNG
          </button>
        </div>
        <p className="hint">{projectStatus}</p>
    </EditorPanel>
  )
}

function CaseInsertExportOptionsPanel({
  caseInsert,
  activeTemplatePane,
  onExportGuideToggle,
}: {
  caseInsert: ProjectJewelCaseState
  activeTemplatePane: CaseInsertTemplatePaneId
  onExportGuideToggle: (
    guideIds: readonly JewelCaseGuideId[],
    checked: boolean,
  ) => void
}) {
  const focusOptionId = activeTemplatePane === 'cover'
    ? 'cover-trim'
    : 'tray-trim'
  const { detailsRef, controlRef } =
    useRegisteredWorkflowNavigationControl<HTMLInputElement>({
      workflowId: 'workflow.export-options',
      ownerId: 'owner.export.case-guides',
      controlId: activeTemplatePane === 'cover'
        ? 'control.export.case.cover-trim'
        : 'control.export.case.tray-trim',
    })
  const selectedGuideIds = new Set(caseInsert.export.guideIds)
  const guideOptions = getCaseInsertExportGuideOptions(
    caseInsert.templateType,
    activeTemplatePane,
  )
  const enabledGuideCount = countSelectedCaseInsertExportGuideOptions(
    guideOptions,
    caseInsert.export.guideIds,
  )

  return (
    <EditorPanel detailsRef={detailsRef} title="Export Options">
        <p className="hint">
          {enabledGuideCount > 0
            ? `${enabledGuideCount} guide ${enabledGuideCount === 1 ? 'option is' : 'options are'} on.`
            : 'Export guides are off.'}
        </p>
        <div className="disc-mark-checkbox-list">
          {guideOptions.map((option) => (
            <label className="checkbox-row" key={option.id}>
              <input
                ref={option.id === focusOptionId ? controlRef : undefined}
                type="checkbox"
                checked={isCaseInsertExportGuideOptionSelected(
                  option,
                  selectedGuideIds,
                )}
                onChange={(event) =>
                  onExportGuideToggle(option.guideIds, event.target.checked)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
    </EditorPanel>
  )
}

function CaseInsertSpineMirrorToggle({
  mirrored,
  onMirroredChange,
}: {
  mirrored: boolean
  onMirroredChange: (mirrored: boolean) => void
}) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    onMirroredChange(!mirrored)
  }

  return (
    <button
      className={`icon-button case-insert-spine-mirror-button${
        mirrored ? ' is-active' : ''
      }`}
      data-smoke-id="case-spine-mirror-toggle"
      type="button"
      aria-label={mirrored
        ? 'Turn off mirrored spine editing'
        : 'Turn on mirrored spine editing'}
      aria-pressed={mirrored}
      title={mirrored
        ? 'Mirrored spine editing on'
        : 'Mirrored spine editing off'}
      onClick={handleClick}
    >
      <MirrorIcon />
    </button>
  )
}

function CaseInsertTemplatePanel({
  caseInsert,
  activeTemplatePane,
}: {
  caseInsert: ProjectJewelCaseState
  activeTemplatePane: CaseInsertTemplatePaneId
}) {
  const activeTemplate = getSurfaceMetrics(activeTemplatePane, caseInsert)

  return (
    <EditorPanel title="Template">
      {activeTemplate ? (
        <dl className="template-metrics">
          <div>
            <dt>{activeTemplate.label}</dt>
            <dd>
              {activeTemplate.widthMm.toFixed(1)} ×{' '}
              {activeTemplate.heightMm.toFixed(1)} mm
            </dd>
          </div>
          <div>
            <dt>Export size</dt>
            <dd>{activeTemplate.widthPx} × {activeTemplate.heightPx} px</dd>
          </div>
        </dl>
      ) : null}
    </EditorPanel>
  )
}

export function CaseInsertEditorShell({
  flow,
  sessionId,
  deleteOwners,
  menuRevision,
  editorHeadingRef,
  caseInsert,
  activeTemplatePane,
  activeNavigationSurface,
  selectedTextTarget,
  caseInsertPreviewRef,
  pointerHandlers,
  editor,
  spineEditor,
  imageSources,
  brandingSources,
  getBrandingControls,
  logoCandidateDiscovery,
  handleFindLogoCandidates,
  gamePanelProps,
  caseInsertPresetPresentation,
  presetHistory,
  projectStatus,
  statusToasts,
  onMainMenu,
  onNewCaseInsert,
  onNewDisc,
  onSaveProject,
  onLoadProject,
  onExportPng,
  exportPngDisabled,
  onExportGuideToggle,
  onNavigationSurfaceChange,
  onSelectedTextTargetChange,
  onTextTargetValueChange,
  onTextTargetEditComplete,
  previewTextControlHandlers,
}: CaseInsertEditorShellProps) {
  const [peek, setPeek] = useState<ReturnType<typeof caseInsertPresetPresentation.preview>>()
  const activeTemplateState = caseInsert.templates[activeTemplatePane]
  const setupSidebarPanels =
    getCaseInsertSidebarSetupPanels(activeTemplatePane)
  const supportedNavigationSurfaces =
    getCaseInsertFormatNavigationSurfaces(getCaseInsertTemplate(caseInsert.templateType))
  const availableRoles = getEditorNavigationShellRoleSectionItems(activeNavigationSurface)
  const roleSectionItems = flow
    ? flow.step.panels.flatMap(id => availableRoles.filter(section => section.id === id))
    : availableRoles

  function renderCaseInsertSidebarPanel(panel: CaseInsertSidebarPanel) {
    if (flow && (panel.id === 'projectFile' || panel.id === 'exportOptions' || !flow.show(panel.id))) return null
    switch (panel.id) {
      case 'projectFile':
        return (
          <CaseInsertProjectPanel
            key={panel.id}
            projectStatus={projectStatus}
            onMainMenu={onMainMenu}
            onNewCaseInsert={onNewCaseInsert}
            onNewDisc={onNewDisc}
            onSaveProject={onSaveProject}
            onLoadProject={onLoadProject}
            onExportPng={onExportPng}
            exportPngDisabled={exportPngDisabled}
          />
        )
      case 'exportOptions':
        return (
          <WorkflowPresentationOutlet
            key={panel.id}
            workflowId="workflow.export-options"
          >
            <CaseInsertExportOptionsPanel
              caseInsert={caseInsert}
              activeTemplatePane={activeTemplatePane}
              onExportGuideToggle={onExportGuideToggle}
            />
          </WorkflowPresentationOutlet>
        )
      case 'game':
        return (
          <WorkflowPresentationOutlet
            key={panel.id}
            workflowId="workflow.game"
          >
            <GamePanel {...gamePanelProps} />
          </WorkflowPresentationOutlet>
        )
      case 'template':
        return (
          <CaseInsertTemplatePanel
            key={panel.id}
            caseInsert={caseInsert}
            activeTemplatePane={activeTemplatePane}
          />
        )
      case 'layoutPresets':
        return (
          <WorkflowPresentationOutlet
            key={panel.id}
            workflowId="workflow.case-layout-presets"
          >
            <CaseInsertLayoutPresetsPanel
              key={caseInsertPresetPresentation.sessionId}
              controller={caseInsertPresetPresentation}
              history={presetHistory}
              onPreview={setPeek}
            />
          </WorkflowPresentationOutlet>
        )
      default:
        return null
    }
  }

  function renderCaseInsertSteamBrandingPanel() {
    if (flow && !flow.show('branding')) return null
    if (activeNavigationSurface === 'front' && activeTemplatePane === 'cover') {
      return (
        <EditorPanel title="Steam Branding">
          <CaseInsertTemplateSteamBrandingControls
            paneId={activeTemplatePane}
            templateState={activeTemplateState}
            projectMetadata={brandingSources.projectMetadata}
            actions={editor}
            imageSources={imageSources}
            getBrandingControls={getBrandingControls}
            logoCandidateDiscovery={logoCandidateDiscovery}
            handleFindLogoCandidates={handleFindLogoCandidates}
            onSelectedTextTargetChange={onSelectedTextTargetChange}
          />
        </EditorPanel>
      )
    }

    if (activeNavigationSurface === 'spine') {
      return (
        <EditorPanel title="Steam Branding">
          <CaseInsertSpineSteamBrandingControls
            spine={caseInsert.spine}
            projectMetadata={brandingSources.projectMetadata}
            actions={spineEditor}
            imageSources={imageSources}
            getBrandingControls={getBrandingControls}
            logoCandidateDiscovery={logoCandidateDiscovery}
            handleFindLogoCandidates={handleFindLogoCandidates}
            onSelectedTextTargetChange={onSelectedTextTargetChange}
          />
        </EditorPanel>
      )
    }

    return null
  }

  return (
    <ArtworkColorSources.Provider value={caseColorSources(
      sessionId, selectedTextTarget, caseInsert, activeTemplatePane,
    )}>
    <GuidedBoard flow={flow}
      className="app-shell case-insert-app-shell"
      smokeId="case-insert-editor"
    >
      <aside
        className={flow ? 'guided-controls' : 'sidebar case-insert-sidebar'}
        data-smoke-id={flow ? undefined : 'case-insert-sidebar'}
      >
        {!flow && <>
        <h1
          id="case-insert-editor-heading"
          ref={editorHeadingRef}
          tabIndex={-1}
        >
          Steam Backup Label Studio
        </h1>
        <p className="muted">{getCaseInsertSidebarStatusLabel(activeTemplatePane)}</p>

        <CaseInsertSurfaceTabs
          activeSurfaceId={activeNavigationSurface}
          onSurfaceChange={onNavigationSurfaceChange}
          supportedSurfaceIds={supportedNavigationSurfaces}
          trailingAction={
            activeNavigationSurface === 'spine' ? (
              <CaseInsertSpineMirrorToggle
                mirrored={caseInsert.spine.mirrored}
                onMirroredChange={spineEditor.handleSpineMirroredChange}
              />
            ) : null
          }
        />

        </>}
        {flow && activeNavigationSurface === 'spine' && !flow.step.review && (
          <CaseInsertSpineMirrorToggle mirrored={caseInsert.spine.mirrored} onMirroredChange={spineEditor.handleSpineMirroredChange} />
        )}
        {setupSidebarPanels.map(renderCaseInsertSidebarPanel)}

        <div
          id="case-surface-controls"
          role={flow ? undefined : 'tabpanel'}
          aria-labelledby={flow ? undefined : `case-surface-${activeNavigationSurface}`}
        >
          {!flow && renderCaseInsertSteamBrandingPanel()}

          {roleSectionItems.map((section) => (
            <EditorNavigationRolePanel
              key={section.id}
              label={section.label}
              smokeId={section.smokeId}
            >
              {section.id === 'background-artwork' ? (
                <CaseInsertTemplateBackgroundArtworkControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'game-title' ? (
                <CaseInsertTemplateGameTitleControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'spine-background-artwork' ? (
                <CaseInsertSpineBackgroundArtworkControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'vertical-game-logo-title' ? (
                <CaseInsertSpineGameTitleControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'game-info-logos' &&
                activeNavigationSurface === 'spine' ? (
                <CaseInsertSpineGameInfoLogoControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'additional-artwork' &&
                activeNavigationSurface === 'front' ? (
                <CaseInsertTemplateAdditionalArtworkControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'additional-artwork' &&
                activeNavigationSurface === 'spine' ? (
                <CaseInsertSpineAdditionalArtworkControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'additional-text' &&
                activeNavigationSurface === 'spine' ? (
                <CaseInsertSpineAdditionalTextControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'additional-text' ? (
                <CaseInsertTemplateAdditionalTextControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'company-logos' ? (
                <CaseInsertTemplateCompanyLogoControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'game-info-logos' ? (
                <CaseInsertTemplateGameInfoLogoControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'screenshots' ? (
                <CaseInsertTemplateScreenshotsControls
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'game-description-text' ? (
                <CaseInsertTemplateGameDescriptionTextControls
                  copyFitSources={activeTemplatePane === 'tray' && imageSources.selectedSteamGame ? brandingSources : undefined}
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'feature-bullets-callouts' ? (
                <CaseInsertTemplateFeatureBulletsControls
                  copyFitSources={activeTemplatePane === 'tray' && imageSources.selectedSteamGame ? brandingSources : undefined}
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'system-requirements' ? (
                <CaseInsertTemplateSystemRequirementsControls
                  copyFitSources={activeTemplatePane === 'tray' && imageSources.selectedSteamGame ? brandingSources : undefined}
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'company-logo' ? (
                <CaseInsertSpineCompanyLogoControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'optional-media-format-type' ? (
                <CaseInsertSpineOptionalMediaFormatTypeControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'legal-info' &&
                activeNavigationSurface === 'spine' ? (
                <CaseInsertSpineLegalInfoControls
                  spine={caseInsert.spine}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={spineEditor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : section.id === 'legal-info' ? (
                <CaseInsertTemplateLegalInfoControls
                  copyFitSources={activeTemplatePane === 'tray' && imageSources.selectedSteamGame ? brandingSources : undefined}
                  paneId={activeTemplatePane}
                  templateState={activeTemplateState}
                  projectMetadata={brandingSources.projectMetadata}
                  actions={editor}
                  imageSources={imageSources}
                  getBrandingControls={getBrandingControls}
                  logoCandidateDiscovery={logoCandidateDiscovery}
                  handleFindLogoCandidates={handleFindLogoCandidates}
                  onSelectedTextTargetChange={onSelectedTextTargetChange}
                />
              ) : null}
              {section.id === 'game-info-logos' && (
                <CaseArchiveCodeControls
                  key={sessionId}
                  code={caseInsert.templates.tray.archiveCode}
                  steamAppId={brandingSources.projectMetadata.steamAppId}
                  surface={activeNavigationSurface}
                  actions={editor}
                  onPlace={flow?.placeOnBack ?? (() => onNavigationSurfaceChange('back'))}
                />
              )}
            </EditorNavigationRolePanel>
          ))}
          {flow && renderCaseInsertSteamBrandingPanel()}
        </div>
      </aside>

      <CaseInsertPreview
        menuRevision={menuRevision}
        menuOwners={{
          guided: !!flow, deleteOwners,
          session: sessionId,
          surface: activeNavigationSurface,
          navigate: onNavigationSurfaceChange,
          addSlot: editor.handleAddGroupedImageSlot,
          addSpineSlot: spineEditor.handleAddSpineGroupedImageSlot,
        }}
        inspectorKey={JSON.stringify([sessionId, caseInsert.templateType, activeTemplatePane, activeNavigationSurface])}
        caseInsert={peek && peek.session === caseInsertPresetPresentation.head ? peek.design : caseInsert}
        activeTemplatePane={activeTemplatePane}
        brandingSources={brandingSources}
        selectedTextTarget={selectedTextTarget}
        caseInsertPreviewRef={caseInsertPreviewRef}
        pointerHandlers={pointerHandlers}
        statusToasts={statusToasts}
        onSelectedTextTargetChange={onSelectedTextTargetChange}
        onTextTargetValueChange={onTextTargetValueChange}
        onTextTargetEditComplete={onTextTargetEditComplete}
        previewTextControlHandlers={previewTextControlHandlers}
      />
    </GuidedBoard>
    </ArtworkColorSources.Provider>
  )
}
