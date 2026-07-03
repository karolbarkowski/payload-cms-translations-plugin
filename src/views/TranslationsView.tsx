import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import React from 'react'

import { TranslationsTable } from '../components/TranslationsTable'
import {
  type CollectionTranslations,
  DEFAULT_FIELD_TYPES,
  DEFAULT_LIMIT,
  type DocTranslations,
  type FieldOptionsTranslations,
  OPTION_FIELD_TYPES,
  OPTIONS_COLLECTION_SLUG,
  PLUGIN_CUSTOM_KEY,
  type TranslationsData,
  type TranslationsPluginConfig,
  VIEW_PATH,
} from '../types'
import {
  collectTranslatableFieldsServerSide,
  getNestedValue,
  lexicalToPlainText,
  resolveLabel,
} from '../utils'

/**
 * Extracts the per-locale string values of a localized leaf field from a
 * document fetched with `locale: 'all'` (where localized fields come back as
 * objects keyed by locale code). Rich text values are flattened to plain
 * text for the table.
 */
const extractLocalizedValues = (
  doc: Record<string, unknown>,
  path: string,
  fieldType: string,
  localeCodes: string[],
): Record<string, string> => {
  const raw = getNestedValue(doc, path)
  const values: Record<string, string> = {}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const code of localeCodes) {
      const localized = (raw as Record<string, unknown>)[code]
      if (typeof localized === 'string') {
        values[code] = localized
      } else if (typeof localized === 'number') {
        values[code] = String(localized)
      } else if (fieldType === 'richText' && localized && typeof localized === 'object') {
        const text = lexicalToPlainText(localized)
        if (text) {
          values[code] = text
        }
      }
    }
  }
  return values
}

/** Next.js may hand back repeated query params as arrays — take the first. */
const firstParam = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value

/** Extracts the raw per-locale values (objects) of a localized rich text field. */
const extractLocalizedRawValues = (
  doc: Record<string, unknown>,
  path: string,
  localeCodes: string[],
): Record<string, unknown> => {
  const raw = getNestedValue(doc, path)
  const values: Record<string, unknown> = {}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const code of localeCodes) {
      const localized = (raw as Record<string, unknown>)[code]
      if (localized && typeof localized === 'object') {
        values[code] = localized
      }
    }
  }
  return values
}

const resolveDocTitle = (
  doc: Record<string, unknown>,
  useAsTitle: string,
  defaultLocale: string,
): string => {
  const raw = useAsTitle ? doc[useAsTitle] : undefined
  if (typeof raw === 'string' || typeof raw === 'number') {return String(raw)}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const localized = (raw as Record<string, unknown>)[defaultLocale]
    if (typeof localized === 'string') {return localized}
    const first = Object.values(raw as Record<string, unknown>).find(
      (v) => typeof v === 'string',
    )
    if (typeof first === 'string') {return first}
  }
  return `ID: ${String(doc.id)}`
}

/**
 * The Translations admin view (React Server Component).
 *
 * Builds the translation matrix on the server using the Local API
 * (respecting the current user's read access) and hands the serialized
 * result to the client-side table.
 */
export const TranslationsView: React.FC<AdminViewServerProps> = async ({
  initPageResult,
  params,
  searchParams,
}) => {
  const { permissions, req, visibleEntities } = initPageResult
  const { i18n, payload, user } = req
  const config = payload.config

  // Custom views are public by default — require a logged-in admin user.
  if (!user) {
    redirect(
      `${config.routes.admin}/login?redirect=${encodeURIComponent(`${config.routes.admin}${VIEW_PATH}`)}`,
    )
  }

  const pluginConfig =
    (config.custom?.[PLUGIN_CUSTOM_KEY] as TranslationsPluginConfig | undefined) ?? {}
  const fieldTypes = pluginConfig.fieldTypes ?? DEFAULT_FIELD_TYPES
  const limit = pluginConfig.limit ?? DEFAULT_LIMIT

  const localization = config.localization

  // The view has two modes, both driven by query params:
  // - `?collection=<slug>` scopes the matrix to a single collection
  // - `?collection=<slug>&field=<path>` additionally focuses a single field
  const selectedCollection = firstParam(searchParams?.collection)
  const requestedField = firstParam(searchParams?.field)

  let data: null | TranslationsData = null
  let selectedField: string | undefined

  if (localization) {
    const localeCodes = localization.localeCodes
    const locales = localization.locales.map((locale) => locale.code)

    const collections: CollectionTranslations[] = []

    for (const collection of config.collections) {
      // Never surface the plugin's own storage collection.
      if (collection.slug === OPTIONS_COLLECTION_SLUG) {
        continue
      }

      if (pluginConfig.collections && !pluginConfig.collections.includes(collection.slug)) {
        continue
      }

      if (selectedCollection && collection.slug !== selectedCollection) {
        continue
      }

      const translatableFields = collectTranslatableFieldsServerSide(collection.fields, fieldTypes)
      if (translatableFields.length === 0) {continue}

      // Every translatable field appears per document; radio/select fields
      // ADDITIONALLY translate their *option labels* (one set per field).
      const docFields = translatableFields
      const optionFieldDefs = translatableFields.filter(
        (field) => OPTION_FIELD_TYPES.includes(field.type) && (field.options?.length ?? 0) > 0,
      )

      // Only honor the field param when it names a real translatable field
      // of the selected collection — anything else falls back to all fields.
      if (
        collection.slug === selectedCollection &&
        requestedField &&
        translatableFields.some((field) => field.path === requestedField)
      ) {
        selectedField = requestedField
      }

      let docs: DocTranslations[] = []
      if (docFields.length > 0) {
        try {
          const docsResult = await payload.find({
            collection: collection.slug,
            depth: 0,
            limit,
            locale: 'all',
            overrideAccess: false,
            sort: '-updatedAt',
            user,
          })

          const useAsTitle = collection.admin?.useAsTitle ?? 'id'

          docs = docsResult.docs.map((rawDoc) => {
            const doc = rawDoc as unknown as Record<string, unknown>
            return {
              id: doc.id as number | string,
              fields: docFields.map((field) => ({
                type: field.type,
                label: field.label,
                options: field.options,
                path: field.path,
                richTextValues:
                  field.type === 'richText'
                    ? extractLocalizedRawValues(doc, field.path, localeCodes)
                    : undefined,
                values: extractLocalizedValues(doc, field.path, field.type, localeCodes),
              })),
              title: resolveDocTitle(doc, useAsTitle, localization.defaultLocale),
            }
          })
        } catch {
          // No read access (or other failure) — leave the documents out.
        }
      }

      // Merge the stored option-label translations into the config-defined
      // option sets of this collection's radio/select fields.
      let optionFields: FieldOptionsTranslations[] = []
      if (optionFieldDefs.length > 0) {
        const storedByKey = new Map<string, Record<string, string>>()
        try {
          const stored = await payload.find({
            collection: OPTIONS_COLLECTION_SLUG,
            depth: 0,
            limit: 1000,
            locale: 'all',
            overrideAccess: false,
            user,
            where: { collection: { equals: collection.slug } },
          })
          for (const rawDoc of stored.docs) {
            const doc = rawDoc as unknown as Record<string, unknown>
            storedByKey.set(
              `${String(doc.fieldPath)}|${String(doc.optionValue)}`,
              extractLocalizedValues(doc, 'label', 'text', localeCodes),
            )
          }
        } catch {
          // No read access to the options collection — show empty translations.
        }

        optionFields = optionFieldDefs.map((def) => ({
          label: def.label,
          options: (def.options ?? []).map((option) => {
            const values = { ...(storedByKey.get(`${def.path}|${option.value}`) ?? {}) }
            // The config-defined label doubles as the default-locale value.
            if (!values[localization.defaultLocale]) {
              values[localization.defaultLocale] = option.label
            }
            return { configLabel: option.label, value: option.value, values }
          }),
          path: def.path,
        }))
      }

      // Keep an explicitly selected collection even when empty so the view
      // can render a meaningful empty state instead of falling back.
      if (
        docs.length === 0 &&
        optionFields.length === 0 &&
        collection.slug !== selectedCollection
      ) {
        continue
      }

      collections.push({
        slug: collection.slug,
        docs,
        label: resolveLabel(collection.labels?.plural, collection.slug),
        optionFields,
      })
    }

    data = {
      collections,
      defaultLocale: localization.defaultLocale,
      locales,
    }
  }

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={initPageResult.locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <h1 style={{ marginBottom: 8 }}>Translations</h1>
        {!data ? (
          <p>
            Localization is not enabled in this Payload project. Add a <code>localization</code>{' '}
            block to your Payload config to use this view.
          </p>
        ) : (
          <TranslationsTable
            adminRoute={config.routes.admin}
            apiRoute={config.routes.api}
            data={data}
            selectedCollection={
              data.collections.some((c) => c.slug === selectedCollection)
                ? selectedCollection
                : undefined
            }
            selectedField={selectedField}
          />
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
