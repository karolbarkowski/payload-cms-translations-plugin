'use client'

import React from 'react'

import { useFieldCell } from '../state/useFieldCell'
import { editorAriaLabel, type FieldEditorProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/** Editor cell for flat string field types (`text`, `email`): drafts while typing, saves on blur. */
export const TextCell: React.FC<FieldEditorProps> = ({ coords, field }) => {
  const { isMissing, saveDraft, setDraft, value } = useFieldCell(coords)

  return (
    <input
      aria-label={editorAriaLabel(field, coords.locale)}
      onBlur={saveDraft}
      onChange={(e) => setDraft(e.target.value)}
      placeholder={MISSING_PLACEHOLDER}
      style={inputStyle(isMissing)}
      type="text"
      value={value}
    />
  )
}
