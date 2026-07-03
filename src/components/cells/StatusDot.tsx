'use client'

import React from 'react'

import type { CellStatus } from './shared'

const statusColor: Record<CellStatus, string> = {
  error: 'var(--theme-error-500, #d9534f)',
  saved: 'var(--theme-success-500, #28a745)',
  saving: 'var(--theme-elevation-400, #9a9a9a)',
}

const statusTitle: Record<CellStatus, string> = {
  error: 'Saving failed — value not persisted',
  saved: 'Saved',
  saving: 'Saving…',
}

type Props = {
  /** Server error message shown in the tooltip when `status` is `error`. */
  errorMessage?: string
  status?: CellStatus
}

/** Save-state indicator for a cell (transparent placeholder when idle). */
export const StatusDot: React.FC<Props> = ({ errorMessage, status }) => {
  const text =
    status === 'error' && errorMessage
      ? `${statusTitle.error}: ${errorMessage}`
      : status
        ? statusTitle[status]
        : undefined

  return (
    <span
      aria-label={text}
      style={{
        color: status ? statusColor[status] : 'transparent',
        fontSize: 14,
        lineHeight: 1,
        width: 10,
      }}
      title={text}
    >
      ●
    </span>
  )
}
