/** Coordinates of one document-field × locale cell. */
export type FieldCellCoords = {
  docId: number | string
  locale: string
  /** Dot-notation path of the field within the document. */
  path: string
  /** Collection slug. */
  slug: string
}

/** Coordinates of one radio/select option-label × locale cell. */
export type OptionCellCoords = {
  fieldPath: string
  locale: string
  optionValue: string
  /** Collection slug. */
  slug: string
}

export const fieldCellKey = ({ slug, docId, locale, path }: FieldCellCoords): string =>
  `${slug}|${docId}|${path}|${locale}`

export const optionCellKey = ({ slug, fieldPath, locale, optionValue }: OptionCellCoords): string =>
  `options|${slug}|${fieldPath}|${optionValue}|${locale}`
