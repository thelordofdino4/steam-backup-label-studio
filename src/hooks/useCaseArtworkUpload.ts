import type { LoadedCaseInsertImageSlotSource } from '../caseInsert/imageSlotSourceApply.ts'
import type { ImportedImagePreparationStage } from '../utils/importedImageAsset.ts'
import { useLayoutEffect, useReducer, useRef } from 'react'
import {
  getCaseInsertImageSlotUploadFile,
  loadUploadedCaseInsertImageSlotImage,
  type CaseInsertImageSlotUploadFileEvent,
} from '../caseInsert/imageSlotSourceImport.ts'
import type { CaseInsertImageSlotImageInput } from '../caseInsert/types.ts'
import { startArtworkWorkflow, type ArtworkWorkflowId } from '../diagnostics/artworkWorkflowDiagnostics.ts'
import type { ProjectAsyncLane, ProjectAsyncWork } from '../lifecycle/projectAsyncWork.ts'
import type { ProjectCaseInsertImageSlot, ProjectJewelCaseState } from '../project/projectTypes.ts'
import { useApplicationDiagnostics } from './useApplicationDiagnostics.ts'

export type LoadCaseArtworkSource = (
  announce: (message: string) => void,
  onStage: (stage: ImportedImagePreparationStage) => void,
) => Promise<LoadedCaseInsertImageSlotSource | null>

type ApplyImage = (image: CaseInsertImageSlotImageInput) => boolean | void
type SelectSlot = (project: ProjectJewelCaseState) => Pick<ProjectCaseInsertImageSlot, 'imageSize'> | null | undefined

export function useCaseArtworkUpload(
  project: ProjectJewelCaseState,
  asyncWork: ProjectAsyncWork,
  announceStatus: (message: string) => void,
) {
  const { observeArtworkWorkflow } = useApplicationDiagnostics()
  const pending = useRef<Array<(project: ProjectJewelCaseState) => void>>([])
  const [receiptVersion, queueReceipt] = useReducer((version: number) => version + 1, 0)

  useLayoutEffect(() => {
    const receipts = pending.current.splice(0)
    for (const verify of receipts) verify(project)
  }, [project, receiptVersion])

  const upload = async function (
    lane: ProjectAsyncLane,
    label: string,
    event: CaseInsertImageSlotUploadFileEvent,
    selectSlot: SelectSlot,
    apply: ApplyImage,
    options?: { workflowId: ArtworkWorkflowId; successMessage?: (label: string) => string },
  ) {
    const workflowId = options?.workflowId ?? 'image.case-artwork-import'
    const uploadFile = getCaseInsertImageSlotUploadFile({
      announceStatus,
      event,
      label,
      onRejectedFile: () => {
        // Preflight rejects without opening a mutation lane or retiring existing work.
        const request = asyncWork.begin('image:case:preflight')
        const observation = startArtworkWorkflow(observeArtworkWorkflow,
          workflowId, request.requestId, 'validate')
        observation.finish(asyncWork.publish(request, () => {}), 'failure')
      },
    })
    if (!uploadFile) return

    const request = asyncWork.begin(lane)
    const observation = startArtworkWorkflow(observeArtworkWorkflow,
      workflowId, request.requestId, 'read')
    const image = await loadUploadedCaseInsertImageSlotImage({
      announceStatus: message => { if (asyncWork.isCurrent(request)) announceStatus(message) },
      uploadFile,
      onStage: observation.stage,
    })
    if (!image) {
      observation.finish(asyncWork.publish(request, () => {}), 'failure')
      return
    }

    commitImage(request, observation, image, selectSlot, apply,
      options?.successMessage?.(uploadFile.statusLabel) ?? 'Selected ' + uploadFile.statusLabel + ' image.')
  }

  async function applySource(
    lane: ProjectAsyncLane,
    initialStage: 'download' | 'read',
    loadSource: LoadCaseArtworkSource,
    selectSlot: SelectSlot,
    apply: ApplyImage,
    workflowId: ArtworkWorkflowId = 'image.case-artwork-source-import',
  ) {
    const request = asyncWork.begin(lane)
    const observation = startArtworkWorkflow(observeArtworkWorkflow,
      workflowId, request.requestId, initialStage)
    let loaded: LoadedCaseInsertImageSlotSource | null
    try {
      loaded = await loadSource(
        message => { if (asyncWork.isCurrent(request)) announceStatus(message) },
        observation.stage,
      )
    } catch {
      loaded = null
    }
    if (!loaded) {
      const reported = asyncWork.publish(request, () => { announceStatus(observation.failureMessage()) })
      observation.finish(reported, 'failure')
      return
    }
    commitImage(request, observation, loaded.image, selectSlot, apply, loaded.successStatus)
  }

  function commitImage(
    request: ReturnType<ProjectAsyncWork['begin']>,
    observation: ReturnType<typeof startArtworkWorkflow>,
    image: CaseInsertImageSlotImageInput,
    selectSlot: SelectSlot,
    apply: ApplyImage,
    successMessage: string,
  ) {
    observation.stage('apply')
    const continuation = asyncWork.captureSessionContinuation()
    let documentAccepted: boolean | void = undefined
    try {
      const accepted = asyncWork.commit(request, () => { documentAccepted = apply(image) })
      if (!accepted) {
        observation.finish(false)
        return
      }
    } catch {
      const reported = asyncWork.publish(request, () => {
        announceStatus(observation.failureMessage())
      })
      observation.finish(reported, 'failure')
      return
    }

    // A document transaction reports adoption synchronously; legacy slots still require a render receipt.
    if (typeof documentAccepted === 'boolean') {
      observation.finish(true, documentAccepted ? 'success' : 'failure')
      announceStatus(documentAccepted ? successMessage : observation.failureMessage())
      return
    }

    // The Case setter queues a React update. Only committed state matching the
    // fresh decoder size object proves this image was adopted, even on reload
    // of identical bytes. Never report from a potentially replayed updater.
    const imageSize = image.imageSize
    pending.current.push(committed => {
      if (!asyncWork.isSessionContinuationCurrent(continuation)) {
        observation.finish(false)
        return
      }
      const applied = selectSlot(committed)?.imageSize === imageSize
      observation.finish(true, applied ? 'success' : 'failure')
      announceStatus(applied ? successMessage : observation.failureMessage())
    })
    queueReceipt()
  }

  return { upload, applySource }
}
