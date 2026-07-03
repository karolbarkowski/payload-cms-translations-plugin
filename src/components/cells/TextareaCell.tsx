'use client'

import React from 'react'

import { useFieldCell } from '../state/useFieldCell'
import { editorAriaLabel, type FieldEditorProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/** Editor cell for `textarea` fields: drafts while typing, saves on blur. */
export const TextareaCell: React.FC<FieldEditorProps> = ({ coords, field }) => {
  const { isMissing, saveDraft, setDraft, value } = useFieldCell(coords)

  return (
    <textarea
      aria-label={editorAriaLabel(field, coords.locale)}
      onBlur={saveDraft}
      onChange={(e) => setDraft(e.target.value)}
      placeholder={MISSING_PLACEHOLDER}
      rows={2}
      style={inputStyle(isMissing)}
      value={value}
    />
  )
}
