'use client'

import React from 'react'

import type { FieldTranslations } from '../../types'
import type { FieldCellCoords } from '../state/keys'

import { plainTextToLexical } from '../../utils'
import { AutoTranslateButton } from '../AutoTranslateButton'
import { useTranslationsStore } from '../state/TranslationsProvider'
import { useFieldCell } from '../state/useFieldCell'
import { editorForFieldType } from './editors'
import { actionButtonStyle, cellTdStyle } from './shared'
import { StatusDot } from './StatusDot'

/** The auto-translate stub only makes sense for free-text values. */
const AUTO_TRANSLATABLE_TYPES = ['text', 'textarea', 'richText']

type Props = {
  coords: FieldCellCoords
  field: FieldTranslations
}

/**
 * One document-field × locale cell: dispatches to the editor registered for
 * the field type and wraps it with the save-state dot and the
 * auto-translate / copy action buttons. Each editor owns the read/save
 * behavior of its field type; this component only adds the type-independent
 * chrome.
 */
export const LocaleCell: React.FC<Props> = ({ coords, field }) => {
  const { defaultLocale, locales } = useTranslationsStore()
  const cell = useFieldCell(coords)
  const Editor = editorForFieldType(field.type)

  const isRich = field.type === 'richText'
  const copyableLocales = locales.filter(
    (other) => other !== coords.locale && cell.valueIn(other).trim(),
  )

  const copyFrom = (sourceLocale: string): void => {
    if (isRich) {
      cell.saveRich(cell.richValueIn(sourceLocale))
    } else {
      cell.saveValue(cell.valueIn(sourceLocale))
    }
  }

  const applyTranslation = (translated: string): void => {
    if (isRich) {
      cell.saveRich(plainTextToLexical(translated))
    } else {
      cell.saveValue(translated)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the cell's editor carries its own aria-label; the rule can't trace it through to the cell
    <td style={cellTdStyle}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ alignItems: 'center', display: 'flex', gap: 6 }}>
          <Editor coords={coords} field={field} />
          <StatusDot errorMessage={cell.error} status={cell.status} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {coords.locale !== defaultLocale && AUTO_TRANSLATABLE_TYPES.includes(field.type) && (
            <AutoTranslateButton
              onTranslated={applyTranslation}
              sourceLocale={defaultLocale}
              sourceValue={cell.valueIn(defaultLocale)}
              targetLocale={coords.locale}
            />
          )}
          {copyableLocales.map((other) => (
            <button
              key={other}
              onClick={() => copyFrom(other)}
              style={actionButtonStyle}
              title={`Copy value from ${other}`}
              type="button"
            >
              ⧉ {other}
            </button>
          ))}
        </div>
      </div>
    </td>
  )
}
