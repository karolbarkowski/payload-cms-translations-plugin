'use client'

import React from 'react'

import { useFieldCell } from '../state/useFieldCell'
import { editorAriaLabel, type FieldEditorProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/**
 * Editor cell for the per-document *value* of option field types
 * (`radio`, `select`), rendered as a dropdown. Selecting a value persists it
 * immediately — there is no draft to blur out of. The option *labels* are
 * translated separately in the per-collection options tables.
 */
export const OptionsCell: React.FC<FieldEditorProps> = ({ coords, field }) => {
  const { isMissing, saveValue, value } = useFieldCell(coords)

  return (
    <select
      aria-label={editorAriaLabel(field, coords.locale)}
      onChange={(e) => saveValue(e.target.value)}
      style={inputStyle(isMissing)}
      value={value}
    >
      <option value="">{MISSING_PLACEHOLDER}</option>
      {(field.options ?? []).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}
