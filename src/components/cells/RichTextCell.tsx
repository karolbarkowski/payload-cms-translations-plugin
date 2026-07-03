'use client'

import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'

import { RenderLexical } from '@payloadcms/richtext-lexical/client'
import React from 'react'

import type { FieldEditorProps } from './shared'

import { fieldCellKey } from '../state/keys'
import { useFieldCell } from '../state/useFieldCell'

/**
 * Rich text saves on a debounce instead of blur: Lexical toolbars, link
 * drawers and slash menus steal focus, which makes blur-based saving misfire.
 */
const SAVE_DEBOUNCE_MS = 1200

/**
 * Editor cell for `richText` fields. Renders the actual Lexical editor
 * configured for the field in the Payload config: `RenderLexical` resolves
 * the field (and its editor features) server-side from `schemaPath` and runs
 * here as a controlled component. Edits stage a debounced save through the
 * store; programmatic changes (copy / auto-translate) bump the cell nonce to
 * remount the editor, because Lexical only reads its value on mount.
 */
export const RichTextCell: React.FC<FieldEditorProps> = ({ coords }) => {
  const { richNonce, richValue, stageRichChange } = useFieldCell(coords)
  const cellId = fieldCellKey(coords)

  return (
    <div style={{ minWidth: 340, width: '100%' }}>
      <RenderLexical
        // Hide the field's own label — the row label + locale column already
        // identify the cell (the field label would show the admin UI locale,
        // not this column's locale).
        field={{ label: false }}
        initialValue={(richValue ?? undefined) as DefaultTypedEditorState | undefined}
        key={`${cellId}#${richNonce}`}
        path={`rt_${cellId.replace(/[^a-z0-9]/gi, '_')}`}
        schemaPath={`collection.${coords.slug}.${coords.path}`}
        setValue={(newValue) => stageRichChange(newValue, SAVE_DEBOUNCE_MS)}
        value={(richValue ?? undefined) as DefaultTypedEditorState | undefined}
      />
    </div>
  )
}
