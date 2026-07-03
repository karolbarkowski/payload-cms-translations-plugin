'use client'

import React from 'react'

type Props = {
  adminRoute: string
  docId: number | string
  slug: string
}

/** Link from a document row to the document's edit view. */
export const EditDocLink: React.FC<Props> = ({ slug, adminRoute, docId }) => (
  <a
    href={`${adminRoute}/collections/${slug}/${docId}`}
    style={{
      color: 'var(--theme-elevation-500)',
      fontSize: 12,
      fontWeight: 400,
      marginLeft: 8,
    }}
  >
    Edit document →
  </a>
)
