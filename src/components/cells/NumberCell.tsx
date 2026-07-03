'use client'

import React from 'react'

import { useFieldCell } from '../state/useFieldCell'
import { editorAriaLabel, type FieldEditorProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/**
 * Editor cell for `number` fields: drafts while typing, saves on blur. The
 * value stays a string in the table; the update endpoint parses it.
 */
export const NumberCell: React.FC<FieldEditorProps> = ({ coords, field }) => {
  const { isMissing, saveDraft, setDraft, value } = useFieldCell(coords)

  return (
    <input
      aria-label={editorAriaLabel(field, coords.locale)}
      onBlur={saveDraft}
      onChange={(e) => setDraft(e.target.value)}
      placeholder={MISSING_PLACEHOLDER}
      style={inputStyle(isMissing)}
      type="number"
      value={value}
    />
  )
}
