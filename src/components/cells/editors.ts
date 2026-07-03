import type React from 'react'

import type { FieldEditorProps } from './shared'

import { NumberCell } from './NumberCell'
import { OptionsCell } from './OptionsCell'
import { RichTextCell } from './RichTextCell'
import { TextareaCell } from './TextareaCell'
import { TextCell } from './TextCell'

/**
 * Field type → editor cell. Each editor owns the full read/save behavior of
 * its field type (blur-save, immediate save, debounced save, …) — register
 * new field types here.
 */
const EDITORS: Record<string, React.FC<FieldEditorProps>> = {
  email: TextCell,
  number: NumberCell,
  radio: OptionsCell,
  richText: RichTextCell,
  select: OptionsCell,
  text: TextCell,
  textarea: TextareaCell,
}

/** Unknown field types fall back to a plain text input. */
export const editorForFieldType = (type: string): React.FC<FieldEditorProps> =>
  EDITORS[type] ?? TextCell
