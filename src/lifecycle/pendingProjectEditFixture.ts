import { createDefaultProjectPlatformMarks } from '../project/projectPlatformMarks.ts'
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
  const defaults = createDefaultProjectPlatformMarks()
  const marks = project.platformMarks ?? defaults
  const inference = marks.inference ?? defaults.inference!
  return { ...project, platformMarks: { ...marks, inference: { ...inference, message: value } } }
}

export function pendingEditorValue(project: Readonly<{
  projectType?: 'disc' | 'caseInsert'
  title: string
  platformMarks?: { inference?: { message: string } }
}>) {
  return project.projectType === 'caseInsert' ? project.title : project.platformMarks?.inference?.message
}
