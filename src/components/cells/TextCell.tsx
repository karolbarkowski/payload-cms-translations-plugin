'use client'

import React from 'react'

import { type EditorCellProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/** Editor cell for flat string field types (`text`, `email`). */
export const TextCell: React.FC<EditorCellProps> = ({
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
    type="text"
    value={value}
  />
)
