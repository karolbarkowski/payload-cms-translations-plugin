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
   * Field types that are treated as translatable text.
   * Only fields of these types with `localized: true` show up in the table.
   * @default ['text', 'textarea']
   */
  fieldTypes?: string[]
  /**
   * Maximum number of documents fetched per collection.
   * @default 100
   */
  limit?: number
}

export type TranslatableFieldDef = {
  label: string
  path: string
  type: string
}

export type FieldTranslations = {
  label: string
  path: string
  type: string
  /** Map of locale code -> current value (missing key = no translation yet) */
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

export type LocaleInfo = {
  code: string
  label: string
}

export type TranslationsData = {
  collections: CollectionTranslations[]
  defaultLocale: string
  locales: LocaleInfo[]
}

export const PLUGIN_CUSTOM_KEY = 'translationsPlugin'
export const UPDATE_ENDPOINT_PATH = '/translations-plugin/update'
export const VIEW_PATH = '/translations'
export const DEFAULT_FIELD_TYPES = ['text', 'textarea']
export const DEFAULT_LIMIT = 100
