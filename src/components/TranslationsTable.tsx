'use client'

import React, { useMemo, useState } from 'react'

import { type CollectionTranslations, type TranslationsData, VIEW_PATH } from '../types'
import { FieldsFilter } from './FieldsFilter'
import { TranslationsProvider } from './state/TranslationsProvider'
import { useVisibleCollections } from './state/useVisibleCollections'
import { CollectionSection } from './table/CollectionSection'
import { TranslationsToolbar } from './table/TranslationsToolbar'

type Props = {
  adminRoute: string
  apiRoute: string
  data: TranslationsData
  /** Slug of the collection the view is scoped to (via `?collection=`). */
  selectedCollection?: string
  /** Path of the field the view is focused on (via `?field=`). */
  selectedField?: string
}

/**
 * The Translations matrix. This component only wires things together:
 * `TranslationsProvider` owns all cell state and persistence (the cells
 * connect to it themselves via hooks), the toolbar and field filter are
 * view-local state, and each collection renders as an independent section.
 */
export const TranslationsTable: React.FC<Props> = ({
  adminRoute,
  apiRoute,
  data,
  selectedCollection,
  selectedField,
}) => {
  if (data.collections.length === 0) {
    return (
      <p style={{ color: 'var(--theme-elevation-600)' }}>
        No translatable fields found. Mark text fields with <code>localized: true</code> in your
        collections to manage them here.
      </p>
    )
  }

  return (
    <TranslationsProvider apiRoute={apiRoute} data={data}>
      <TableLayout
        adminRoute={adminRoute}
        collections={data.collections}
        selectedCollection={selectedCollection}
        selectedField={selectedField}
      />
    </TranslationsProvider>
  )
}

type LayoutProps = {
  adminRoute: string
  collections: CollectionTranslations[]
  selectedCollection?: string
  selectedField?: string
}

const TableLayout: React.FC<LayoutProps> = ({
  adminRoute,
  collections,
  selectedCollection,
  selectedField,
}) => {
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [search, setSearch] = useState('')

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
    for (const field of collection.optionFields) {
      if (!unique.has(field.path)) {
        unique.set(field.path, field.label)
      }
    }
    return [...unique.entries()].map(([path, label]) => ({ label, path }))
  }, [collections, selectedCollection])

  const focusedFieldLabel = fieldOptions.find((option) => option.path === selectedField)?.label

  const { missingCount, totalRows, visibleCollections } = useVisibleCollections({
    collections,
    onlyMissing,
    search,
    selectedField,
  })

  return (
    <div>
      {selectedCollection && (
        <FieldsFilter
          options={fieldOptions}
          selectedCollection={selectedCollection}
          selectedField={selectedField}
          viewHref={`${adminRoute}${VIEW_PATH}`}
        />
      )}

      <TranslationsToolbar
        missingCount={missingCount}
        onlyMissing={onlyMissing}
        onOnlyMissingChange={setOnlyMissing}
        onSearchChange={setSearch}
        search={search}
        totalRows={totalRows}
      />

      {visibleCollections.length === 0 && (
        <p style={{ color: 'var(--theme-elevation-600)' }}>
          Nothing matches the current filters.
        </p>
      )}

      {visibleCollections.map((collection) => (
        <CollectionSection
          adminRoute={adminRoute}
          collection={collection}
          focusedFieldLabel={focusedFieldLabel}
          key={collection.slug}
          selectedField={selectedField}
        />
      ))}
    </div>
  )
}
