'use client'

import React from 'react'

import { type EditorCellProps, inputStyle, MISSING_PLACEHOLDER } from './shared'

/** Editor cell for `textarea` fields. */
export const TextareaCell: React.FC<EditorCellProps> = ({
  ariaLabel,
  isMissing,
  onBlur,
  onChange,
  value,
}) => (
  <textarea
    aria-label={ariaLabel}
    onBlur={onBlur}
    onChange={(e) => onChange(e.target.value)}
    placeholder={MISSING_PLACEHOLDER}
    rows={2}
    style={inputStyle(isMissing)}
    value={value}
  />
)
