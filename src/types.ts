export type TranslationsPluginConfig = {
  /**
   * Restrict the Translations view to specific collection slugs.
   * By default every collection that contains at least one matching
   * localized field is included.
   */
  collections?: string[]
  /**
   * Disable the plugin without removing it from the config
   * (keeps the database schema consistent across environments).
   * @default true
   */
  enabled?: boolean
  /**
   * Field types that are treated as translatable.
   * Only fields of these types with `localized: true` show up in the table.
   * @default ['text', 'textarea', 'email', 'number', 'radio', 'select', 'richText']
   */
  fieldTypes?: string[]
  /**
   * Maximum number of documents fetched per collection.
   * @default 100
   */
  limit?: number
}

export type TranslatableFieldOption = {
  label: string
  value: string
}

export type TranslatableFieldDef = {
  label: string
  /** Choices for `radio` / `select` fields. */
  options?: TranslatableFieldOption[]
  path: string
  type: string
}

export type FieldTranslations = {
  label: string
  /** Choices for `radio` / `select` fields. */
  options?: TranslatableFieldOption[]
  path: string
  /** For `richText` fields: map of locale code -> raw Lexical editor state. */
  richTextValues?: Record<string, unknown>
  type: string
  /**
   * Map of locale code -> current value (missing key = no translation yet).
   * For `richText` fields this holds the plain-text projection used for
   * search and missing-translation detection.
   */
  values: Record<string, string>
}

export type DocTranslations = {
  fields: FieldTranslations[]
  id: number | string
  title: string
}

export type CollectionTranslations = {
  docs: DocTranslations[]
  label: string
  slug: string
}



export type TranslationsData = {
  collections: CollectionTranslations[]
  defaultLocale: string
  locales: string[]
}

export const PLUGIN_CUSTOM_KEY = 'translationsPlugin'
export const UPDATE_ENDPOINT_PATH = '/translations-plugin/update'
export const VIEW_PATH = '/translations'
export const DEFAULT_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'number',
  'radio',
  'select',
  'richText',
]
export const DEFAULT_LIMIT = 100
