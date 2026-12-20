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
  hint: 'Search Steam by name or App ID, then select your game. Steam can supply the title, artwork, studio credits and other details so you have less to enter by hand. You can change them later. To use your own files, enter a title under Additional metadata or just choose Next.',
  panels: ['game'],
}
const layout: SetupStep = {
  title: 'Layout & presets',
  hint: 'Check the size of your paper or disc first. Try a layout to arrange the elements you chose. Use Apply to keep the preset, or leave your design as it is.',
  panels: ['template', 'layoutPresets'],
}
const art = 'Pick an image from your Steam results, look for screenshots or upload a local file. Use a high-resolution image and adjust its scale and position to fill the print area without stretching it. Keep important details clear of the trim and Steam banner.'
const title = 'Make the title easy to read. Steam may have already supplied a logo. You can replace it or use text instead. If the artwork already includes the name, leave both off.'
const marks = 'These small symbols tell people which disc format, platforms, age rating and technologies apply to the game. Turn on only the ones you need and check the rating for your region.'
const companies = 'Add the developer and publisher credited for this game. Try Find logo candidates first, or upload a clean copy from your computer. Keep the company logos smaller than the game title.'
const legal = 'Check the copyright, year and notices against the game credits. Enable the text and choose Edit in preview. Type on the design, then use the ribbon to adjust font, layout and contrast. Click outside the text to finish.'
const review: SetupStep = {
  title: 'Review your design',
  hint: 'Check contrast, font size, duplicate lettering, blurry edges and unwanted overlaps. Match the colors and type to the game. Check each mark belongs to this game. Use Back or jump to a step to make changes.',
  panels: [], review: true,
}
const disc: SetupStep[] = [
  game,
  { title: 'Disc background', hint: art + ' Keep faces clear of the hub.', panels: ['background-artwork', 'branding'] },
  { title: 'Game title', hint: title + ' Use the checkboxes below to choose what prints. Select Edit in preview to style the text.', panels: ['game-title'] },
  { title: 'Game info logos', hint: marks, panels: ['game-info-logos'] },
  { title: 'Company logos', hint: companies, panels: ['company-logos'] },
  { title: 'Legal info', hint: legal + ' On a disc, you can curve the notice around the rim and choose the top or bottom arc.', panels: ['legal-info'] },
  { title: 'Extra text & artwork', hint: 'Use extra text for a disc number, backup date or installation instructions. Turn on a field and choose Edit in preview to change it. Use Additional Artwork to add an image, then position and resize it clear of the center hole.', panels: ['additional-text', 'additional-artwork'] },
  layout,
  review,
]
const jewel: SetupStep[] = [
  game,
  { title: 'Front · Artwork & title', hint: art + ' ' + title, panels: ['background-artwork', 'game-title', 'branding'] },
  { title: 'Front · Logos', hint: marks + ' ' + companies, panels: ['game-info-logos', 'company-logos'] },
  { title: 'Front · Extras', hint: 'Use Additional Text for an edition label, quote or tagline. Choose Edit in preview to write it. Add an image under Additional Artwork and adjust its position and size.', panels: ['additional-text', 'additional-artwork', 'legal-info'] },
  { surface: 'back', title: 'Back · Background & screenshots', hint: 'Extend the background to the bleed and keep text inside the safe area. Pick a few distinct gameplay scenes. Three is a starting point. Drop a frame if the back feels crowded.', panels: ['background-artwork', 'screenshots'] },
  { surface: 'back', title: 'Back · Story & features', hint: 'Lead with a short description. Add feature bullets beside the screenshots. Trim wording before shrinking the type.', panels: ['game-description-text', 'feature-bullets-callouts', 'game-title', 'additional-text'] },
  { surface: 'back', title: 'Back · Logos & marks', hint: marks + ' ' + companies, panels: ['game-info-logos', 'company-logos'] },
  { surface: 'back', title: 'Back · Requirements & legal', hint: 'Use readable text for system requirements. ' + legal, panels: ['system-requirements', 'legal-info'] },
  { surface: 'spine', title: 'Spines · Title & company', hint: 'Center the title and place the company mark near the end of each spine. Check both sides for bleed across the folds.', panels: ['vertical-game-logo-title', 'company-logo', 'spine-background-artwork', 'branding'] },
  { surface: 'spine', title: 'Spines · Marks & extras', hint: 'Keep both spines legible. Leave space between the format mark, logo and title.', panels: ['optional-media-format-type', 'game-info-logos', 'legal-info', 'additional-text', 'additional-artwork'] },
  layout,
  review,
]

export function guidedSteps(kind: EditorProjectType): readonly SetupStep[] {
  return kind === 'disc' ? disc : jewel
}
