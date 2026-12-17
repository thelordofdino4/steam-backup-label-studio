import { readDiscUserPresetOwners } from '../app/appDiscUserPresetOwners.ts'
import { planDiscTemplateDocumentEdit } from '../app/appDiscTemplateDocumentPlan.ts'
import { getDiscTextLabel } from '../discText/index.ts'
import type { DiscTextLayoutSettings } from '../discText/types.ts'
import type { DiscTextStyleSettings } from '../discText/styles.ts'
import type { ExportGuideKey } from '../export/exportGuides.ts'
import type { DiscTemplateGeometryGuardrailState } from '../layout/discTemplateGeometryGuardrail.ts'
import { captureDiscStyleProfile, profileTemplate, type DiscStyleProfile } from '../presets/discStyleProfile.ts'
import { isDiscStyleProfile } from '../presets/discUserPresetLibrary.ts'
import { updateMediaMarkLayoutField } from '../project/projectMediaMark.ts'
import { updatePlatformMarkLayoutField } from '../project/projectPlatformMarks.ts'
import { setDiscTechnicalMarkGroupEnabled } from '../project/projectTechnicalMarks.ts'
import { commitCustomDiscTemplateDimensions, createDefaultDiscTemplateState, readSavedDiscTemplate } from '../templates/discTemplateStateModel.ts'
import type { DiscTemplate } from '../types/template.ts'
import { captureDiscRemainderWithOwnedBackground, normalizedProjectValueMatches as same,
  replaceCapturedDiscBrandingMark, replaceCapturedDiscPrintedText, replaceCapturedDiscSetting,
  replaceCapturedDiscTechnicalMarks } from './canonicalProject.ts'
import { applyDiscPresetSettings } from './discNamedGuideCompletion.ts'
import type { DiscProjectSession } from './projectSession.ts'

export type ProfileGeometry = {
  clampText(layout: DiscTextLayoutSettings, template: DiscTemplate, styles: DiscTextStyleSettings): DiscTextLayoutSettings
  guard: DiscTemplateGeometryGuardrailState
}

// Only a plan prepared here can be committed. Never accept a project patch from IndexedDB.
const prepared = new WeakSet<DiscStylePlan>()
export type DiscStylePlan = Readonly<{
  basis: DiscProjectSession
  target: DiscProjectSession['project']
  changes: readonly string[]
  moved: readonly string[]
  notice: string
  needsReview: boolean
}>

export function isCurrentDiscStylePlan(plan: DiscStylePlan, current: DiscProjectSession) {
  return prepared.has(plan) && plan.basis.id === current.id && plan.basis.revision === current.revision &&
    plan.basis.project === current.project
}

export function planDiscStyleProfile(basis: DiscProjectSession, profile: DiscStyleProfile, geometry: ProfileGeometry) {
  const project = basis.project
  const template = isDiscStyleProfile(profile) && profileTemplate(profile)
  if (!template) throw new Error('Choose a valid Disc profile.')
  const from = readSavedDiscTemplate(project.template).selectedDiscTemplate
  const owners = readDiscUserPresetOwners(project, from)
  const current = captureDiscStyleProfile(project, owners)
  const changes: string[] = []
  const moved: string[] = []
  let target = project
  const stockChanged = current.variant !== profile.variant || !same(current.dimensions, profile.dimensions)
  const stock = template.selectedDiscTemplate
  if (stockChanged && project.editor?.guidedLayout?.namedLayout) {
    throw new Error('Finish or remove the remaining layout guides before changing Disc stock.')
  }

  const styles = { ...owners.discTextStyles }
  const layout = { ...owners.discTextLayout }
  const rows = profile.text.filter(({ role, style, fontSizePt }) =>
    !same(styles[role], style) || layout[role].fontSizePt !== fontSizePt)
  for (const { role, style, fontSizePt } of rows) {
    styles[role] = style
    layout[role] = { ...layout[role], fontSizePt }
    changes.push(getDiscTextLabel(role) + ' style' + (owners.discTextSettings[role] ? '' : ' (hidden)'))
  }

  const { media, platforms, technical } = profile.marks
  const mediaMark = updateMediaMarkLayoutField(owners.projectMediaMark, 'enabled', media)
  if (media !== current.marks.media) {
    changes.push(media ? 'Show media mark' : 'Hide media mark')
    target = replaceCapturedDiscBrandingMark(target, { kind: 'media-mark', mark: mediaMark, completeSlot: false })
  }
  let platformMarks = owners.projectPlatformMarks
  if (platforms !== current.marks.platforms && platformMarks.values.length) {
    changes.push(platforms ? 'Show selected operating systems' : 'Hide operating system marks')
    for (const role of platformMarks.values) platformMarks = updatePlatformMarkLayoutField(platformMarks, role, 'enabled', platforms)
    target = replaceCapturedDiscBrandingMark(target, { kind: 'platform-marks', marks: platformMarks, completeSlot: false })
  }
  let technicalMarks = owners.projectTechnicalMarks
  if (technical !== current.marks.technical) {
    changes.push(technical ? 'Show technical marks' : 'Hide technical marks')
    technicalMarks = setDiscTechnicalMarkGroupEnabled(technicalMarks, technical)
    target = replaceCapturedDiscTechnicalMarks(target, technicalMarks)
  }
  const notice = platforms && !platformMarks.values.length ? ' Select operating systems in Game Info Logos to show marks.' : ''

  // The selected stock drives the same guard and multi-owner clamp as Template.
  // With unchanged stock, fit only the text rows receiving a style.
  let fitted = layout
  if (stockChanged) {
    const next = { ...createDefaultDiscTemplateState(), ...template }
    if (template.customDiscTemplate) {
      const checked = commitCustomDiscTemplateDimensions({ state: next, dimensions: template.customDiscTemplate,
        geometryGuardrailState: { ...geometry.guard, projectMediaMark: mediaMark, projectPlatformMarks: platformMarks,
          projectTechnicalMarks: technicalMarks, discTextLayout: layout } })
      if (!checked.changed) throw new Error(checked.statusMessage ?? 'Check the custom Disc dimensions.')
    }
    const plan = planDiscTemplateDocumentEdit(next, {
      titleArtwork: owners.projectTitleArtwork, logoAssets: owners.projectLogoAssets,
      additionalArtwork: owners.projectAdditionalArtwork, ratingBadge: owners.projectRatingBadge,
      mediaMark, platformMarks, technicalMarks, metadata: owners.projectMetadata, discTextLayout: layout,
    }, (items, t) => geometry.clampText(items, t, styles))
    const { discTextLayout, ...fields } = plan.fields
    const { background, ...rest } = target
    void background
    fitted = discTextLayout
    target = captureDiscRemainderWithOwnedBackground({ ...rest, ...fields,
      discText: { ...rest.discText, layout: fitted } }, target)
    changes.unshift(stock.name + ' (' + stock.outerDiameterMm + ' mm, ' + stock.innerHoleDiameterMm + ' mm inner)')
    moved.push(...plan.moved)
  } else if (rows.length) {
    fitted = geometry.clampText(layout, from, styles)
    for (const { role } of rows) {
      if (fitted[role].x !== layout[role].x || fitted[role].y !== layout[role].y) moved.push(getDiscTextLabel(role))
    }
  }
  for (const { role, style } of rows) {
    target = replaceCapturedDiscPrintedText(target, { kind: 'text-appearance', key: role, style, fittedLayout: fitted[role] })
  }
  const { placement, colors } = profile
  if (placement !== current.placement || !same(current.colors, colors)) {
    changes.push('Steam banner (' + placement + ') and colors')
    target = applyDiscPresetSettings(target, { steamBackupLogo: { placement, bannerColors: colors } })
  }
  for (const guide of Object.keys(profile.guides) as ExportGuideKey[]) {
    const checked = profile.guides[guide]
    if (checked === current.guides[guide]) continue
    const label = { centerHole: 'center hole', outerEdge: 'outer edge', printableArea: 'printable area', safeZone: 'safe zone' }[guide]
    changes.push((checked ? 'Include ' : 'Remove ') + label + ' in PNG')
    target = replaceCapturedDiscSetting(target, { kind: 'export-guide', guide, checked })
  }
  // Stock alone is already identified on selection. Keep #311 immediate
  // when nothing moves. Other visible settings and printed guides need consent.
  const needsReview = moved.length > 0 || changes.length > (stockChanged ? 1 : 0)
  const plan = Object.freeze({ basis, target, needsReview, changes: Object.freeze(changes), moved: Object.freeze(moved), notice })
  prepared.add(plan)
  return plan
}
