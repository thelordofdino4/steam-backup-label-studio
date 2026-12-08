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

  return async function upload(
    lane: ProjectAsyncLane,
    label: string,
    event: CaseInsertImageSlotUploadFileEvent,
    selectSlot: SelectSlot,
    apply: (image: CaseInsertImageSlotImageInput) => void,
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

    observation.stage('apply')
    const continuation = asyncWork.captureSessionContinuation()
    try {
      const accepted = asyncWork.commit(request, () => { apply(image) })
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

    // The Case setter queues a React update. Only committed state matching the
    // fresh decoder size object proves this upload was adopted, even on reload
    // of identical bytes. Never report from a potentially replayed updater.
    const { statusLabel } = uploadFile
    const imageSize = image.imageSize
    pending.current.push(committed => {
      if (!asyncWork.isSessionContinuationCurrent(continuation)) {
        observation.finish(false)
        return
      }
      const applied = selectSlot(committed)?.imageSize === imageSize
      observation.finish(true, applied ? 'success' : 'failure')
      announceStatus(applied ? (options?.successMessage?.(statusLabel) ?? `Selected ${statusLabel} image.`) : observation.failureMessage())
    })
    queueReceipt()
  }
}
