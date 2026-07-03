'use client'

import { useCallback, useMemo } from 'react'

import type { CollectionTranslations } from '../../types'

import { fieldCellKey, optionCellKey } from './keys'
import { useTranslationsStore } from './TranslationsProvider'

type Args = {
  collections: CollectionTranslations[]
  onlyMissing: boolean
  search: string
  /** Path of the field the view is focused on, if any. */
  selectedField?: string
}

type Result = {
  missingCount: number
  totalRows: number
  visibleCollections: CollectionTranslations[]
}

/**
 * Applies the field-focus, search and missing-only filters against the live
 * cell values and computes summary counts (counts reflect the focused field
 * when one is selected).
 */
export const useVisibleCollections = ({
  collections,
  onlyMissing,
  search,
  selectedField,
}: Args): Result => {
  const { locales, optionValues, values } = useTranslationsStore()

  const isRowMissing = useCallback(
    (slug: string, docId: number | string, path: string): boolean =>
      locales.some(
        (locale) => !(values[fieldCellKey({ slug, docId, locale, path })] ?? '').trim(),
      ),
    [locales, values],
  )

  return useMemo(() => {
    const query = search.trim().toLowerCase()
    let total = 0
    let missing = 0

    const visible = collections
      .map((collection) => {
        // Focusing on a radio/select field shows only its option labels —
        // per-document values are irrelevant there.
        const focusedOnOptionField =
          !!selectedField &&
          collection.optionFields.some((field) => field.path === selectedField)

        const docs = (focusedOnOptionField ? [] : collection.docs)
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

        const optionFields = collection.optionFields
          .map((field) => {
            if (selectedField && field.path !== selectedField) {
              return { ...field, options: [] }
            }
            const options = field.options.filter((option) => {
              total += 1
              const rowMissing = locales.some(
                (locale) =>
                  !(
                    optionValues[
                      optionCellKey({
                        slug: collection.slug,
                        fieldPath: field.path,
                        locale,
                        optionValue: option.value,
                      })
                    ] ?? ''
                  ).trim(),
              )
              if (rowMissing) {missing += 1}

              if (onlyMissing && !rowMissing) {return false}
              if (query) {
                const haystack =
                  `${collection.label} ${field.label} ${option.configLabel} ${option.value}`.toLowerCase()
                if (!haystack.includes(query)) {return false}
              }
              return true
            })
            return { ...field, options }
          })
          .filter((field) => field.options.length > 0)

        return { ...collection, docs, optionFields }
      })
      .filter((collection) => collection.docs.length > 0 || collection.optionFields.length > 0)

    return { missingCount: missing, totalRows: total, visibleCollections: visible }
  }, [collections, isRowMissing, locales, onlyMissing, optionValues, search, selectedField])
}
