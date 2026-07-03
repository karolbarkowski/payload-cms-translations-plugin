import type React from 'react'

import type { FieldTranslations } from '../../types'
import type { FieldCellCoords } from '../state/keys'

export type CellStatus = 'error' | 'saved' | 'saving'

/**
 * Props every field-type editor cell receives from the locale cell. Editors
 * read and save their value themselves via `useFieldCell(coords)`.
 */
export type FieldEditorProps = {
  coords: FieldCellCoords
  field: FieldTranslations
}

/** Accessible name of an editor: "<field label> — <locale>". */
export const editorAriaLabel = (field: FieldTranslations, locale: string): string =>
  `${field.label ?? field.path} — ${locale}`

export const MISSING_PLACEHOLDER = 'Missing translation'

/** Style of the `<td>` hosting an editor cell. */
export const cellTdStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--theme-elevation-100)',
  minWidth: 220,
  padding: '10px 12px',
  verticalAlign: 'top',
}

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

/** Style of the small per-cell action buttons (auto-translate, copy from locale). */
export const actionButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  color: 'var(--theme-elevation-600)',
  cursor: 'pointer',
  fontSize: 11,
  lineHeight: '16px',
  padding: '1px 6px',
  whiteSpace: 'nowrap',
}
