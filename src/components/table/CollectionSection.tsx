'use client'

import React from 'react'

import type { CollectionTranslations } from '../../types'

import { DocumentsTable } from './DocumentsTable'
import { OptionLabelsTable } from './OptionLabelsTable'
import { tableStyles } from './styles'

type Props = {
  adminRoute: string
  collection: CollectionTranslations
  /** Label of the focused field, appended to the section heading. */
  focusedFieldLabel?: string
  selectedField?: string
}

/** One collection: heading, its documents matrix and its option-label tables. */
export const CollectionSection: React.FC<Props> = ({
  adminRoute,
  collection,
  focusedFieldLabel,
  selectedField,
}) => (
  <section>
    <h2 style={tableStyles.collectionHeader}>
      {collection.label}
      {focusedFieldLabel ? ` — ${focusedFieldLabel}` : ''}
    </h2>
    {collection.docs.length > 0 && (
      <DocumentsTable
        adminRoute={adminRoute}
        collection={collection}
        selectedField={selectedField}
      />
    )}
    {collection.optionFields.map((field) => (
      <OptionLabelsTable field={field} key={field.path} slug={collection.slug} />
    ))}
  </section>
)
