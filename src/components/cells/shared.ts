import type React from 'react'

/** Props shared by the flat (string-valued) editor cells. */
export type EditorCellProps = {
  ariaLabel: string
  /** Highlights the editor when the locale has no value yet. */
  isMissing: boolean
  onBlur: () => void
  onChange: (value: string) => void
  value: string
}

export const MISSING_PLACEHOLDER = 'Missing translation'

/** Payload-themed style for the table's editor inputs. */
export const inputStyle = (isMissing: boolean): React.CSSProperties => ({
  background: 'var(--theme-input-bg, var(--theme-elevation-0))',
  borderColor: isMissing ? 'var(--theme-warning-500, #b35900)' : 'var(--theme-elevation-150)',
  borderRadius: 4,
  borderStyle: 'solid',
  borderWidth: 1,
  color: 'var(--theme-elevation-800)',
  font: 'inherit',
  fontSize: 13,
  padding: '6px 8px',
  width: '100%',
})
