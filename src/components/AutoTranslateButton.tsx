'use client'

import React from 'react'

import { autoTranslate } from '../translate'
import { actionButtonStyle } from './cells/shared'

type Props = {
  /** Receives the translated value; the caller decides how to store it. */
  onTranslated: (translated: string) => void
  sourceLocale: string
  /** Value to translate; an empty value makes the button a no-op. */
  sourceValue: string
  targetLocale: string
}

/**
 * Shared "auto" action button: translates `sourceValue` into `targetLocale`
 * through the pluggable `autoTranslate` seam and hands the result to the
 * caller. Knows nothing about field types or persistence, so it can sit next
 * to any editor.
 */
export const AutoTranslateButton: React.FC<Props> = ({
  onTranslated,
  sourceLocale,
  sourceValue,
  targetLocale,
}) => {
  const handleClick = async (): Promise<void> => {
    if (!sourceValue.trim()) {return}
    onTranslated(await autoTranslate(sourceValue, targetLocale, sourceLocale))
  }

  return (
    <button
      onClick={() => void handleClick()}
      style={actionButtonStyle}
      title={`Auto-translate from ${sourceLocale} (stub — ONNX model later)`}
      type="button"
    >
      auto
    </button>
  )
}
