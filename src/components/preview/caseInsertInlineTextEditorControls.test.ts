import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDefaultCaseInsertTextStyle,
} from '../../caseInsert/textStyles.ts'
import {
  getCaseInsertTextBlockLayoutPresets,
} from '../../caseInsert/textLayout.ts'
import type {
  CaseInsertPreviewTextTarget,
} from '../../caseInsert/previewTextSelection.ts'
import type {
  ProjectCaseInsertLayout,
} from '../../project/projectTypes.ts'
import {
  createCaseInsertInlineTextEditorControls,
  createCaseInsertInlineTextMetadataSourceControl,
  type CaseInsertPreviewTextControlHandlers,
} from './caseInsertInlineTextEditorControls.ts'
import { createDefaultProjectMetadata } from '../../project/projectMetadata.ts'

test('case insert contextual controls expose migrated text block properties', () => {
  const calls: string[] = []
  const target: CaseInsertPreviewTextTarget = {
    scope: 'templateTextBlock',
    paneId: 'cover',
    textBlockId: 'cover-title-text',
  }
  const layout: ProjectCaseInsertLayout = {
    scale: 1.12,
    fontSizePt: 28,
    width: 72,
    x: 35,
    y: 42,
    rotation: 0,
  }
  const style = {
    ...createDefaultCaseInsertTextStyle('title'),
    bold: true,
    backgroundEnabled: true,
    backgroundColor: '#111111',
    backgroundOpacity: 0.5,
    backgroundPadding: 1.2,
    borderEnabled: true,
    borderColor: '#eeeeee',
    borderRadius: 0.75,
  }
  const handlers: CaseInsertPreviewTextControlHandlers = {
    onEnabledChange: (_target, enabled) => {
      calls.push(`enabled:${enabled}`)
    },
    onStyleChange: (_target, field, value) => {
      calls.push(`style:${field}:${String(value)}`)
    },
    onApplyStylePreset: (_target, presetId) => {
      calls.push(`style-preset:${presetId}`)
    },
    onApplyLayoutPreset: (_target, presetId) => {
      calls.push(`layout-preset:${presetId}`)
    },
    onResetStyle: () => {
      calls.push('reset-style')
    },
    onResetLayout: () => {
      calls.push('reset-layout')
    },
    onLayoutChange: (_target, field, value) => {
      calls.push(`layout:${field}:${value}`)
    },
    onAlignChange: (_target, align) => {
      calls.push(`align:${align}`)
    },
    onAvoidVisualElementsChange: (_target, avoidVisualElements) => {
      calls.push(`avoid:${avoidVisualElements}`)
    },
    onContentModeChange: (_target, contentMode) => {
      calls.push(`content-mode:${contentMode}`)
    },
  }

  const controls = createCaseInsertInlineTextEditorControls({
    align: 'center',
    avoidVisualElements: true,
    handlers,
    label: 'Title',
    layout,
    layoutPresets: getCaseInsertTextBlockLayoutPresets('cover', {
      id: target.textBlockId,
      label: 'Title',
      enabled: true,
      value: 'Title',
      source: 'manual',
      align: 'center',
      avoidVisualElements: true,
      layout,
      style,
    }),
    style,
    target,
    onDeleteComplete: () => calls.push('delete-complete'),
    onResetLayout: () => handlers.onResetLayout(target),
  })

  assert.equal(controls.presets?.style?.label, 'Style preset')
  assert.equal(controls.presets?.layout?.label, 'Layout preset')
  assert.equal(controls.presets?.style?.value, 'custom')
  assert.equal(controls.presets?.layout?.value, 'custom')
  assert.ok(
    controls.presets?.style?.options.some((option) => option.value === 'metallic'),
  )
  assert.ok(
    controls.presets?.layout?.options.some(
      (option) => option.value === 'cover-top-center',
    ),
  )
  assert.equal(
    controls.presets?.layout?.options.some(
      (option) => option.value === 'spine-centered',
    ),
    false,
  )
  controls.presets?.onReset?.()
  controls.presets?.style?.onChange('metallic')
  controls.presets?.layout?.onChange('cover-top-center')
  assert.equal(controls.text?.fontFamily?.value, style.fontFamily)
  assert.equal(controls.text?.size?.label, 'Font size (pt)')
  assert.equal(controls.text?.size?.value, layout.fontSizePt)
  assert.ok(controls.text?.size?.options.includes(24))
  assert.equal(controls.text?.alignment?.value, 'center')
  assert.equal(controls.text?.bold?.pressed, true)
  assert.equal(controls.text?.italic?.pressed, false)
  assert.equal(controls.text?.underline?.pressed, false)
  assert.equal(controls.text?.bulletedList?.label, 'Bulleted List')
  assert.equal(controls.text?.unsupported, undefined)
  assert.equal(controls.art?.color?.value, style.color)
  assert.equal(controls.art?.contrast?.value, style.contrast)
  assert.equal(controls.art?.backgroundEnabled?.checked, true)
  assert.equal(controls.art?.backgroundColor?.value, '#111111')
  assert.equal(controls.art?.backgroundOpacity?.value, 0.5)
  assert.equal(controls.art?.backgroundPadding?.value, 1.2)
  assert.equal(controls.art?.borderEnabled?.checked, true)
  assert.equal(controls.art?.borderColor?.value, '#eeeeee')
  assert.equal(controls.art?.borderRadius?.value, 0.75)
  assert.equal(controls.utilities?.respectVisualElements?.checked, true)
  assert.equal(controls.utilities?.width?.value, layout.width)
  assert.equal(controls.utilities?.x?.value, layout.x)
  assert.equal(controls.utilities?.y?.value, layout.y)
  assert.equal(typeof controls.utilities?.resetLayout, 'function')
  assert.equal(controls.html?.source?.label, 'HTML source')
  assert.equal(controls.html?.source?.checked, false)
  assert.equal(Object.hasOwn(controls.utilities ?? {}, 'htmlSource'), false)
  assert.equal(Object.hasOwn(controls.utilities ?? {}, 'markdown'), false)
  assert.equal(controls.deleteAction?.label, 'Delete')
  assert.equal(controls.deleteAction?.ariaLabel, 'Delete Title')

  assert.equal(controls.text?.paragraphSpacing?.value, '0')
  controls.text?.paragraphSpacing?.onChange('6')
  controls.text?.alignment?.onChange('right')
  controls.text?.bold?.onChange(false)
  controls.text?.italic?.onChange(true)
  controls.text?.underline?.onChange(true)
  controls.text?.size?.onChange(24)
  controls.art?.backgroundPadding?.onChange(1.8)
  controls.utilities?.width?.onChange(64)
  controls.html?.source?.onChange(true)
  controls.utilities?.resetLayout?.()
  controls.deleteAction?.onDelete()

  assert.deepEqual(calls, [
    'reset-style',
    'style-preset:metallic',
    'layout-preset:cover-top-center',
    'style:paragraphSpacingPt:6',
    'align:right',
    'style:bold:false',
    'style:italic:true',
    'style:underline:true',
    'layout:fontSizePt:24',
    'style:backgroundPadding:1.8',
    'layout:width:64',
    'content-mode:html',
    'reset-layout',
    'enabled:false',
    'delete-complete',
  ])
})

const artisticTargets: CaseInsertPreviewTextTarget[] = [
  { scope: 'templateTextBlock', paneId: 'cover', textBlockId: 'cover-title-text' },
  { scope: 'templateTextBlock', paneId: 'tray', textBlockId: 'tray-description' },
  { scope: 'templateTextList', paneId: 'tray', textListId: 'tray-feature-bullets' },
  { scope: 'spineTitle', side: 'left' },
  { scope: 'spineTitle', side: 'right' },
  { scope: 'spineTextBlock', side: 'left', textBlockId: 'left-spine-custom-note' },
  { scope: 'spineTextBlock', side: 'right', textBlockId: 'right-spine-custom-note' },
]

for (const target of artisticTargets) {
  test(`case insert border can be enabled without background for ${JSON.stringify(target)}`, () => {
    const changes: Array<[CaseInsertPreviewTextTarget, string, unknown]> = []
    const layout: ProjectCaseInsertLayout = {
      scale: 1,
      fontSizePt: 18,
      width: 70,
      x: 50,
      y: 50,
      rotation: 0,
    }
    const style = {
      ...createDefaultCaseInsertTextStyle('title'),
      backgroundEnabled: false,
      borderEnabled: false,
    }
    const noop = () => undefined
    const controls = createCaseInsertInlineTextEditorControls({
      align: 'center',
      avoidVisualElements: true,
      handlers: {
        onAlignChange: noop,
        onApplyLayoutPreset: noop,
        onApplyStylePreset: noop,
        onAvoidVisualElementsChange: noop,
        onContentModeChange: noop,
        onEnabledChange: noop,
        onLayoutChange: noop,
        onResetLayout: noop,
        onResetStyle: noop,
        onStyleChange: (target, field, value) => changes.push([target, field, value]),
      },
      label: 'Title',
      layout,
      layoutPresets: [],
      onDeleteComplete: noop,
      onResetLayout: noop,
      style,
      target,
    })

    assert.equal(controls.art?.backgroundEnabled?.checked, false)
    assert.equal(controls.art?.borderEnabled?.label, 'Border')
    assert.equal(controls.art?.borderEnabled?.checked, false)
    assert.equal(controls.art?.borderEnabled?.disabled, undefined)
    controls.art?.borderEnabled?.onChange(true)
    assert.equal(controls.art?.borderThickness?.value, 0)
    controls.art?.borderThickness?.onChange(100)
    controls.art?.backgroundEnabled?.onChange(true)
    controls.art?.backgroundEnabled?.onChange(false)
    assert.deepEqual(changes, [
      [target, 'borderEnabled', true],
      [target, 'borderThicknessPercent', 25],
      [target, 'backgroundEnabled', true],
      [target, 'backgroundEnabled', false],
    ])
    assert.equal(controls.art?.backgroundColor?.value, style.backgroundColor)
    assert.equal(controls.art?.backgroundOpacity?.value, style.backgroundOpacity)
    assert.equal(controls.art?.backgroundPadding?.value, style.backgroundPadding)
    assert.equal(controls.art?.borderColor?.value, style.borderColor)
    assert.equal(controls.art?.borderRadius?.value, style.borderRadius)
  })
}

test('case insert metadata source control reflects manual, metadata, and unavailable states', () => {
  const projectMetadata = {
    ...createDefaultProjectMetadata(),
    title: 'Portal 2',
  }
  const textBlock = {
    id: 'cover-title-text',
    label: 'Title',
    enabled: true,
    value: 'Manual title',
    source: 'manual' as const,
    align: 'center' as const,
    avoidVisualElements: false,
    layout: {
      scale: 1,
      fontSizePt: 24,
      width: 80,
      x: 50,
      y: 30,
      rotation: 0,
    },
    style: createDefaultCaseInsertTextStyle('title'),
  }
  let restored = false

  const manual = createCaseInsertInlineTextMetadataSourceControl({
    textBlock,
    projectMetadata,
    onUseMetadataValue: () => {
      restored = true
    },
  })

  assert.equal(manual?.label, 'Game metadata')
  assert.equal(manual?.status, 'manual')
  assert.equal(manual?.statusLabel, 'Manual override')
  assert.equal(manual?.actionLabel, 'Use Game metadata value')
  manual?.onAction?.()
  assert.equal(restored, true)

  const metadata = createCaseInsertInlineTextMetadataSourceControl({
    textBlock: { ...textBlock, source: 'metadata', value: '' },
    projectMetadata,
  })
  assert.equal(metadata?.status, 'metadata')
  assert.equal(metadata?.statusLabel, 'Using Game metadata/default')
  assert.equal(metadata?.onAction, undefined)

  const unavailable = createCaseInsertInlineTextMetadataSourceControl({
    textBlock: { ...textBlock, source: 'metadata', value: '' },
    projectMetadata: { ...projectMetadata, title: '' },
  })
  assert.equal(unavailable?.status, 'unavailable')
  assert.equal(unavailable?.statusLabel, 'Metadata unavailable')
})
