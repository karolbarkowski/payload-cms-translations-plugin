'use client'

import React from 'react'

import type { CollectionTranslations, FieldTranslations } from '../../types'

import { LocaleCell } from '../cells/LocaleCell'
import { useTranslationsStore } from '../state/TranslationsProvider'
import { EditDocLink } from './EditDocLink'
import { tableStyles } from './styles'

type Props = {
  adminRoute: string
  collection: CollectionTranslations
  /** When set, the table is focused on this field: one row per document. */
  selectedField?: string
}

/**
 * The documents × locales matrix of one collection. In overview mode each
 * document renders a header row followed by one row per field; in focused
 * mode each document is a single row of the selected field.
 */
export const DocumentsTable: React.FC<Props> = ({ adminRoute, collection, selectedField }) => {
  const { locales } = useTranslationsStore()

  const localeCells = (docId: number | string, field: FieldTranslations): React.ReactNode =>
    locales.map((locale) => (
      <LocaleCell
        coords={{ slug: collection.slug, docId, locale, path: field.path }}
        field={field}
        key={locale}
      />
    ))

  return (
    <div style={tableStyles.tableWrap}>
      <table cellPadding={0} cellSpacing={0} style={tableStyles.table}>
        <thead>
          <tr>
            <th style={{ ...tableStyles.th, minWidth: 180 }}>
              {selectedField ? 'Document' : 'Field'}
            </th>
            {locales.map((locale) => (
              <th key={locale} style={{ ...tableStyles.th, minWidth: 240 }}>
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
                  <td style={tableStyles.fieldCell}>
                    {doc.title}
                    <EditDocLink adminRoute={adminRoute} docId={doc.id} slug={collection.slug} />
                  </td>
                  {localeCells(doc.id, doc.fields[0])}
                </tr>
              ))
            : // Overview mode: a document header row followed by one row per field.
              collection.docs.map((doc) => (
                <React.Fragment key={String(doc.id)}>
                  <tr style={tableStyles.docRow}>
                    <td colSpan={locales.length + 1} style={tableStyles.docTitleCell}>
                      {doc.title}
                      <EditDocLink adminRoute={adminRoute} docId={doc.id} slug={collection.slug} />
                    </td>
                  </tr>
                  {doc.fields.map((field) => (
                    <tr key={field.path}>
                      <td style={tableStyles.fieldCell}>{field.label}</td>
                      {localeCells(doc.id, field)}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
        </tbody>
      </table>
    </div>
  )
}
