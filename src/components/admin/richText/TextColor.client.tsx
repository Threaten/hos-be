'use client'

import type { ToolbarGroup } from '@payloadcms/richtext-lexical'
import { createClientFeature } from '@payloadcms/richtext-lexical/client'
import {
  $getSelection,
  $isRangeSelection,
  $setSelection,
  type BaseSelection,
  type LexicalEditor,
} from '@payloadcms/richtext-lexical/lexical'
import { $getSelectionStyleValueForProperty, $patchStyleText } from '@payloadcms/richtext-lexical/lexical/selection'
import { useEffect, useRef, useState } from 'react'

export type TextColorPreset = { label: string; value: string }
export type TextColorProps = { presets?: TextColorPreset[] }

const HEX = /^#[0-9a-f]{6}$/i
/** The colour picker can only show a plain hex: "var(--x, #abcdef)" shows its fallback */
const toHex = (value: string) => value.match(/#[0-9a-f]{6}/i)?.[0] ?? '#000000'

function ColorPanel({ editor, presets }: { editor: LexicalEditor; presets: TextColorPreset[] }) {
  // The last text selection in the editor: clicking into the panel takes focus from the text,
  // and the dropdown keeps the panel mounted between openings, so follow every change
  const saved = useRef<BaseSelection | null>(null)
  const [hex, setHex] = useState('#000000')
  useEffect(() => {
    const remember = () => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      saved.current = selection.clone()
      const current = $getSelectionStyleValueForProperty(selection, 'color', '')
      setHex(current ? toHex(current) : '#000000')
    }
    editor.getEditorState().read(remember)
    return editor.registerUpdateListener(({ editorState }) => editorState.read(remember))
  }, [editor])

  const apply = (color: string | null) =>
    editor.update(() => {
      if (saved.current) $setSelection(saved.current.clone())
      const selection = $getSelection()
      if ($isRangeSelection(selection)) $patchStyleText(selection, { color })
    })

  const swatch = (color: string, label: string) => (
    <button
      aria-label={label}
      key={label}
      onClick={() => apply(color)}
      onMouseDown={(e) => e.preventDefault()}
      style={{
        background: color,
        border: '1px solid var(--theme-elevation-250)',
        borderRadius: 4,
        cursor: 'pointer',
        height: 24,
        padding: 0,
        width: 24,
      }}
      title={label}
      type="button"
    />
  )

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{ display: 'grid', gap: 8, minWidth: 220, padding: '8px 10px' }}
    >
      <div style={{ fontSize: 12, fontWeight: 600 }}>Text colour</div>
      {presets.length > 0 && (
        <div style={{ display: 'grid', gap: 6, gridTemplateColumns: 'repeat(8, 24px)' }}>{presets.map((p) => swatch(p.value, p.label))}</div>
      )}
      <div style={{ alignItems: 'center', display: 'flex', gap: 6 }}>
        <input
          aria-label="Pick any colour"
          onChange={(e) => setHex(e.target.value)}
          style={{ border: 0, cursor: 'pointer', height: 28, padding: 0, width: 36 }}
          type="color"
          value={HEX.test(hex) ? hex : '#000000'}
        />
        <input
          aria-label="Colour code"
          onChange={(e) => setHex(e.target.value.trim())}
          placeholder="#661410"
          style={{
            border: '1px solid var(--theme-elevation-250)',
            borderRadius: 4,
            fontFamily: 'monospace',
            padding: '4px 6px',
            width: 90,
          }}
          value={hex}
        />
        <button
          disabled={!HEX.test(hex)}
          onClick={() => apply(hex.toLowerCase())}
          style={{ cursor: 'pointer', padding: '4px 10px' }}
          type="button"
        >
          Apply
        </button>
      </div>
      <button
        onClick={() => apply(null)}
        style={{ cursor: 'pointer', justifySelf: 'start', padding: '4px 10px' }}
        type="button"
      >
        Default colour
      </button>
    </div>
  )
}

/** A letter A on a coloured bar: shows the colour of the selected text */
const ToolbarLabel = () => (
  <span
    style={{
      borderBottom: '3px solid currentColor',
      fontFamily: 'serif',
      fontSize: 15,
      fontWeight: 700,
      lineHeight: 1,
      padding: '0 2px',
    }}
  >
    A
  </span>
)

const groups = (presets: TextColorPreset[]): ToolbarGroup[] => [
  {
    ChildComponent: ToolbarLabel,
    items: [
      {
        Component: ({ editor }) => <ColorPanel editor={editor} presets={presets} />,
        key: 'textColorPanel',
      },
    ],
    key: 'textColor',
    order: 30,
    type: 'dropdown',
  },
]

/** Text colour: a few house colours, or any colour from the picker or a code (stored as the text's style) */
export const TextColorFeatureClient = createClientFeature<TextColorProps>(({ props }) => ({
  toolbarFixed: { groups: groups(props?.presets ?? []) },
  toolbarInline: { groups: groups(props?.presets ?? []) },
}))
