import type { CollectionConfig } from 'payload'

import { OPTIONS_COLLECTION_SLUG } from '../types'

/**
 * Hidden storage for translated radio/select option labels.
 *
 * Option labels are defined in the collection config (code) and cannot be
 * written back at runtime, so the plugin persists their translations here:
 * one document per (collection, field path, option value) with a localized
 * `label`. Frontends can query this collection to resolve translated labels.
 */
export const translationsOptionsCollection: CollectionConfig = {
  slug: OPTIONS_COLLECTION_SLUG,
  admin: {
    hidden: true,
  },
  fields: [
    {
      name: 'collection',
      type: 'text',
      index: true,
      required: true,
    },
    {
      name: 'fieldPath',
      type: 'text',
      required: true,
    },
    {
      name: 'optionValue',
      type: 'text',
      required: true,
    },
    {
      name: 'label',
      type: 'text',
      localized: true,
    },
  ],
}
