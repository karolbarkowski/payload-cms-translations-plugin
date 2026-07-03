import type React from 'react'

/** Shared layout styles of the translations tables. */
export const tableStyles: Record<string, React.CSSProperties> = {
  collectionHeader: {
    fontSize: 18,
    fontWeight: 600,
    margin: '32px 0 8px',
  },
  docRow: {
    background: 'var(--theme-elevation-50)',
  },
  docTitleCell: {
    borderBottom: '1px solid var(--theme-elevation-100)',
    fontWeight: 600,
    padding: '8px 12px',
  },
  fieldCell: {
    borderBottom: '1px solid var(--theme-elevation-100)',
    fontSize: 13,
    padding: '10px 12px',
    verticalAlign: 'top',
    whiteSpace: 'nowrap',
  },
  optionFieldHeader: {
    fontSize: 15,
    fontWeight: 600,
    margin: '20px 0 4px',
  },
  optionValueHint: {
    color: 'var(--theme-elevation-400)',
    fontSize: 11,
  },
  table: {
    borderCollapse: 'collapse',
    minWidth: '100%',
  },
  tableWrap: {
    overflowX: 'auto',
  },
  th: {
    borderBottom: '2px solid var(--theme-elevation-150)',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.05em',
    padding: '8px 12px',
    textAlign: 'left',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  },
}
