'use client'

import React from 'react'

import type { FieldOptionsTranslations } from '../../types'

import { OptionLabelCell } from '../cells/OptionLabelCell'
import { useTranslationsStore } from '../state/TranslationsProvider'
import { tableStyles } from './styles'

type Props = {
  field: FieldOptionsTranslations
  /** Slug of the collection the field belongs to. */
  slug: string
}

/** The option-labels × locales matrix of one radio/select field. */
export const OptionLabelsTable: React.FC<Props> = ({ slug, field }) => {
  const { locales } = useTranslationsStore()

  return (
    <div>
      <h3 style={tableStyles.optionFieldHeader}>{field.label} — options</h3>
      <div style={tableStyles.tableWrap}>
        <table cellPadding={0} cellSpacing={0} style={tableStyles.table}>
          <thead>
            <tr>
              <th style={{ ...tableStyles.th, minWidth: 180 }}>Option</th>
              {locales.map((locale) => (
                <th key={locale} style={{ ...tableStyles.th, minWidth: 240 }}>
                  {locale}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {field.options.map((option) => (
              <tr key={option.value}>
                <td style={tableStyles.fieldCell}>
                  {option.configLabel}
                  <span style={tableStyles.optionValueHint}> ({option.value})</span>
                </td>
                {locales.map((locale) => (
                  <OptionLabelCell
                    ariaLabel={`${field.label} — ${option.configLabel} — ${locale}`}
                    coords={{ slug, fieldPath: field.path, locale, optionValue: option.value }}
                    key={locale}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
