import { createCaseInsertPresetAssignmentSnapshot } from '../caseInsert/presetAssignmentSnapshot.ts'
import { captureNormalizedProjectSnapshot, type NormalizedCaseInsertProject } from '../lifecycle/canonicalProject.ts'
import type { ProjectJewelCaseState, SavedCaseInsertProject } from '../project/projectTypes.ts'
import { applyCaseInsertPresetAggregateLayoutWrites } from './caseInsertPresetAggregateFieldTransition.ts'
import { createCaseInsertPresetResolvedLayoutProposal } from './caseInsertPresetApplyPlanning.ts'
import { applyCaseInsertPresetReviewedArtworkActions } from './caseInsertPresetArtworkActionTransition.ts'
import { resolveCaseInsertPresetAssignments } from './caseInsertPresetAssignmentResolution.ts'
import type { CaseInsertPresetCatalog } from './caseInsertPresetCatalog.ts'

import type { NamedCaseLayout } from './caseUserLayout.ts'

export type CasePresetRecipeRequest = Readonly<{
  sessionId: string
  expectedRevision: number
  namedLayout?: NamedCaseLayout
  preset: Readonly<{ id: string; revision: number }>
}>

type RecipeResult =
  | { ok: true; project: NormalizedCaseInsertProject }
  | { ok: false; message: string }

/** Compute from the admitted document. Historical catalog attachments are metadata,
 * not instructions to replay on an ordinary edit or when opening a file. */
export function planCasePresetRecipe(
  project: NormalizedCaseInsertProject,
  request: CasePresetRecipeRequest,
  catalog: CaseInsertPresetCatalog,
): RecipeResult {
  const snapshot = createCaseInsertPresetAssignmentSnapshot({
    sessionId: request.sessionId, projectRevision: request.expectedRevision, project,
  })
  if (!snapshot.ok) return { ok: false, message: 'This Case template cannot accept the selected layout.' }
  const requestedScope = { kind: 'complete' } as const
  const selection = catalog.resolve(request.preset)
  if (!selection.ok) return { ok: false, message: 'The selected preset revision is unavailable. Choose an available preset.' }
  const preset = { id: selection.value.definition.id, revision: selection.value.definition.revision }
  const resolution = resolveCaseInsertPresetAssignments({
    catalog, reference: preset, requestedScope, snapshot: snapshot.value,
    expectedSnapshotIdentity: snapshot.value.identity,
  })
  const plan = createCaseInsertPresetResolvedLayoutProposal({
    resolution, expected: { projectKind: 'caseInsert', preset, requestedScope, snapshotIdentity: snapshot.value.identity },
  })
  if (!plan.ok) {
    if (plan.status === 'blocked') {
      const blocker = plan.blockers[0]
      const target = blocker && ('objectId' in blocker ? blocker.objectId : 'assignmentId' in blocker ? blocker.assignmentId : blocker.kind)
      return { ok: false, message: `Cannot place ${target ?? 'this layout'} on the current Case template. Check the assigned objects or choose another preset.` }
    }
    return { ok: false, message: 'This preset cannot be applied to the current Case layout. Check the template and selected revision.' }
  }
  if (plan.objectCreationActions.length === 0 && plan.fieldActions.every(action => action.semanticNoOp) &&
      plan.artworkViewportActions.every(action => action.semanticNoOp)) return { ok: true, project }

  const artwork = applyCaseInsertPresetReviewedArtworkActions({
    aggregate: snapshot.value.caseInsert as ProjectJewelCaseState,
    objectCreationActions: plan.objectCreationActions, artworkViewportActions: plan.artworkViewportActions,
  })
  if (!artwork.ok) return { ok: false, message: `The screenshot slot could not be framed (${artwork.code}). Check the Tray artwork and try again.` }
  const fields = applyCaseInsertPresetAggregateLayoutWrites(artwork.aggregate as ProjectJewelCaseState,
    plan.fieldActions.map(action => ({
      id: action.id, kind: action.kind, featureOwnerId: action.featureOwnerId,
      bindingKind: action.object.bindingKind, bindingId: action.object.bindingId,
      runtimeObjectId: action.object.runtimeId, fieldId: action.fieldId,
      currentValuePrecondition: action.currentValue, proposedValue: action.proposedValue,
    })))
  if (!fields.ok) return { ok: false, message: `The assigned Case object could not be placed (${fields.code}). Check its placement and try again.` }
  const updated = captureNormalizedProjectSnapshot(
    { ...project, caseInsert: fields.aggregate } as SavedCaseInsertProject, project,
  ) as NormalizedCaseInsertProject
  return { ok: true, project: updated }
}
