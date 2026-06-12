import type { Endpoint } from 'payload'

import {
  DEFAULT_FIELD_TYPES,
  PLUGIN_CUSTOM_KEY,
  type TranslationsPluginConfig,
  UPDATE_ENDPOINT_PATH,
} from '../types'
import { buildNestedData, collectTranslatableFields } from '../utils'

type UpdateBody = {
  collection?: string
  field?: string
  id?: number | string
  locale?: string
  value?: string
}

/**
 * POST /api/translations-plugin/update
 *
 * Body: { collection, id, field, locale, value }
 *
 * Updates a single localized field value for a single locale. Runs through
 * the Local API with `overrideAccess: false`, so the collection's own access
 * control and hooks apply exactly as they would in the document edit view.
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

    const { id, collection, field, locale, value } = body

    if (
      typeof collection !== 'string' ||
      typeof field !== 'string' ||
      typeof locale !== 'string' ||
      (typeof id !== 'string' && typeof id !== 'number') ||
      typeof value !== 'string'
    ) {
      return Response.json(
        { error: 'Expected body: { collection, id, field, locale, value }' },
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
    const translatableFields = collectTranslatableFields(collectionConfig.fields, fieldTypes)
    if (!translatableFields.some((f) => f.path === field)) {
      return Response.json(
        { error: `Field is not a translatable field: ${field}` },
        { status: 400 },
      )
    }

    try {
      await payload.update({
        id,
        collection,
        data: buildNestedData(field, value),
        depth: 0,
        locale,
        overrideAccess: false,
        user: req.user,
      })
    } catch (err) {
      req.payload.logger.error({ err, msg: 'translations-plugin: update failed' })
      const message = err instanceof Error ? err.message : 'Update failed'
      return Response.json({ error: message }, { status: 500 })
    }

    return Response.json({ success: true })
  },
  method: 'post',
  path: UPDATE_ENDPOINT_PATH,
}
