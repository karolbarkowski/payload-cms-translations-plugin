'use client'

import Link from 'next/link'
import React, { useCallback, useMemo, useState } from 'react'

import { autoTranslate } from '../translate'
import {
  type FieldTranslations,
  type TranslationsData,
  UPDATE_ENDPOINT_PATH,
  VIEW_PATH,
} from '../types'

type CellStatus = 'error' | 'saved' | 'saving'

type Props = {
  adminRoute: string
  apiRoute: string
  data: TranslationsData
  /** Slug of the collection the view is scoped to (via `?collection=`). */
  selectedCollection?: string
  /** Path of the field the view is focused on (via `?field=`). */
  selectedField?: string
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
  fieldPill: {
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
  fieldPillActive: {
    background: 'var(--theme-elevation-800)',
    borderColor: 'var(--theme-elevation-800)',
    color: 'var(--theme-elevation-0)',
  },
  fieldPillsRow: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    margin: '8px 0',
  },
  input: {
    background: 'var(--theme-input-bg, var(--theme-elevation-0))',
    borderColor: 'var(--theme-elevation-150)',
    borderRadius: 4,
    borderStyle: 'solid',
    borderWidth: 1,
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

/** The auto-translate stub only makes sense for free-text values. */
const AUTO_TRANSLATABLE_TYPES = ['text', 'textarea', 'richText']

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

export const TranslationsTable: React.FC<Props> = ({
  adminRoute,
  apiRoute,
  data,
  selectedCollection,
  selectedField,
}) => {
  const { collections, defaultLocale, locales } = data

  const viewHref = `${adminRoute}${VIEW_PATH}`

  const buildInitialValues = (): Record<string, string> => {
    const initial: Record<string, string> = {}
    for (const collection of collections) {
      for (const doc of collection.docs) {
        for (const field of doc.fields) {
          for (const locale of locales) {
            initial[cellKey(collection.slug, doc.id, field.path, locale)] =
              field.values[locale] ?? ''
          }
        }
      }
    }
    return initial
  }

  const [values, setValues] = useState<Record<string, string>>(buildInitialValues)
  const [savedValues, setSavedValues] = useState<Record<string, string>>(buildInitialValues)
  const [status, setStatus] = useState<Record<string, CellStatus | undefined>>({})
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [search, setSearch] = useState('')

  /**
   * Collects the *edited* translatable field values of a document for one
   * locale from the current UI state. Saves are sent per document+locale
   * (not per cell): validation runs against the whole locale, so a document
   * with multiple required localized fields could otherwise never save its
   * first translation. Unedited fields are left out — the server merges the
   * stored values — so lossy round-trips (e.g. rich text flattened to plain
   * text) never overwrite content the user didn't touch.
   */
  const buildFieldsPayload = useCallback(
    (
      slug: string,
      id: number | string,
      locale: string,
      override?: { path: string; value: string },
    ): Record<string, string> => {
      const doc = collections
        .find((collection) => collection.slug === slug)
        ?.docs.find((candidate) => candidate.id === id)
      const payload: Record<string, string> = {}
      for (const field of doc?.fields ?? []) {
        const key = cellKey(slug, id, field.path, locale)
        if ((values[key] ?? '') !== (savedValues[key] ?? '')) {
          payload[field.path] = values[key] ?? ''
        }
      }
      if (override) {
        payload[override.path] = override.value
      }
      return payload
    },
    [collections, savedValues, values],
  )

  const save = useCallback(
    async (
      slug: string,
      id: number | string,
      locale: string,
      fields: Record<string, string>,
      triggerPath: string,
    ) => {
      const triggerKey = cellKey(slug, id, triggerPath, locale)
      setStatus((prev) => ({ ...prev, [triggerKey]: 'saving' }))
      try {
        const res = await fetch(`${apiRoute}${UPDATE_ENDPOINT_PATH}`, {
          body: JSON.stringify({ id, collection: slug, fields, locale }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        if (!res.ok) {
          let message = `Save failed with status ${res.status}`
          try {
            const body = (await res.json()) as { error?: unknown }
            if (typeof body.error === 'string') {
              message = body.error
            }
          } catch {
            // Non-JSON error response — keep the status-based message.
          }
          throw new Error(message)
        }
        // The whole locale persisted — every sent field is now saved.
        setSavedValues((prev) => {
          const next = { ...prev }
          for (const [path, value] of Object.entries(fields)) {
            next[cellKey(slug, id, path, locale)] = value
          }
          return next
        })
        setStatus((prev) => ({ ...prev, [triggerKey]: 'saved' }))
        setErrors((prev) => ({ ...prev, [triggerKey]: undefined }))
        setTimeout(() => {
          setStatus((prev) =>
            prev[triggerKey] === 'saved' ? { ...prev, [triggerKey]: undefined } : prev,
          )
        }, 2000)
      } catch (err) {
        setStatus((prev) => ({ ...prev, [triggerKey]: 'error' }))
        setErrors((prev) => ({
          ...prev,
          [triggerKey]: err instanceof Error ? err.message : 'Save failed',
        }))
      }
    },
    [apiRoute],
  )

  /** Sets a cell value in local state and persists it immediately. */
  const applyAndSave = useCallback(
    (slug: string, id: number | string, path: string, locale: string, value: string) => {
      const key = cellKey(slug, id, path, locale)
      setValues((prev) => ({ ...prev, [key]: value }))
      void save(slug, id, locale, buildFieldsPayload(slug, id, locale, { path, value }), path)
    },
    [buildFieldsPayload, save],
  )

  const handleBlur = useCallback(
    (slug: string, id: number | string, path: string, locale: string) => {
      const key = cellKey(slug, id, path, locale)
      if (values[key] !== savedValues[key]) {
        void save(slug, id, locale, buildFieldsPayload(slug, id, locale), path)
      }
    },
    [buildFieldsPayload, save, savedValues, values],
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
      locales.some((locale) => !(values[cellKey(slug, id, path, locale)] ?? '').trim()),
    [locales, values],
  )

  // Field pills for the scoped collection: unique translatable fields across
  // its documents, used to focus the view on a single field.
  const fieldOptions = useMemo(() => {
    if (!selectedCollection) {return []}
    const collection = collections.find((c) => c.slug === selectedCollection)
    if (!collection) {return []}
    const unique = new Map<string, string>()
    for (const doc of collection.docs) {
      for (const field of doc.fields) {
        if (!unique.has(field.path)) {
          unique.set(field.path, field.label)
        }
      }
    }
    return [...unique.entries()].map(([path, label]) => ({ label, path }))
  }, [collections, selectedCollection])

  const focusedFieldLabel = fieldOptions.find((option) => option.path === selectedField)?.label

  // Apply the field-focus, search and missing-only filters and compute
  // summary counts (counts reflect the focused field when one is selected).
  const { missingCount, totalRows, visibleCollections } = useMemo(() => {
    const query = search.trim().toLowerCase()
    let total = 0
    let missing = 0

    const visible = collections
      .map((collection) => {
        const docs = collection.docs
          .map((doc) => {
            const fields = doc.fields.filter((field) => {
              if (selectedField && field.path !== selectedField) {return false}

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
  }, [collections, isRowMissing, onlyMissing, search, selectedField])

  const renderLocaleCell = (
    slug: string,
    docId: number | string,
    field: FieldTranslations,
    locale: string,
  ): React.ReactNode => {
    const key = cellKey(slug, docId, field.path, locale)
    const value = values[key] ?? ''
    const cellStatus = status[key]
    const statusText =
      cellStatus === 'error' && errors[key]
        ? `${statusTitle.error}: ${errors[key]}`
        : cellStatus
          ? statusTitle[cellStatus]
          : undefined
    const isEmpty = !value.trim()
    const inputStyle: React.CSSProperties = {
      ...styles.input,
      ...(isEmpty ? { borderColor: 'var(--theme-warning-500, #b35900)' } : {}),
    }
    const fieldLabel = `${field.label ?? field.path} — ${locale}`
    const sharedInputProps = {
      onBlur: () => handleBlur(slug, docId, field.path, locale),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setValues((prev) => ({ ...prev, [key]: e.target.value })),
      placeholder: 'Missing translation',
      value,
    }

    return (
      // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the cell's input/textarea carry their own aria-label; the rule can't trace it through to the cell
      <td key={locale} style={styles.cell}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ alignItems: 'center', display: 'flex', gap: 6 }}>
            {field.type === 'radio' || field.type === 'select' ? (
              <select
                aria-label={fieldLabel}
                onChange={(e) => applyAndSave(slug, docId, field.path, locale, e.target.value)}
                style={inputStyle}
                value={value}
              >
                <option value="">Missing translation</option>
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'richText' || field.type === 'textarea' ? (
              <textarea
                aria-label={fieldLabel}
                rows={field.type === 'richText' ? 3 : 2}
                style={inputStyle}
                {...sharedInputProps}
              />
            ) : (
              <input
                aria-label={fieldLabel}
                style={inputStyle}
                type={field.type === 'number' ? 'number' : 'text'}
                {...sharedInputProps}
              />
            )}
            <span
              aria-label={statusText}
              style={{
                color: cellStatus ? statusColor[cellStatus] : 'transparent',
                fontSize: 14,
                lineHeight: 1,
                width: 10,
              }}
              title={statusText}
            >
              ●
            </span>
          </div>
          <div style={styles.actionsRow}>
            {locale !== defaultLocale && AUTO_TRANSLATABLE_TYPES.includes(field.type) && (
              <button
                onClick={() => void handleAutoTranslate(slug, docId, field.path, locale)}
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
                  other !== locale &&
                  (values[cellKey(slug, docId, field.path, other)] ?? '').trim(),
              )
              .map((other) => (
                <button
                  key={other}
                  onClick={() =>
                    applyAndSave(
                      slug,
                      docId,
                      field.path,
                      locale,
                      values[cellKey(slug, docId, field.path, other)] ?? '',
                    )
                  }
                  style={styles.actionButton}
                  title={`Copy value from ${other}`}
                  type="button"
                >
                  ⧉ {other}
                </button>
              ))}
          </div>
        </div>
      </td>
    )
  }

  const renderEditLink = (slug: string, docId: number | string): React.ReactNode => (
    <a
      href={`${adminRoute}/collections/${slug}/${docId}`}
      style={{
        color: 'var(--theme-elevation-500)',
        fontSize: 12,
        fontWeight: 400,
        marginLeft: 8,
      }}
    >
      Edit document →
    </a>
  )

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
      {selectedCollection && fieldOptions.length > 0 && (
        <div style={styles.fieldPillsRow}>
          <span style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>Field:</span>
          <Link
            href={`${viewHref}?collection=${encodeURIComponent(selectedCollection)}`}
            prefetch={false}
            style={{ ...styles.fieldPill, ...(selectedField ? {} : styles.fieldPillActive) }}
          >
            All fields
          </Link>
          {fieldOptions.map((option) => (
            <Link
              href={`${viewHref}?collection=${encodeURIComponent(selectedCollection)}&field=${encodeURIComponent(option.path)}`}
              key={option.path}
              prefetch={false}
              style={{
                ...styles.fieldPill,
                ...(selectedField === option.path ? styles.fieldPillActive : {}),
              }}
            >
              {option.label}
            </Link>
          ))}
        </div>
      )}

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
          <h2 style={styles.collectionHeader}>
            {collection.label}
            {focusedFieldLabel ? ` — ${focusedFieldLabel}` : ''}
          </h2>
          <div style={styles.tableWrap}>
            <table cellPadding={0} cellSpacing={0} style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, minWidth: 180 }}>
                    {selectedField ? 'Document' : 'Field'}
                  </th>
                  {locales.map((locale) => (
                    <th key={locale} style={{ ...styles.th, minWidth: 240 }}>
                      {locale}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selectedField
                  ? // Focused mode: one row per document for the selected field.
                    collection.docs.map((doc) => (
                      <tr key={String(doc.id)}>
                        <td style={styles.fieldCell}>
                          {doc.title}
                          {renderEditLink(collection.slug, doc.id)}
                        </td>
                        {locales.map((locale) =>
                          renderLocaleCell(collection.slug, doc.id, doc.fields[0], locale),
                        )}
                      </tr>
                    ))
                  : // Overview mode: a document header row followed by one row per field.
                    collection.docs.map((doc) => (
                      <React.Fragment key={String(doc.id)}>
                        <tr style={styles.docRow}>
                          <td colSpan={locales.length + 1} style={styles.docTitleCell}>
                            {doc.title}
                            {renderEditLink(collection.slug, doc.id)}
                          </td>
                        </tr>
                        {doc.fields.map((field) => (
                          <tr key={field.path}>
                            <td style={styles.fieldCell}>{field.label}</td>
                            {locales.map((locale) =>
                              renderLocaleCell(collection.slug, doc.id, field, locale),
                            )}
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
