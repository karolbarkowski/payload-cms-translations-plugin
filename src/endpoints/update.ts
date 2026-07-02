import type { Endpoint } from 'payload'

import {
  DEFAULT_FIELD_TYPES,
  PLUGIN_CUSTOM_KEY,
  type TranslationsPluginConfig,
  UPDATE_ENDPOINT_PATH,
} from '../types'
import {
  buildNestedData,
  collectTranslatableFieldsServerSide,
  plainTextToLexical,
} from '../utils'

type UpdateBody = {
  collection?: string
  /** Map of translatable field path -> value for the given locale. */
  fields?: Record<string, unknown>
  id?: number | string
  locale?: string
}

/** Deep-merges `source` into `target` (plain nested objects only). */
const mergeNestedData = (
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): void => {
  for (const [key, value] of Object.entries(source)) {
    const existing = target[key]
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      existing &&
      typeof existing === 'object' &&
      !Array.isArray(existing)
    ) {
      mergeNestedData(existing as Record<string, unknown>, value as Record<string, unknown>)
    } else {
      target[key] = value
    }
  }
}

/**
 * POST /api/translations-plugin/update
 *
 * Body: { collection, id, locale, fields: { [path]: value } }
 *
 * Updates the localized field values of one document for a single locale in
 * one operation. Saving per document+locale (rather than per field) matters:
 * validation runs against the whole locale, so documents with multiple
 * required localized fields could otherwise never save their first
 * translation. Runs through the Local API with `overrideAccess: false`, so
 * the collection's own access control and hooks apply exactly as they would
 * in the document edit view.
 */
export const translationsUpdateEndpoint: Endpoint = {
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: UpdateBody
    try {
      body = req.json ? ((await req.json()) as UpdateBody) : {}
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const { id, collection, fields, locale } = body

    if (
      typeof collection !== 'string' ||
      typeof locale !== 'string' ||
      (typeof id !== 'string' && typeof id !== 'number') ||
      !fields ||
      typeof fields !== 'object' ||
      Array.isArray(fields) ||
      Object.keys(fields).length === 0
    ) {
      return Response.json(
        { error: 'Expected body: { collection, id, locale, fields: { [path]: value } }' },
        { status: 400 },
      )
    }

    const { payload } = req

    const localization = payload.config.localization
    if (!localization || !localization.localeCodes.includes(locale)) {
      return Response.json({ error: `Unknown locale: ${locale}` }, { status: 400 })
    }

    const collectionConfig = payload.config.collections.find((c) => c.slug === collection)
    if (!collectionConfig) {
      return Response.json({ error: `Unknown collection: ${collection}` }, { status: 400 })
    }

    const pluginConfig =
      (payload.config.custom?.[PLUGIN_CUSTOM_KEY] as TranslationsPluginConfig | undefined) ?? {}

    if (pluginConfig.collections && !pluginConfig.collections.includes(collection)) {
      return Response.json(
        { error: `Collection not managed by translations plugin: ${collection}` },
        { status: 400 },
      )
    }

    // Only allow writes to fields the plugin itself considers translatable.
    const fieldTypes = pluginConfig.fieldTypes ?? DEFAULT_FIELD_TYPES
    const translatableFields = collectTranslatableFieldsServerSide(
      collectionConfig.fields,
      fieldTypes,
    )
    const fieldDefByPath = new Map(translatableFields.map((f) => [f.path, f]))
    const unknownPaths = Object.keys(fields).filter((path) => !fieldDefByPath.has(path))
    if (unknownPaths.length > 0) {
      return Response.json(
        { error: `Not translatable fields: ${unknownPaths.join(', ')}` },
        { status: 400 },
      )
    }

    // The table sends strings for flat fields and raw Lexical editor state
    // (an object, or null to unset) for rich text — convert to what each
    // field type stores.
    const data: Record<string, unknown> = {}
    for (const [path, value] of Object.entries(fields)) {
      const def = fieldDefByPath.get(path)
      let converted: unknown

      if (def?.type === 'richText') {
        if (value === null || value === '') {
          converted = null
        } else if (typeof value === 'string') {
          converted = plainTextToLexical(value)
        } else if (typeof value === 'object' && !Array.isArray(value)) {
          converted = value
        } else {
          return Response.json({ error: `Not a valid rich text value: ${path}` }, { status: 400 })
        }
      } else if (typeof value !== 'string') {
        return Response.json({ error: `Expected a string value: ${path}` }, { status: 400 })
      } else {
        converted = value
        switch (def?.type) {
          case 'number': {
            if (value.trim() === '') {
              converted = null
            } else {
              const parsed = Number(value)
              if (Number.isNaN(parsed)) {
                return Response.json({ error: `Not a valid number: ${path}` }, { status: 400 })
              }
              converted = parsed
            }
            break
          }
          case 'radio':
          case 'select': {
            converted = value === '' ? null : value
            break
          }
        }
      }
      mergeNestedData(data, buildNestedData(path, converted))
    }

    try {
      await payload.update({
        id,
        collection,
        data,
        depth: 0,
        locale,
        overrideAccess: false,
        user: req.user,
      })
    } catch (err) {
      req.payload.logger.error({ err, msg: 'translations-plugin: update failed' })
      const message = err instanceof Error ? err.message : 'Update failed'
      // Payload errors (e.g. ValidationError) carry their own HTTP status.
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500
      return Response.json({ error: message }, { status })
    }

    return Response.json({ success: true })
  },
  method: 'post',
  path: UPDATE_ENDPOINT_PATH,
}
