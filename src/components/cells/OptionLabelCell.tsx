'use client'

import React from 'react'

import type { OptionCellCoords } from '../state/keys'

import { useOptionCell } from '../state/useOptionCell'
import { cellTdStyle, inputStyle, MISSING_PLACEHOLDER } from './shared'
import { StatusDot } from './StatusDot'

type Props = {
  /** Accessible name: "<field label> — <option label> — <locale>". */
  ariaLabel: string
  coords: OptionCellCoords
}

/**
 * One radio/select option × locale cell: a plain text input for the
 * translated option label plus the save-state dot. Drafts while typing and
 * persists on blur through the store.
 */
export const OptionLabelCell: React.FC<Props> = ({ ariaLabel, coords }) => {
  const cell = useOptionCell(coords)

  return (
    <td style={cellTdStyle}>
      <div style={{ alignItems: 'center', display: 'flex', gap: 6 }}>
        <input
          aria-label={ariaLabel}
          onBlur={cell.save}
          onChange={(e) => cell.setDraft(e.target.value)}
          placeholder={MISSING_PLACEHOLDER}
          style={inputStyle(cell.isMissing)}
          type="text"
          value={cell.value}
        />
        <StatusDot errorMessage={cell.error} status={cell.status} />
      </div>
    </td>
  )
}
