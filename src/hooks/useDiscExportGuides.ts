import { useMemo } from 'react'
import { readDiscExportGuides, type ExportGuideKey } from '../export/exportGuides.ts'
import { useDiscDocumentField } from './useDiscDocumentField.ts'

export function useDiscExportGuides() {
  const { value, edit } = useDiscDocumentField('export')
  const exportGuides = useMemo(() => readDiscExportGuides(value), [value])
  function handleExportGuideToggle(guide: ExportGuideKey, checked: boolean) {
    edit((root, session) => root.commitDiscSetting({
      sessionId: session.id, expectedRevision: session.revision, operation: { kind: 'export-guide', guide, checked },
    }))
  }
  return { exportGuides, handleExportGuideToggle }
}
