import { useLayoutEffect, useReducer, useRef } from 'react'
import { ARTWORK_WORKFLOW_FAILURES, startArtworkWorkflow, type ArtworkWorkflowId } from '../diagnostics/artworkWorkflowDiagnostics.ts'
import type { ProjectAsyncLane, ProjectAsyncWork } from '../lifecycle/projectAsyncWork.ts'
import { ImportedImagePolicyError, MAX_IMPORTED_IMAGE_FILE_BYTES } from '../image/importedImagePolicy.ts'
import type { BackgroundImageSize } from '../project/projectTypes.ts'
import { isImageFile, readImportedImageAssetFromFile, type ImportedImageAsset, type ImportedImagePreparationStage } from '../utils/importedImageAsset.ts'
import { useApplicationDiagnostics } from './useApplicationDiagnostics.ts'

type ApplyImport<State, Value> = {
  lane: ProjectAsyncLane
  selectSize: (state: State) => BackgroundImageSize | null | undefined
  acceptedSize?: (result: Value | undefined) => BackgroundImageSize | null | undefined
  apply: (image: ImportedImageAsset) => Value
}

export function useDiscImageImport<State>(
  state: State,
  work: ProjectAsyncWork,
  workflowId: ArtworkWorkflowId,
  announceStatus: (message: string) => void,
) {
  const { observeArtworkWorkflow } = useApplicationDiagnostics()
  const pending = useRef<Array<(committed: State) => void>>([])
  const [receiptVersion, queueReceipt] = useReducer((version: number) => version + 1, 0)

  useLayoutEffect(() => {
    const receipts = pending.current.splice(0)
    for (const verify of receipts) verify(state)
  }, [state, receiptVersion])

  async function applySource<Value>({
    lane, selectSize, acceptedSize, apply, read, initialStage, successMessage, readFailureMessage,
  }: ApplyImport<State, Value> & {
    read: (stage: (stage: ImportedImagePreparationStage) => void) => Promise<ImportedImageAsset>
    initialStage: 'download' | 'read' | 'validate'
    successMessage?: string
    readFailureMessage?: string
  }): Promise<Value | undefined> {
    const request = work.begin(lane)
    const observation = startArtworkWorkflow(observeArtworkWorkflow, workflowId, request.requestId, initialStage)
    try {
      const image = await read(observation.stage)
      observation.stage('apply')
      const continuation = work.captureSessionContinuation()
      let value: Value | undefined
      if (!work.commit(request, () => { value = apply(image) })) {
        observation.finish(false)
        return
      }
      // A state setter queues an update. Observe its committed image, not
      // the enqueue (or a replayable React updater).
      pending.current.push(committed => {
        if (!work.isSessionContinuationCurrent(continuation)) {
          observation.finish(false)
          return
        }
        const expected = acceptedSize ? acceptedSize(value) : image.imageSize
        const adopted = !!expected && selectSize(committed) === expected
        observation.finish(true, adopted ? 'success' : 'failure')
        if (!adopted) announceStatus(observation.failureMessage())
        else if (successMessage) announceStatus(successMessage)
      })
      queueReceipt()
      return value
    } catch (error) {
      const fallback = observation.failureMessage()
      const message = error instanceof ImportedImagePolicyError
        ? error.message
        : fallback === ARTWORK_WORKFLOW_FAILURES.read.message ? readFailureMessage ?? fallback : fallback
      const reported = work.publish(request, () => { announceStatus(message) })
      observation.finish(reported, 'failure')
    }
  }

  async function upload<Value>({
    event, invalidFileMessage, successMessage, apply, lane, selectSize, acceptedSize, readFailureMessage,
  }: Omit<ApplyImport<State, Value>, 'apply'> & {
    event: { target: { files?: FileList | null; value: string } }
    invalidFileMessage: string
    readFailureMessage?: string
    successMessage: (file: File) => string
    apply: (image: ImportedImageAsset, file: File) => Value
  }) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!isImageFile(file)) {
      // Do not supersede another selection merely to report a bad MIME type.
      const request = work.begin('image:disc:preflight')
      const observation = startArtworkWorkflow(observeArtworkWorkflow, workflowId, request.requestId, 'validate')
      observation.finish(work.publish(request, () => { announceStatus(invalidFileMessage) }), 'failure')
      return
    }
    return applySource({
      lane, selectSize, acceptedSize, readFailureMessage,
      initialStage: file.size > MAX_IMPORTED_IMAGE_FILE_BYTES ? 'validate' : 'read',
      read: stage => readImportedImageAssetFromFile(file, stage),
      successMessage: successMessage(file),
      apply: image => apply(image, file),
    })
  }

  return { upload, applySource }
}
