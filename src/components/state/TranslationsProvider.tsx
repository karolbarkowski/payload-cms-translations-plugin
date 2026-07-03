'use client'

import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { CellStatus } from '../cells/shared'

import {
  type TranslationsData,
  UPDATE_ENDPOINT_PATH,
  UPDATE_OPTIONS_ENDPOINT_PATH,
} from '../../types'
import { lexicalToPlainText } from '../../utils'
import { type FieldCellCoords, fieldCellKey, type OptionCellCoords, optionCellKey } from './keys'

/** How long the green "saved" dot stays visible. */
const SAVED_INDICATOR_MS = 2000

/** Forces the trigger cell's value into the save payload (copy / auto-translate / select). */
type FieldOverride = {
  isRich?: boolean
  plain: string
  rich?: unknown
}

export type TranslationsStore = {
  defaultLocale: string
  errors: Record<string, string | undefined>
  locales: string[]
  optionValues: Record<string, string>
  /** Bumping a cell's nonce remounts its Lexical editor after programmatic value changes. */
  richNonces: Record<string, number>
  richValues: Record<string, unknown>
  /** Persists the cell's current draft; no-op when it equals the saved value. */
  saveFieldDraft: (coords: FieldCellCoords) => void
  /** Sets a rich text value programmatically (copy / auto-translate) and persists it. */
  saveFieldRich: (coords: FieldCellCoords, rich: unknown) => void
  /** Sets a flat value and persists it immediately (selects, copy, auto-translate). */
  saveFieldValue: (coords: FieldCellCoords, value: string) => void
  /** Persists the option label's current draft; no-op when it equals the saved value. */
  saveOptionDraft: (coords: OptionCellCoords) => void
  /** Updates a field draft without saving (typing). */
  setFieldDraft: (coords: FieldCellCoords, value: string) => void
  /** Updates an option-label draft without saving (typing). */
  setOptionDraft: (coords: OptionCellCoords, value: string) => void
  /** Stages a rich text edit and schedules a debounced save. */
  stageRichFieldChange: (coords: FieldCellCoords, value: unknown, debounceMs: number) => void
  status: Record<string, CellStatus | undefined>
  values: Record<string, string>
}

const buildInitialValues = (data: TranslationsData): Record<string, string> => {
  const initial: Record<string, string> = {}
  for (const collection of data.collections) {
    for (const doc of collection.docs) {
      for (const field of doc.fields) {
        for (const locale of data.locales) {
          initial[fieldCellKey({ slug: collection.slug, docId: doc.id, locale, path: field.path })] =
            field.values[locale] ?? ''
        }
      }
    }
  }
  return initial
}

const buildInitialRichValues = (data: TranslationsData): Record<string, unknown> => {
  const initial: Record<string, unknown> = {}
  for (const collection of data.collections) {
    for (const doc of collection.docs) {
      for (const field of doc.fields) {
        if (field.type !== 'richText') {continue}
        for (const locale of data.locales) {
          initial[fieldCellKey({ slug: collection.slug, docId: doc.id, locale, path: field.path })] =
            field.richTextValues?.[locale] ?? null
        }
      }
    }
  }
  return initial
}

const buildInitialOptionValues = (data: TranslationsData): Record<string, string> => {
  const initial: Record<string, string> = {}
  for (const collection of data.collections) {
    for (const field of collection.optionFields) {
      for (const option of field.options) {
        for (const locale of data.locales) {
          initial[
            optionCellKey({
              slug: collection.slug,
              fieldPath: field.path,
              locale,
              optionValue: option.value,
            })
          ] = option.values[locale] ?? ''
        }
      }
    }
  }
  return initial
}

/** POSTs a JSON body to a plugin endpoint; throws with the server's error message on failure. */
const postJson = async (url: string, body: unknown): Promise<void> => {
  const res = await fetch(url, {
    body: JSON.stringify(body),
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  })
  if (!res.ok) {
    let message = `Save failed with status ${res.status}`
    try {
      const parsed = (await res.json()) as { error?: unknown }
      if (typeof parsed.error === 'string') {
        message = parsed.error
      }
    } catch {
      // Non-JSON error response — keep the status-based message.
    }
    throw new Error(message)
  }
}

const TranslationsContext = createContext<null | TranslationsStore>(null)

type Props = {
  apiRoute: string
  children: React.ReactNode
  data: TranslationsData
}

/**
 * Owns every cell's draft/saved state and the save transport. Cells connect
 * through `useFieldCell` / `useOptionCell` and decide *when* to save; the
 * provider decides *how*: document-field saves are batched per
 * document+locale (validation runs against the whole locale, so a document
 * with multiple required localized fields could otherwise never save its
 * first translation), while option-label saves go one value at a time into
 * the plugin's own storage collection.
 */
export const TranslationsProvider: React.FC<Props> = ({ apiRoute, children, data }) => {
  const { collections, defaultLocale, locales } = data

  const [values, setValues] = useState(() => buildInitialValues(data))
  const [savedValues, setSavedValues] = useState(() => buildInitialValues(data))
  const [optionValues, setOptionValues] = useState(() => buildInitialOptionValues(data))
  const [savedOptionValues, setSavedOptionValues] = useState(() => buildInitialOptionValues(data))
  const [richValues, setRichValues] = useState(() => buildInitialRichValues(data))
  const [savedRichValues, setSavedRichValues] = useState(() => buildInitialRichValues(data))
  const [richNonces, setRichNonces] = useState<Record<string, number>>({})
  const [status, setStatus] = useState<Record<string, CellStatus | undefined>>({})
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})

  // Saves fire between renders (blur handlers, debounce timers), so the
  // state they read lives in refs that always see the latest values.
  const valuesRef = useRef(values)
  valuesRef.current = values
  const savedValuesRef = useRef(savedValues)
  savedValuesRef.current = savedValues
  const richValuesRef = useRef(richValues)
  richValuesRef.current = richValues
  const savedRichValuesRef = useRef(savedRichValues)
  savedRichValuesRef.current = savedRichValues
  const optionValuesRef = useRef(optionValues)
  optionValuesRef.current = optionValues
  const savedOptionValuesRef = useRef(savedOptionValues)
  savedOptionValuesRef.current = savedOptionValues
  // Debounce timers live here (not in the cells) so a pending rich text save
  // survives its cell being filtered out of the table.
  const richSaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    const timers = richSaveTimersRef.current
    return () => {
      for (const timer of Object.values(timers)) {
        clearTimeout(timer)
      }
    }
  }, [])

  /** A rich text cell is dirty when its state differs beyond both being empty. */
  const isRichDirty = useCallback((key: string): boolean => {
    const current = richValuesRef.current[key] ?? null
    const saved = savedRichValuesRef.current[key] ?? null
    if (JSON.stringify(current) === JSON.stringify(saved)) {return false}
    const currentText = current ? lexicalToPlainText(current).trim() : ''
    const savedText = saved ? lexicalToPlainText(saved).trim() : ''
    // Editor initialization normalizes `null` into an empty editor state —
    // don't treat that (or other empty-to-empty changes) as an edit.
    return !(currentText === '' && savedText === '')
  }, [])

  /** Runs a save while tracking the cell's saving/saved/error status around it. */
  const runTrackedSave = useCallback(
    async (key: string, exec: () => Promise<void>, onSaved: () => void): Promise<void> => {
      setStatus((prev) => ({ ...prev, [key]: 'saving' }))
      try {
        await exec()
        onSaved()
        setStatus((prev) => ({ ...prev, [key]: 'saved' }))
        setErrors((prev) => ({ ...prev, [key]: undefined }))
        setTimeout(() => {
          setStatus((prev) =>
            prev[key] === 'saved' ? { ...prev, [key]: undefined } : prev,
          )
        }, SAVED_INDICATOR_MS)
      } catch (err) {
        setStatus((prev) => ({ ...prev, [key]: 'error' }))
        setErrors((prev) => ({
          ...prev,
          [key]: err instanceof Error ? err.message : 'Save failed',
        }))
      }
    },
    [],
  )

  /**
   * Collects the *edited* translatable field values of the trigger cell's
   * document+locale from the current UI state. Unedited fields are left out —
   * the server merges the stored values — so nothing the user didn't touch is
   * ever overwritten. Rich text fields send their raw Lexical editor state;
   * everything else sends strings. Alongside the request payload a snapshot
   * (keyed by cell) is returned so the saved-state maps can be updated on
   * success.
   */
  const buildFieldsPayload = useCallback(
    (
      coords: FieldCellCoords,
      override?: FieldOverride,
    ): {
      fields: Record<string, unknown>
      snapshot: { plain: Record<string, string>; rich: Record<string, unknown> }
    } => {
      const { slug, docId, locale } = coords
      const doc = collections
        .find((collection) => collection.slug === slug)
        ?.docs.find((candidate) => candidate.id === docId)
      const fields: Record<string, unknown> = {}
      const snapshot: { plain: Record<string, string>; rich: Record<string, unknown> } = {
        plain: {},
        rich: {},
      }
      for (const field of doc?.fields ?? []) {
        const key = fieldCellKey({ slug, docId, locale, path: field.path })
        if (field.type === 'richText') {
          if (isRichDirty(key)) {
            const current = richValuesRef.current[key] ?? null
            fields[field.path] = current
            snapshot.rich[key] = current
            snapshot.plain[key] = valuesRef.current[key] ?? ''
          }
        } else if ((valuesRef.current[key] ?? '') !== (savedValuesRef.current[key] ?? '')) {
          fields[field.path] = valuesRef.current[key] ?? ''
          snapshot.plain[key] = valuesRef.current[key] ?? ''
        }
      }
      if (override) {
        const key = fieldCellKey(coords)
        if (override.isRich) {
          fields[coords.path] = override.rich ?? null
          snapshot.rich[key] = override.rich ?? null
        } else {
          fields[coords.path] = override.plain
        }
        snapshot.plain[key] = override.plain
      }
      return { fields, snapshot }
    },
    [collections, isRichDirty],
  )

  /** Persists all dirty fields of the trigger cell's document+locale in one request. */
  const saveDocumentLocale = useCallback(
    (coords: FieldCellCoords, override?: FieldOverride) => {
      const { fields, snapshot } = buildFieldsPayload(coords, override)
      if (Object.keys(fields).length === 0) {return}
      void runTrackedSave(
        fieldCellKey(coords),
        () =>
          postJson(`${apiRoute}${UPDATE_ENDPOINT_PATH}`, {
            id: coords.docId,
            collection: coords.slug,
            fields,
            locale: coords.locale,
          }),
        () => {
          // The whole locale persisted — every sent field is now saved.
          setSavedValues((prev) => ({ ...prev, ...snapshot.plain }))
          setSavedRichValues((prev) => ({ ...prev, ...snapshot.rich }))
        },
      )
    },
    [apiRoute, buildFieldsPayload, runTrackedSave],
  )

  const setFieldDraft = useCallback((coords: FieldCellCoords, value: string) => {
    setValues((prev) => ({ ...prev, [fieldCellKey(coords)]: value }))
  }, [])

  const saveFieldDraft = useCallback(
    (coords: FieldCellCoords) => {
      const key = fieldCellKey(coords)
      if (valuesRef.current[key] === savedValuesRef.current[key]) {return}
      saveDocumentLocale(coords)
    },
    [saveDocumentLocale],
  )

  const saveFieldValue = useCallback(
    (coords: FieldCellCoords, value: string) => {
      setValues((prev) => ({ ...prev, [fieldCellKey(coords)]: value }))
      saveDocumentLocale(coords, { plain: value })
    },
    [saveDocumentLocale],
  )

  const saveFieldRich = useCallback(
    (coords: FieldCellCoords, rich: unknown) => {
      const key = fieldCellKey(coords)
      const plain = rich ? lexicalToPlainText(rich) : ''
      setRichValues((prev) => ({ ...prev, [key]: rich ?? null }))
      setValues((prev) => ({ ...prev, [key]: plain }))
      // The Lexical editor only reads its value on mount — remount it.
      setRichNonces((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }))
      saveDocumentLocale(coords, { isRich: true, plain, rich })
    },
    [saveDocumentLocale],
  )

  const stageRichFieldChange = useCallback(
    (coords: FieldCellCoords, value: unknown, debounceMs: number) => {
      const key = fieldCellKey(coords)
      const plain = value ? lexicalToPlainText(value) : ''
      setRichValues((prev) => ({ ...prev, [key]: value ?? null }))
      setValues((prev) => ({ ...prev, [key]: plain }))
      // Sync the refs immediately so the delayed save sees this change even
      // if it fires before the next render.
      richValuesRef.current = { ...richValuesRef.current, [key]: value ?? null }
      valuesRef.current = { ...valuesRef.current, [key]: plain }

      const existing = richSaveTimersRef.current[key]
      if (existing) {clearTimeout(existing)}
      richSaveTimersRef.current[key] = setTimeout(() => {
        delete richSaveTimersRef.current[key]
        if (!isRichDirty(key)) {return}
        saveDocumentLocale(coords)
      }, debounceMs)
    },
    [isRichDirty, saveDocumentLocale],
  )

  const setOptionDraft = useCallback((coords: OptionCellCoords, value: string) => {
    setOptionValues((prev) => ({ ...prev, [optionCellKey(coords)]: value }))
  }, [])

  const saveOptionDraft = useCallback(
    (coords: OptionCellCoords) => {
      const key = optionCellKey(coords)
      const label = optionValuesRef.current[key] ?? ''
      if (label === (savedOptionValuesRef.current[key] ?? '')) {return}
      void runTrackedSave(
        key,
        () =>
          postJson(`${apiRoute}${UPDATE_OPTIONS_ENDPOINT_PATH}`, {
            collection: coords.slug,
            fieldPath: coords.fieldPath,
            label,
            locale: coords.locale,
            optionValue: coords.optionValue,
          }),
        () => setSavedOptionValues((prev) => ({ ...prev, [key]: label })),
      )
    },
    [apiRoute, runTrackedSave],
  )

  const store = useMemo<TranslationsStore>(
    () => ({
      defaultLocale,
      errors,
      locales,
      optionValues,
      richNonces,
      richValues,
      saveFieldDraft,
      saveFieldRich,
      saveFieldValue,
      saveOptionDraft,
      setFieldDraft,
      setOptionDraft,
      stageRichFieldChange,
      status,
      values,
    }),
    [
      defaultLocale,
      errors,
      locales,
      optionValues,
      richNonces,
      richValues,
      saveFieldDraft,
      saveFieldRich,
      saveFieldValue,
      saveOptionDraft,
      setFieldDraft,
      setOptionDraft,
      stageRichFieldChange,
      status,
      values,
    ],
  )

  return <TranslationsContext value={store}>{children}</TranslationsContext>
}

export const useTranslationsStore = (): TranslationsStore => {
  const store = use(TranslationsContext)
  if (!store) {
    throw new Error('useTranslationsStore must be used inside <TranslationsProvider>')
  }
  return store
}
