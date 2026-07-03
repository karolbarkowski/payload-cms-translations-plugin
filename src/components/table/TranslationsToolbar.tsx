'use client'

import React from 'react'

import { inputStyle } from '../cells/shared'

type Props = {
  missingCount: number
  onlyMissing: boolean
  onOnlyMissingChange: (onlyMissing: boolean) => void
  onSearchChange: (search: string) => void
  search: string
  totalRows: number
}

const toolbarStyle: React.CSSProperties = {
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: 16,
  margin: '16px 0 8px',
}

/** Search box, missing-only toggle and summary counts above the tables. */
export const TranslationsToolbar: React.FC<Props> = ({
  missingCount,
  onlyMissing,
  onOnlyMissingChange,
  onSearchChange,
  search,
  totalRows,
}) => (
  <div style={toolbarStyle}>
    <input
      aria-label="Filter translations"
      onChange={(e) => onSearchChange(e.target.value)}
      placeholder="Filter by collection, document or field…"
      style={{ ...inputStyle(false), maxWidth: 320, width: 'auto' }}
      type="search"
      value={search}
    />
    <label
      style={{ alignItems: 'center', cursor: 'pointer', display: 'flex', fontSize: 13, gap: 8 }}
    >
      <input
        aria-label="Show only missing translations"
        checked={onlyMissing}
        onChange={(e) => onOnlyMissingChange(e.target.checked)}
        type="checkbox"
      />
      Show only missing translations
    </label>
    <span style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>
      {totalRows} field{totalRows === 1 ? '' : 's'} · {missingCount} with missing translations
    </span>
  </div>
)
