'use client'

import React from 'react'

import { type EditorCellProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/** Editor cell for `number` fields. The value stays a string in the table; the update endpoint parses it. */
export const NumberCell: React.FC<EditorCellProps> = ({
  ariaLabel,
  isMissing,
  onBlur,
  onChange,
  value,
}) => (
  <input
    aria-label={ariaLabel}
    onBlur={onBlur}
    onChange={(e) => onChange(e.target.value)}
    placeholder={MISSING_PLACEHOLDER}
    style={inputStyle(isMissing)}
    type="number"
    value={value}
  />
)
