'use client'

import React from 'react'

import type { TranslatableFieldOption } from '../../types'

import { inputStyle, MISSING_PLACEHOLDER } from './shared'

type Props = {
  ariaLabel: string
  /** Highlights the editor when the locale has no value yet. */
  isMissing: boolean
  /** Fires on selection — the new value should be persisted immediately. */
  onChange: (value: string) => void
  options: TranslatableFieldOption[]
  value: string
}

/** Editor cell for option field types (`radio`, `select`), rendered as a dropdown. */
export const OptionsCell: React.FC<Props> = ({
  ariaLabel,
  isMissing,
  onChange,
  options,
  value,
}) => (
  <select
    aria-label={ariaLabel}
    onChange={(e) => onChange(e.target.value)}
    style={inputStyle(isMissing)}
    value={value}
  >
    <option value="">{MISSING_PLACEHOLDER}</option>
    {options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
)
