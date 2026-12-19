import type { EditorProjectType } from '../../editor/editorTypes.ts'
import type { CaseInsertNavigationSurfaceId, EditorNavigationShellRoleSectionId } from '../../editor/editorNavigationShell.ts'

export type SetupPanel = EditorNavigationShellRoleSectionId | 'game' | 'template' | 'layoutPresets' | 'branding'
export type SetupStep = {
  title: string
  hint: string
  panels: readonly SetupPanel[]
  surface?: CaseInsertNavigationSurfaceId
  review?: boolean
}

const game: SetupStep = {
  title: 'Choose your game',
  hint: 'Search Steam and select a result to bring its details and artwork into this draft. For a local design, enter a title under Additional metadata or continue without a game.',
  panels: ['game'],
}
const layout: SetupStep = {
  title: 'Layout & preset',
  hint: 'Choose the stock you will print on. Apply a preset for a starting layout, or keep the defaults. Fit artwork to the template so the physical size stays accurate.',
  panels: ['template', 'layoutPresets'],
}
const art = 'Choose high-resolution art. Crop or scale it proportionally and keep important details clear of the trim. Check the Steam banner against the image.'
const title = 'Give the game name the most visual weight. Use a clean, transparent logo or readable text. Check that the image does not already include the title.'
const marks = 'Use the correct regional rating and media format. Include only technologies the game uses. Check small marks for sharp edges.'
const companies = 'Use the developer and publisher credited for this game, with their original branding. Choose clean cutouts and keep these marks smaller than the title.'
const legal = 'Check the actual copyright, dates and notices. Use Edit in preview to write the copy and adjust contrast. Keep small type clear of the edges.'
const review: SetupStep = {
  title: 'Review your design',
  hint: 'Check contrast, font size, duplicate lettering, blurry edges and unwanted overlaps. Match the colors and type to the game. Check each mark belongs to this game. Use Back or jump to a step to make changes.',
  panels: [], review: true,
}
const disc: SetupStep[] = [
  game, layout,
  { title: 'Disc background', hint: art + ' Keep faces clear of the hub.', panels: ['background-artwork', 'branding'] },
  { title: 'Game title', hint: title, panels: ['game-title'] },
  { title: 'Game info logos', hint: marks, panels: ['game-info-logos'] },
  { title: 'Company logos', hint: companies, panels: ['company-logos'] },
  { title: 'Legal info', hint: legal, panels: ['legal-info'] },
  { title: 'Extra text & artwork', hint: 'Add disc numbers, installation notes or extra images where useful. Leave room around the center hole.', panels: ['additional-text', 'additional-artwork'] },
  review,
]
const jewel: SetupStep[] = [
  game, layout,
  { title: 'Front · Artwork & title', hint: art + ' ' + title, panels: ['background-artwork', 'game-title', 'branding'] },
  { title: 'Front · Logos', hint: marks + ' ' + companies, panels: ['game-info-logos', 'company-logos'] },
  { title: 'Front · Extras', hint: 'Add an optional edition callout, quote or tagline. Keep it secondary to the title.', panels: ['additional-text', 'additional-artwork', 'legal-info'] },
  { surface: 'back', title: 'Back · Background & screenshots', hint: 'Extend the background to the bleed and keep text inside the safe area. Pick a few distinct gameplay scenes. Three is a starting point. Drop a frame if the back feels crowded.', panels: ['background-artwork', 'screenshots'] },
  { surface: 'back', title: 'Back · Story & features', hint: 'Lead with a short description. Add feature bullets beside the screenshots. Trim wording before shrinking the type.', panels: ['game-description-text', 'feature-bullets-callouts', 'game-title', 'additional-text'] },
  { surface: 'back', title: 'Back · Logos & marks', hint: marks + ' ' + companies, panels: ['game-info-logos', 'company-logos'] },
  { surface: 'back', title: 'Back · Requirements & legal', hint: 'Use readable text for system requirements. ' + legal, panels: ['system-requirements', 'legal-info'] },
  { surface: 'spine', title: 'Spines · Title & company', hint: 'Center the title and place the company mark near the end of each spine. Check both sides for bleed across the folds.', panels: ['vertical-game-logo-title', 'company-logo', 'spine-background-artwork', 'branding'] },
  { surface: 'spine', title: 'Spines · Marks & extras', hint: 'Keep both spines legible. Leave space between the format mark, logo and title.', panels: ['optional-media-format-type', 'game-info-logos', 'legal-info', 'additional-text', 'additional-artwork'] },
  review,
]

export function guidedSteps(kind: EditorProjectType): readonly SetupStep[] {
  return kind === 'disc' ? disc : jewel
}
