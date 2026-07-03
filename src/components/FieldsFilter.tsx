'use client'

import Link from 'next/link'
import React from 'react'

export type FieldFilterOption = {
  label: string
  path: string
}

type Props = {
  /** The translatable fields of the scoped collection. */
  options: FieldFilterOption[]
  selectedCollection: string
  /** Path of the currently focused field, if any. */
  selectedField?: string
  /** Base href of the Translations view. */
  viewHref: string
}

const styles: Record<string, React.CSSProperties> = {
  label: {
    color: 'var(--theme-elevation-500)',
    fontSize: 13,
  },
  pill: {
    borderColor: 'var(--theme-elevation-150)',
    borderRadius: 12,
    borderStyle: 'solid',
    borderWidth: 1,
    color: 'var(--theme-elevation-600)',
    fontSize: 12,
    lineHeight: '18px',
    padding: '2px 10px',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
  pillActive: {
    background: 'var(--theme-elevation-800)',
    borderColor: 'var(--theme-elevation-800)',
    color: 'var(--theme-elevation-0)',
  },
  row: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    margin: '8px 0',
  },
}

/**
 * Pill links that focus the Translations view on a single field of the
 * scoped collection (via the `field` query param), or back to all fields.
 */
export const FieldsFilter: React.FC<Props> = ({
  options,
  selectedCollection,
  selectedField,
  viewHref,
}) => {
  if (options.length === 0) {
    return null
  }

  const collectionHref = `${viewHref}?collection=${encodeURIComponent(selectedCollection)}`

  return (
    <div style={styles.row}>
      <span style={styles.label}>Field:</span>
      <Link
        href={collectionHref}
        prefetch={false}
        style={{ ...styles.pill, ...(selectedField ? {} : styles.pillActive) }}
      >
        All fields
      </Link>
      {options.map((option) => (
        <Link
          href={`${collectionHref}&field=${encodeURIComponent(option.path)}`}
          key={option.path}
          prefetch={false}
          style={{
            ...styles.pill,
            ...(selectedField === option.path ? styles.pillActive : {}),
          }}
        >
          {option.label}
        </Link>
      ))}
    </div>
  )
}
