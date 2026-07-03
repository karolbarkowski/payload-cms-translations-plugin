'use client'

import type { CellStatus } from '../cells/shared'

import { type OptionCellCoords, optionCellKey } from './keys'
import { useTranslationsStore } from './TranslationsProvider'

export type OptionCellApi = {
  error?: string
  /** True when this locale has no translated label yet. */
  isMissing: boolean
  /** Persists the current draft (on blur); no-op when unchanged. */
  save: () => void
  /** Updates the draft without saving (typing). */
  setDraft: (value: string) => void
  status?: CellStatus
  value: string
}

/** Connects one radio/select option-label × locale cell to the translations store. */
export const useOptionCell = (coords: OptionCellCoords): OptionCellApi => {
  const store = useTranslationsStore()
  const key = optionCellKey(coords)
  const value = store.optionValues[key] ?? ''

  return {
    error: store.errors[key],
    isMissing: !value.trim(),
    save: () => store.saveOptionDraft(coords),
    setDraft: (newValue) => store.setOptionDraft(coords, newValue),
    status: store.status[key],
    value,
  }
}
