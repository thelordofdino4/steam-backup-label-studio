import { useDiscContinuousDraft } from './useDiscContinuousDraft.ts'
import { useDiscDocumentField } from './useDiscDocumentField.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import { useDiscImageImport } from './useDiscImageImport.ts'
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { clampProjectTechnicalMarksToSafeZone } from '../layout/discElementSafeZone'
import {
  addTechnicalMarkAsset,
  clearTechnicalMarkImage,
  createDefaultProjectTechnicalMarks,
  getProjectTechnicalMarkAsset,
  getProjectTechnicalMarkAssetEntries,
  getTechnicalMarkValuesForRestore,
  readCommittedTechnicalMarks,
  removeTechnicalMarkAsset,
  resetProjectTechnicalMarkLayout,
  updateTechnicalMarkLabel,
  updateTechnicalMarkLayoutField,
  updateTechnicalMarkSource,
  updateTechnicalMarkToggle,
  type TechnicalMarkLayoutField,
} from '../project/projectTechnicalMarks'
import { applyImportedTechnicalMark } from '../project/projectVisualAssetImport'
import type {
  ProjectTechnicalMarks,
  TechnicalMarkSource,
  TechnicalMarkValue,
} from '../project/projectTypes'
import type { DiscTemplate } from '../types/template'

type UseTechnicalMarksOptions = {
  selectedDiscTemplate: DiscTemplate
  finishOtherGesture?: () => boolean
  announceStatus: (message: string) => void
}

export function useTechnicalMarks({
  selectedDiscTemplate,
  finishOtherGesture,
  announceStatus,
}: UseTechnicalMarksOptions) {
  const asyncWork = useProjectAsyncWork()
  const field = useDiscDocumentField('technicalMarks')
  const disc = field.readSession()
  const { controller: draft, value: draftValue } = useDiscContinuousDraft<ProjectTechnicalMarks>('artwork')
  const accepted = useMemo(() => readCommittedTechnicalMarks(field.value, selectedDiscTemplate), [field.value, selectedDiscTemplate])
  // Case placement commits into its target slot. These are the source choices for its next placement.
  const [caseSources, setCaseSources] = useState(createDefaultProjectTechnicalMarks)
  const caseSourceRef = useRef(caseSources)
  const projectTechnicalMarks = disc ? accepted : caseSources
  function setProjectTechnicalMarks(action: ProjectTechnicalMarks | ((current: ProjectTechnicalMarks) => ProjectTechnicalMarks)) {
    if (!disc) {
      const next = typeof action === 'function' ? action(caseSourceRef.current) : action
      caseSourceRef.current = next
      setCaseSources(next)
      return next
    }
    return field.edit((root, session) => {
      if (session.revision !== disc.revision || session.project.technicalMarks !== field.value) return
      const generation = root.getStateSnapshot().generation
      const marks = typeof action === 'function' ? action(accepted) : action
      const result = root.commitDiscEditorDocumentEdit({ kind: 'technical-marks', marks, sessionId: session.id, expectedGeneration: generation })
      if (result === 'committed' || result === 'no-op') return readCommittedTechnicalMarks(field.readField(), selectedDiscTemplate)
    })
  }
  function editMarks(action: ProjectTechnicalMarks | ((current: ProjectTechnicalMarks) => ProjectTechnicalMarks)) {
    if (disc && finishOtherGesture && !finishOtherGesture()) return
    return setProjectTechnicalMarks(action)
  }
  function resetCaseTechnicalSources() {
    asyncWork.invalidateAll()
    caseSourceRef.current = createDefaultProjectTechnicalMarks()
    setCaseSources(caseSourceRef.current)
  }
  function beginGeometry(key: string) {
    return draft.begin(key, accepted, value => !!setProjectTechnicalMarks(value))
  }
  function technicalMarkRangeGesture(value: TechnicalMarkValue, field: TechnicalMarkLayoutField, assetId?: string | null) {
    return {
      begin: beginGeometry,
      update: (key: string, amount: number) => draft.update(key, marks => clampProjectTechnicalMarksToSafeZone(
        updateTechnicalMarkLayoutField(marks, value, field, amount, assetId), selectedDiscTemplate)),
      finish: draft.finish, cancel: draft.cancel,
    }
  }
  function setGroupVisibility(enabled: boolean, remembered: TechnicalMarkValue[]) {
    editMarks(before => {
      let next = before
      if (enabled) {
        for (const value of getTechnicalMarkValuesForRestore(before, remembered)) {
          next = before.values.includes(value) ? updateTechnicalMarkLayoutField(next, value, 'enabled', true) :
            updateTechnicalMarkToggle(next, value, true, selectedDiscTemplate)
          next = clampProjectTechnicalMarksToSafeZone(next, selectedDiscTemplate)
        }
      } else {
        for (const value of before.values) {
          for (const { assetId } of getProjectTechnicalMarkAssetEntries(before, value)) {
            next = clampProjectTechnicalMarksToSafeZone(updateTechnicalMarkLayoutField(next, value, 'enabled', false, assetId), selectedDiscTemplate)
          }
        }
      }
      return next
    })
  }

  function handleTechnicalMarkToggle(value: TechnicalMarkValue, enabled: boolean) {
    editMarks((currentMarks) =>
      clampProjectTechnicalMarksToSafeZone(
        updateTechnicalMarkToggle(
          currentMarks,
          value,
          enabled,
          selectedDiscTemplate,
        ),
        selectedDiscTemplate,
      ),
    )
  }

  const imageImport = useDiscImageImport(projectTechnicalMarks, asyncWork, 'image.disc-technical-mark-import', announceStatus)

  async function handleTechnicalMarkUpload(
    value: TechnicalMarkValue,
    event: ChangeEvent<HTMLInputElement>,
    assetId?: string | null,
    onImported?: (state: ProjectTechnicalMarks) => void,
  ) {
    return imageImport.upload<ProjectTechnicalMarks | undefined>({
      event,
      lane: `image:technical:${value}:${assetId ?? "primary"}`,
      selectSize: state => getProjectTechnicalMarkAsset(state, value, selectedDiscTemplate, assetId).customImageSize,
      acceptedSize: state => state && getProjectTechnicalMarkAsset(state, value, selectedDiscTemplate, assetId).customImageSize,
      invalidFileMessage: 'Choose an image file for the technical mark.',
      successMessage: file => `Using ${file.name} as the technical mark.`,
      apply: (importedImage) => {
        const nextMarks = applyImportedTechnicalMark(
          disc ? accepted : caseSourceRef.current,
          value,
          importedImage,
          selectedDiscTemplate,
          assetId,
        )

        const committed = editMarks(nextMarks)
        if (committed) onImported?.(committed)
        return committed
      },
    })
  }

  function handleTechnicalMarkSourceChange(
    value: TechnicalMarkValue,
    source: TechnicalMarkSource,
    assetId?: string | null,
  ) {
    editMarks((currentMarks) =>
      clampProjectTechnicalMarksToSafeZone(
        updateTechnicalMarkSource(currentMarks, value, source, assetId),
        selectedDiscTemplate,
      ),
    )
  }

  function handleTechnicalMarkLayoutChange(
    technicalValue: TechnicalMarkValue,
    field: TechnicalMarkLayoutField,
    layoutValue: boolean | number,
    assetId?: string | null,
  ) {
    editMarks((currentMarks) =>
      clampProjectTechnicalMarksToSafeZone(
        updateTechnicalMarkLayoutField(
          currentMarks,
          technicalValue,
          field,
          layoutValue,
          assetId,
        ),
        selectedDiscTemplate,
      ),
    )
  }

  function handleTechnicalMarkLabelChange(
    value: TechnicalMarkValue,
    label: string,
    assetId?: string | null,
  ) {
    editMarks((currentMarks) =>
      updateTechnicalMarkLabel(currentMarks, value, label, assetId),
    )
  }

  function handleClearTechnicalMarkImage(
    value: TechnicalMarkValue,
    assetId?: string | null,
  ) {
    asyncWork.invalidateAll()
    editMarks((currentMarks) =>
      clampProjectTechnicalMarksToSafeZone(
        clearTechnicalMarkImage(currentMarks, value, assetId),
        selectedDiscTemplate,
      ),
    )

    announceStatus('Cleared custom technical mark image.')
  }

  function handleResetTechnicalMarkLayout(
    value: TechnicalMarkValue,
    assetId?: string | null,
  ) {
    asyncWork.invalidateAll()
    editMarks((currentMarks) =>
      clampProjectTechnicalMarksToSafeZone(
        resetProjectTechnicalMarkLayout(
          currentMarks,
          value,
          selectedDiscTemplate,
          assetId,
        ),
        selectedDiscTemplate,
      ),
    )

    announceStatus('Reset technical mark layout.')
  }

  function handleAddTechnicalMarkAsset(value: TechnicalMarkValue) {
    const nextMarks = clampProjectTechnicalMarksToSafeZone(
      addTechnicalMarkAsset(
        disc ? accepted : caseSourceRef.current,
        value,
        selectedDiscTemplate,
      ),
      selectedDiscTemplate,
    )

    return editMarks(nextMarks) ?? projectTechnicalMarks
  }

  function handleRemoveTechnicalMarkAsset(
    value: TechnicalMarkValue,
    assetId: string,
  ) {
    asyncWork.invalidateAll()
    const nextMarks = removeTechnicalMarkAsset(
      disc ? accepted : caseSourceRef.current,
      value,
      assetId,
    )

    return editMarks(nextMarks) ?? projectTechnicalMarks
  }

  return {
    projectTechnicalMarks,
    visibleTechnicalMarks: draftValue ?? projectTechnicalMarks,
    technicalMarkDrag: { begin: beginGeometry, update: draft.update, finish: draft.finish, cancel: draft.cancel },
    technicalMarkRangeGesture, setGroupVisibility, resetCaseTechnicalSources,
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
}
