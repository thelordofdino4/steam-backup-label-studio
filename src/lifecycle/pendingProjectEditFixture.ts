import { normalizeProjectMetadata } from '../project/projectMetadata.ts'
import type { SavedProject } from '../project/projectTypes.ts'

/** Simulate an editor projection already in flight when a modal or write starts. */
export function withPendingEditorChange(project: SavedProject, value: string): SavedProject {
  if (project.projectType === 'caseInsert') {
    return {
      ...project,
      title: value,
      game: { ...project.game, manualTitle: value },
      metadata: { ...normalizeProjectMetadata(project.metadata, project.title), title: value },
    }
  }
  const layout = project.editor?.guidedLayout ?? { id: 'centered-logo-archive', version: 1, omittedSlotIds: [], completedSlotIds: [] }
  return { ...project, editor: { guidedLayout: { ...layout, omittedSlotIds: [value] } } }
}

export function pendingEditorValue(project: Readonly<{
  projectType?: 'disc' | 'caseInsert'
  title: string
  editor?: { guidedLayout?: { omittedSlotIds?: readonly string[] } }
}>) {
  return project.projectType === 'caseInsert' ? project.title : project.editor?.guidedLayout?.omittedSlotIds?.at(-1)
}
