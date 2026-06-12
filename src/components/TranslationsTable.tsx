'use client'

import React, { useCallback, useMemo, useState } from 'react'

import { autoTranslate } from '../translate'
import { type TranslationsData, UPDATE_ENDPOINT_PATH } from '../types'

type CellStatus = 'error' | 'saved' | 'saving'

type Props = {
  adminRoute: string
  apiRoute: string
  data: TranslationsData
}

const cellKey = (slug: string, id: number | string, path: string, locale: string): string =>
  `${slug}|${id}|${path}|${locale}`

const styles: Record<string, React.CSSProperties> = {
  actionButton: {
    background: 'transparent',
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: 4,
    color: 'var(--theme-elevation-600)',
    cursor: 'pointer',
    fontSize: 11,
    lineHeight: '16px',
    padding: '1px 6px',
    whiteSpace: 'nowrap',
  },
  actionsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
  },
  cell: {
    borderBottom: '1px solid var(--theme-elevation-100)',
    minWidth: 220,
    padding: '10px 12px',
    verticalAlign: 'top',
  },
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
  input: {
    background: 'var(--theme-input-bg, var(--theme-elevation-0))',
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: 4,
    color: 'var(--theme-elevation-800)',
    font: 'inherit',
    fontSize: 13,
    padding: '6px 8px',
    width: '100%',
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
  toolbar: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 16,
    margin: '16px 0 8px',
  },
}

const statusColor: Record<CellStatus, string> = {
  error: 'var(--theme-error-500, #d9534f)',
  saved: 'var(--theme-success-500, #28a745)',
  saving: 'var(--theme-elevation-400, #9a9a9a)',
}

const statusTitle: Record<CellStatus, string> = {
  error: 'Saving failed — value not persisted',
  saved: 'Saved',
  saving: 'Saving…',
}

export const TranslationsTable: React.FC<Props> = ({ adminRoute, apiRoute, data }) => {
  const { collections, defaultLocale, locales } = data

  const buildInitialValues = (): Record<string, string> => {
    const initial: Record<string, string> = {}
    for (const collection of collections) {
      for (const doc of collection.docs) {
        for (const field of doc.fields) {
          for (const locale of locales) {
            initial[cellKey(collection.slug, doc.id, field.path, locale.code)] =
              field.values[locale.code] ?? ''
          }
        }
      }
    }
    return initial
  }

  const [values, setValues] = useState<Record<string, string>>(buildInitialValues)
  const [savedValues, setSavedValues] = useState<Record<string, string>>(buildInitialValues)
  const [status, setStatus] = useState<Record<string, CellStatus | undefined>>({})
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [search, setSearch] = useState('')

  const save = useCallback(
    async (slug: string, id: number | string, path: string, locale: string, value: string) => {
      const key = cellKey(slug, id, path, locale)
      setStatus((prev) => ({ ...prev, [key]: 'saving' }))
      try {
        const res = await fetch(`${apiRoute}${UPDATE_ENDPOINT_PATH}`, {
          body: JSON.stringify({ id, collection: slug, field: path, locale, value }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        if (!res.ok) {
          throw new Error(`Save failed with status ${res.status}`)
        }
        setSavedValues((prev) => ({ ...prev, [key]: value }))
        setStatus((prev) => ({ ...prev, [key]: 'saved' }))
        setTimeout(() => {
          setStatus((prev) => (prev[key] === 'saved' ? { ...prev, [key]: undefined } : prev))
        }, 2000)
      } catch {
        setStatus((prev) => ({ ...prev, [key]: 'error' }))
      }
    },
    [apiRoute],
  )

  /** Sets a cell value in local state and persists it immediately. */
  const applyAndSave = useCallback(
    (slug: string, id: number | string, path: string, locale: string, value: string) => {
      const key = cellKey(slug, id, path, locale)
      setValues((prev) => ({ ...prev, [key]: value }))
      void save(slug, id, path, locale, value)
    },
    [save],
  )

  const handleBlur = useCallback(
    (slug: string, id: number | string, path: string, locale: string) => {
      const key = cellKey(slug, id, path, locale)
      if (values[key] !== savedValues[key]) {
        void save(slug, id, path, locale, values[key] ?? '')
      }
    },
    [save, savedValues, values],
  )

  const handleAutoTranslate = useCallback(
    async (slug: string, id: number | string, path: string, targetLocale: string) => {
      const sourceValue = values[cellKey(slug, id, path, defaultLocale)] ?? ''
      if (!sourceValue.trim()) {return}
      const translated = await autoTranslate(sourceValue, targetLocale, defaultLocale)
      applyAndSave(slug, id, path, targetLocale, translated)
    },
    [applyAndSave, defaultLocale, values],
  )

  const isRowMissing = useCallback(
    (slug: string, id: number | string, path: string): boolean =>
      locales.some((locale) => !(values[cellKey(slug, id, path, locale.code)] ?? '').trim()),
    [locales, values],
  )

  // Apply the search + missing-only filters and compute summary counts.
  const { missingCount, totalRows, visibleCollections } = useMemo(() => {
    const query = search.trim().toLowerCase()
    let total = 0
    let missing = 0

    const visible = collections
      .map((collection) => {
        const docs = collection.docs
          .map((doc) => {
            const fields = doc.fields.filter((field) => {
              total += 1
              const rowMissing = isRowMissing(collection.slug, doc.id, field.path)
              if (rowMissing) {missing += 1}

              if (onlyMissing && !rowMissing) {return false}
              if (query) {
                const haystack =
                  `${collection.label} ${doc.title} ${field.label} ${field.path}`.toLowerCase()
                if (!haystack.includes(query)) {return false}
              }
              return true
            })
            return { ...doc, fields }
          })
          .filter((doc) => doc.fields.length > 0)
        return { ...collection, docs }
      })
      .filter((collection) => collection.docs.length > 0)

    return { missingCount: missing, totalRows: total, visibleCollections: visible }
  }, [collections, isRowMissing, onlyMissing, search])

  if (collections.length === 0) {
    return (
      <p style={{ color: 'var(--theme-elevation-600)' }}>
        No translatable fields found. Mark text fields with <code>localized: true</code> in your
        collections to manage them here.
      </p>
    )
  }

  return (
    <div>
      <div style={styles.toolbar}>
        <input
          aria-label="Filter translations"
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by collection, document or field…"
          style={{ ...styles.input, maxWidth: 320, width: 'auto' }}
          type="search"
          value={search}
        />
        <label
          style={{ alignItems: 'center', cursor: 'pointer', display: 'flex', fontSize: 13, gap: 8 }}
        >
          <input
            aria-label="Show only missing translations"
            checked={onlyMissing}
            onChange={(e) => setOnlyMissing(e.target.checked)}
            type="checkbox"
          />
          Show only missing translations
        </label>
        <span style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>
          {totalRows} field{totalRows === 1 ? '' : 's'} · {missingCount} with missing translations
        </span>
      </div>

      {visibleCollections.length === 0 && (
        <p style={{ color: 'var(--theme-elevation-600)' }}>
          Nothing matches the current filters.
        </p>
      )}

      {visibleCollections.map((collection) => (
        <section key={collection.slug}>
          <h2 style={styles.collectionHeader}>{collection.label}</h2>
          <div style={styles.tableWrap}>
            <table cellPadding={0} cellSpacing={0} style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, minWidth: 180 }}>Field</th>
                  {locales.map((locale) => (
                    <th key={locale.code} style={{ ...styles.th, minWidth: 240 }}>
                      {locale.label}
                      {locale.code !== locale.label ? ` (${locale.code})` : ''}
                      {locale.code === defaultLocale && (
                        <span
                          style={{
                            color: 'var(--theme-elevation-400)',
                            fontWeight: 400,
                            marginLeft: 6,
                            textTransform: 'none',
                          }}
                        >
                          default
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {collection.docs.map((doc) => (
                  <React.Fragment key={String(doc.id)}>
                    <tr style={styles.docRow}>
                      <td colSpan={locales.length + 1} style={styles.docTitleCell}>
                        {doc.title}{' '}
                        <a
                          href={`${adminRoute}/collections/${collection.slug}/${doc.id}`}
                          style={{
                            color: 'var(--theme-elevation-500)',
                            fontSize: 12,
                            fontWeight: 400,
                            marginLeft: 8,
                          }}
                        >
                          Edit document →
                        </a>
                      </td>
                    </tr>
                    {doc.fields.map((field) => (
                      <tr key={field.path}>
                        <td style={styles.fieldCell}>
                          <div>{field.label}</div>
                          <code
                            style={{ color: 'var(--theme-elevation-400)', fontSize: 11 }}
                          >
                            {field.path}
                          </code>
                        </td>
                        {locales.map((locale) => {
                          const key = cellKey(collection.slug, doc.id, field.path, locale.code)
                          const value = values[key] ?? ''
                          const cellStatus = status[key]
                          const isEmpty = !value.trim()
                          const inputStyle: React.CSSProperties = {
                            ...styles.input,
                            ...(isEmpty
                              ? { borderColor: 'var(--theme-warning-500, #b35900)' }
                              : {}),
                          }
                          const fieldLabel = `${field.label ?? field.path} — ${locale.label ?? locale.code}`
                          const sharedInputProps = {
                            onBlur: () =>
                              handleBlur(collection.slug, doc.id, field.path, locale.code),
                            onChange: (
                              e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                            ) => setValues((prev) => ({ ...prev, [key]: e.target.value })),
                            placeholder: 'Missing translation',
                            value,
                          }

                          return (
                            // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the cell's input/textarea carry their own aria-label; the rule can't trace it through to the cell
                            <td key={locale.code} style={styles.cell}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <div
                                  style={{ alignItems: 'center', display: 'flex', gap: 6 }}
                                >
                                  {field.type === 'textarea' ? (
                                    <textarea
                                      aria-label={fieldLabel}
                                      rows={2}
                                      style={inputStyle}
                                      {...sharedInputProps}
                                    />
                                  ) : (
                                    <input
                                      aria-label={fieldLabel}
                                      style={inputStyle}
                                      type="text"
                                      {...sharedInputProps}
                                    />
                                  )}
                                  <span
                                    aria-label={cellStatus ? statusTitle[cellStatus] : undefined}
                                    style={{
                                      color: cellStatus
                                        ? statusColor[cellStatus]
                                        : 'transparent',
                                      fontSize: 14,
                                      lineHeight: 1,
                                      width: 10,
                                    }}
                                    title={cellStatus ? statusTitle[cellStatus] : undefined}
                                  >
                                    ●
                                  </span>
                                </div>
                                <div style={styles.actionsRow}>
                                  {locale.code !== defaultLocale && (
                                    <button
                                      onClick={() =>
                                        void handleAutoTranslate(
                                          collection.slug,
                                          doc.id,
                                          field.path,
                                          locale.code,
                                        )
                                      }
                                      style={styles.actionButton}
                                      title={`Auto-translate from ${defaultLocale} (stub — ONNX model later)`}
                                      type="button"
                                    >
                                      auto
                                    </button>
                                  )}
                                  {locales
                                    .filter(
                                      (other) =>
                                        other.code !== locale.code &&
                                        (
                                          values[
                                            cellKey(
                                              collection.slug,
                                              doc.id,
                                              field.path,
                                              other.code,
                                            )
                                          ] ?? ''
                                        ).trim(),
                                    )
                                    .map((other) => (
                                      <button
                                        key={other.code}
                                        onClick={() =>
                                          applyAndSave(
                                            collection.slug,
                                            doc.id,
                                            field.path,
                                            locale.code,
                                            values[
                                              cellKey(
                                                collection.slug,
                                                doc.id,
                                                field.path,
                                                other.code,
                                              )
                                            ] ?? '',
                                          )
                                        }
                                        style={styles.actionButton}
                                        title={`Copy value from ${other.label}`}
                                        type="button"
                                      >
                                        ⧉ {other.code}
                                      </button>
                                    ))}
                                </div>
                              </div>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}
