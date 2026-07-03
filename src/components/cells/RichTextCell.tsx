'use client'

import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'

import { RenderLexical } from '@payloadcms/richtext-lexical/client'
import React from 'react'

type Props = {
  /** Unique cell id — keys the editor instance and derives its field path. */
  cellId: string
  /**
   * Remount counter. The Lexical editor only reads `value` on mount, so
   * programmatic value changes (copy / auto-translate) must bump this.
   */
  nonce: number
  /** Fires on every editor change with the raw Lexical editor state. */
  onChange: (value: unknown) => void
  /** Dot schema path of the rich text field: `collection.<slug>.<fieldPath>`. */
  schemaPath: string
  /** Raw Lexical editor state, or `null` when the locale has no value yet. */
  value: unknown
}

/**
 * Editor cell for `richText` fields. Renders the actual Lexical editor
 * configured for the field in the Payload config: `RenderLexical` resolves
 * the field (and its editor features) server-side from `schemaPath` and runs
 * here as a controlled component.
 */
export const RichTextCell: React.FC<Props> = ({ cellId, nonce, onChange, schemaPath, value }) => (
  <div style={{ minWidth: 340, width: '100%' }}>
    <RenderLexical
      // Hide the field's own label — the row label + locale column already
      // identify the cell (the field label would show the admin UI locale,
      // not this column's locale).
      field={{ label: false }}
      initialValue={(value ?? undefined) as DefaultTypedEditorState | undefined}
      key={`${cellId}#${nonce}`}
      path={`rt_${cellId.replace(/[^a-z0-9]/gi, '_')}`}
      schemaPath={schemaPath}
      setValue={onChange}
      value={(value ?? undefined) as DefaultTypedEditorState | undefined}
    />
  </div>
)
