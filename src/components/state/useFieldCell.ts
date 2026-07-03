'use client'

import type { CellStatus } from '../cells/shared'

import { type FieldCellCoords, fieldCellKey } from './keys'
import { useTranslationsStore } from './TranslationsProvider'

export type FieldCellApi = {
  error?: string
  /** True when this locale has no value yet. */
  isMissing: boolean
  richNonce: number
  richValue: unknown
  /** Reads the sibling cell's raw Lexical value in another locale (copy-between-locales). */
  richValueIn: (locale: string) => unknown
  /** Persists the current draft (typically on blur); no-op when unchanged. */
  saveDraft: () => void
  /** Sets a rich text value programmatically and persists it (remounts the editor). */
  saveRich: (rich: unknown) => void
  /** Sets a flat value and persists it immediately. */
  saveValue: (value: string) => void
  /** Updates the draft without saving (typing). */
  setDraft: (value: string) => void
  /** Stages a rich text edit and schedules a debounced save. */
  stageRichChange: (value: unknown, debounceMs: number) => void
  status?: CellStatus
  value: string
  /** Reads the sibling cell's plain value in another locale. */
  valueIn: (locale: string) => string
}

/**
 * Connects one document-field × locale cell to the translations store. The
 * cell decides *when* to read and save; the store handles state, batching
 * and transport.
 */
export const useFieldCell = (coords: FieldCellCoords): FieldCellApi => {
  const store = useTranslationsStore()
  const key = fieldCellKey(coords)
  const value = store.values[key] ?? ''

  return {
    error: store.errors[key],
    isMissing: !value.trim(),
    richNonce: store.richNonces[key] ?? 0,
    richValue: store.richValues[key] ?? null,
    richValueIn: (locale) => store.richValues[fieldCellKey({ ...coords, locale })] ?? null,
    saveDraft: () => store.saveFieldDraft(coords),
    saveRich: (rich) => store.saveFieldRich(coords, rich),
    saveValue: (newValue) => store.saveFieldValue(coords, newValue),
    setDraft: (newValue) => store.setFieldDraft(coords, newValue),
    stageRichChange: (newValue, debounceMs) =>
      store.stageRichFieldChange(coords, newValue, debounceMs),
    status: store.status[key],
    value,
    valueIn: (locale) => store.values[fieldCellKey({ ...coords, locale })] ?? '',
  }
}
