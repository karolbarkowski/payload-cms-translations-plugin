import type { Endpoint } from 'payload'

import {
  DEFAULT_FIELD_TYPES,
  OPTION_FIELD_TYPES,
  OPTIONS_COLLECTION_SLUG,
  PLUGIN_CUSTOM_KEY,
  type TranslationsPluginConfig,
  UPDATE_OPTIONS_ENDPOINT_PATH,
} from '../types'
import { collectTranslatableFieldsServerSide } from '../utils'

type UpdateOptionBody = {
  collection?: string
  fieldPath?: string
  label?: string
  locale?: string
  optionValue?: string
}

/**
 * POST /api/translations-plugin/update-options
 *
 * Body: { collection, fieldPath, optionValue, locale, label }
 *
 * Upserts the translated label of a single radio/select option for one
 * locale into the plugin's hidden options collection. An empty label removes
 * the translation for that locale.
 */
export const translationsUpdateOptionEndpoint: Endpoint = {
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: UpdateOptionBody
    try {
      body = req.json ? ((await req.json()) as UpdateOptionBody) : {}
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const { collection, fieldPath, label, locale, optionValue } = body

    if (
      typeof collection !== 'string' ||
      typeof fieldPath !== 'string' ||
      typeof optionValue !== 'string' ||
      typeof locale !== 'string' ||
      typeof label !== 'string'
    ) {
      return Response.json(
        { error: 'Expected body: { collection, fieldPath, optionValue, locale, label }' },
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

    // Only allow writes for options the plugin itself surfaces.
    const fieldTypes = pluginConfig.fieldTypes ?? DEFAULT_FIELD_TYPES
    const translatableFields = collectTranslatableFieldsServerSide(
      collectionConfig.fields,
      fieldTypes,
    )
    const fieldDef = translatableFields.find(
      (f) => f.path === fieldPath && OPTION_FIELD_TYPES.includes(f.type),
    )
    if (!fieldDef) {
      return Response.json({ error: `Not an option field: ${fieldPath}` }, { status: 400 })
    }
    if (!fieldDef.options?.some((option) => option.value === optionValue)) {
      return Response.json(
        { error: `Unknown option value: ${optionValue}` },
        { status: 400 },
      )
    }

    try {
      const existing = await payload.find({
        collection: OPTIONS_COLLECTION_SLUG,
        depth: 0,
        limit: 1,
        overrideAccess: false,
        user: req.user,
        where: {
          and: [
            { collection: { equals: collection } },
            { fieldPath: { equals: fieldPath } },
            { optionValue: { equals: optionValue } },
          ],
        },
      })

      const value = label.trim() === '' ? null : label

      if (existing.docs[0]) {
        await payload.update({
          id: existing.docs[0].id,
          collection: OPTIONS_COLLECTION_SLUG,
          data: { label: value },
          depth: 0,
          locale,
          overrideAccess: false,
          user: req.user,
        })
      } else {
        await payload.create({
          collection: OPTIONS_COLLECTION_SLUG,
          data: { collection, fieldPath, label: value, optionValue },
          depth: 0,
          locale,
          overrideAccess: false,
          user: req.user,
        })
      }
    } catch (err) {
      req.payload.logger.error({ err, msg: 'translations-plugin: option update failed' })
      const message = err instanceof Error ? err.message : 'Update failed'
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500
      return Response.json({ error: message }, { status })
    }

    return Response.json({ success: true })
  },
  method: 'post',
  path: UPDATE_OPTIONS_ENDPOINT_PATH,
}
