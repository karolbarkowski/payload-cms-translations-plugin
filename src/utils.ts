import type { ClientField, Field } from 'payload'

import type { TranslatableFieldDef } from './types'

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
          field.localized
        ) {
          result.push({
            type: field.type,
            label: joinLabel(
              parentLabel,
              resolveLabel((field as { label?: unknown }).label, field.name),
            ),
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
          field.localized
        ) {
          result.push({
            type: field.type,
            label: joinLabel(
              parentLabel,
              resolveLabel((field as { label?: unknown }).label, field.name),
            ),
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
