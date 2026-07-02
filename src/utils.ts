import type { ClientField, Field } from 'payload'

import type { TranslatableFieldDef, TranslatableFieldOption } from './types'

/**
 * Resolves a Payload label (string | record of i18n strings | function | false)
 * to a plain string for display purposes.
 */
export const resolveLabel = (label: unknown, fallback: string): string => {
  if (typeof label === 'string') {return label}
  if (label && typeof label === 'object') {
    const record = label as Record<string, unknown>
    if (typeof record.en === 'string') {return record.en}
    const first = Object.values(record).find((v) => typeof v === 'string')
    if (typeof first === 'string') {return first}
  }
  return fallback
}

/** Normalizes the `options` of a radio/select field to label/value pairs. */
const extractOptions = (field: unknown): TranslatableFieldOption[] | undefined => {
  if (!field || typeof field !== 'object' || !('options' in field)) {return undefined}
  const options = (field as { options?: unknown }).options
  if (!Array.isArray(options)) {return undefined}
  return options.map((option) => {
    if (typeof option === 'string') {return { label: option, value: option }}
    const record = option as { label?: unknown; value?: unknown }
    const value =
      typeof record.value === 'string' || typeof record.value === 'number'
        ? String(record.value)
        : ''
    return { label: resolveLabel(record.label, value), value }
  })
}

/**
 * A field is a flat per-locale value the table can edit unless it is a
 * multi-value field (`hasMany` selects/numbers store arrays per locale).
 */
const isFlatLocalizedLeaf = (field: unknown): boolean =>
  !(
    field &&
    typeof field === 'object' &&
    'hasMany' in field &&
    (field as { hasMany?: unknown }).hasMany === true
  )

const joinPath = (parent: string, child: string): string =>
  parent ? `${parent}.${child}` : child

const joinLabel = (parent: string, child: string): string =>
  parent ? `${parent} › ${child}` : child

/**
 * Recursively collects every localized field of the given types from a
 * collection's field tree. Presentational layout fields (rows, collapsibles,
 * unnamed tabs/groups) are flattened; named groups and named tabs contribute
 * to the dot-notation path.
 *
 * Known limitations (v1): fields inside arrays / blocks, localized
 * groups/tabs and rich text fields are intentionally skipped — their values
 * are not a single flat string per locale, so they don't fit a simple
 * text-input matrix yet.
 */
export const collectTranslatableFields = (
  fields: ClientField[],
  fieldTypes: string[],
  parentPath = '',
  parentLabel = '',
): TranslatableFieldDef[] => {
  const result: TranslatableFieldDef[] = []

  for (const field of fields) {
    switch (field.type) {
      case 'collapsible':
      case 'row': {
        result.push(
          ...collectTranslatableFields(field.fields, fieldTypes, parentPath, parentLabel),
        )
        break
      }

      case 'group': {
        const named = 'name' in field && typeof field.name === 'string' && field.name.length > 0
        if (named) {
          // Skip groups that are localized as a whole (value shape differs).
          if ('localized' in field && field.localized) {break}
          const name = (field as { name: string }).name
          result.push(
            ...collectTranslatableFields(
              field.fields,
              fieldTypes,
              joinPath(parentPath, name),
              joinLabel(parentLabel, resolveLabel((field as { label?: unknown }).label, name)),
            ),
          )
        } else if ('fields' in field && Array.isArray(field.fields)) {
          // Unnamed (presentational) group — flatten.
          result.push(
            ...collectTranslatableFields(field.fields, fieldTypes, parentPath, parentLabel),
          )
        }
        break
      }

      case 'tabs': {
        for (const tab of field.tabs) {
          const named = 'name' in tab && typeof tab.name === 'string' && tab.name.length > 0
          if (named) {
            if ('localized' in tab && tab.localized) {continue}
            const name = (tab as { name: string }).name
            result.push(
              ...collectTranslatableFields(
                tab.fields,
                fieldTypes,
                joinPath(parentPath, name),
                joinLabel(parentLabel, resolveLabel(tab.label, name)),
              ),
            )
          } else {
            result.push(
              ...collectTranslatableFields(tab.fields, fieldTypes, parentPath, parentLabel),
            )
          }
        }
        break
      }

      default: {
        if (
          fieldTypes.includes(field.type) &&
          'name' in field &&
          typeof field.name === 'string' &&
          'localized' in field &&
          field.localized &&
          isFlatLocalizedLeaf(field)
        ) {
          result.push({
            type: field.type,
            label: joinLabel(
              parentLabel,
              resolveLabel((field as { label?: unknown }).label, field.name),
            ),
            options: extractOptions(field),
            path: joinPath(parentPath, field.name),
          })
        }
      }
    }
  }

  return result
}

export const collectTranslatableFieldsServerSide = (
  fields: Field[],
  fieldTypes: string[],
  parentPath = '',
  parentLabel = '',
): TranslatableFieldDef[] => {
  const result: TranslatableFieldDef[] = []

  for (const field of fields) {
    switch (field.type) {
      case 'collapsible':
      case 'row': {
        result.push(
          ...collectTranslatableFieldsServerSide(field.fields, fieldTypes, parentPath, parentLabel),
        )
        break
      }

      case 'group': {
        const named = 'name' in field && typeof field.name === 'string' && field.name.length > 0
        if (named) {
          // Skip groups that are localized as a whole (value shape differs).
          if ('localized' in field && field.localized) {break}
          const name = (field as { name: string }).name
          result.push(
            ...collectTranslatableFieldsServerSide(
              field.fields,
              fieldTypes,
              joinPath(parentPath, name),
              joinLabel(parentLabel, resolveLabel((field as { label?: unknown }).label, name)),
            ),
          )
        } else if ('fields' in field && Array.isArray(field.fields)) {
          // Unnamed (presentational) group — flatten.
          result.push(
            ...collectTranslatableFieldsServerSide(field.fields, fieldTypes, parentPath, parentLabel),
          )
        }
        break
      }

      case 'tabs': {
        for (const tab of field.tabs) {
          const named = 'name' in tab && typeof tab.name === 'string' && tab.name.length > 0
          if (named) {
            if ('localized' in tab && tab.localized) {continue}
            const name = (tab as { name: string }).name
            result.push(
              ...collectTranslatableFieldsServerSide(
                tab.fields,
                fieldTypes,
                joinPath(parentPath, name),
                joinLabel(parentLabel, resolveLabel(tab.label, name)),
              ),
            )
          } else {
            result.push(
              ...collectTranslatableFieldsServerSide(tab.fields, fieldTypes, parentPath, parentLabel),
            )
          }
        }
        break
      }

      default: {
        if (
          fieldTypes.includes(field.type) &&
          'name' in field &&
          typeof field.name === 'string' &&
          'localized' in field &&
          field.localized &&
          isFlatLocalizedLeaf(field)
        ) {
          result.push({
            type: field.type,
            label: joinLabel(
              parentLabel,
              resolveLabel((field as { label?: unknown }).label, field.name),
            ),
            options: extractOptions(field),
            path: joinPath(parentPath, field.name),
          })
        }
      }
    }
  }

  return result
}

/** Reads a nested value from an object using a dot-notation path. */
export const getNestedValue = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined || typeof acc !== 'object') {return undefined}
    return (acc as Record<string, unknown>)[key]
  }, obj)

/**
 * Extracts the plain text of a Lexical rich text value (one line per
 * top-level block). Used to present rich text as an editable string in the
 * translations table.
 */
export const lexicalToPlainText = (value: unknown): string => {
  const root = (value as { root?: { children?: unknown } } | null | undefined)?.root
  if (!root || !Array.isArray(root.children)) {return ''}
  const nodeText = (node: unknown): string => {
    if (!node || typeof node !== 'object') {return ''}
    const record = node as { children?: unknown; text?: unknown }
    if (typeof record.text === 'string') {return record.text}
    if (Array.isArray(record.children)) {return record.children.map(nodeText).join('')}
    return ''
  }
  return root.children.map(nodeText).join('\n')
}

/**
 * Builds a minimal Lexical editor state (one paragraph per line) from plain
 * text. Formatting of the previous value is not preserved — the table only
 * sends rich text fields the user actually edited.
 */
export const plainTextToLexical = (text: string): Record<string, unknown> => ({
  root: {
    type: 'root',
    children: text.split(/\r?\n/).map((line) => ({
      type: 'paragraph',
      children: line
        ? [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text: line,
              version: 1,
            },
          ]
        : [],
      direction: null,
      format: '',
      indent: 0,
      textFormat: 0,
      version: 1,
    })),
    direction: null,
    format: '',
    indent: 0,
    version: 1,
  },
})

/** Builds a nested partial-update object from a dot-notation path. */
export const buildNestedData = (path: string, value: unknown): Record<string, unknown> => {
  const keys = path.split('.')
  const root: Record<string, unknown> = {}
  let current = root
  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      current[key] = value
    } else {
      const next: Record<string, unknown> = {}
      current[key] = next
      current = next
    }
  })
  return root
}
