'use client'

import { useConfig } from '@payloadcms/ui'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

import { VIEW_PATH } from '../types'

/**
 * Sidebar navigation link to the Translations view. Registered via
 * `admin.components.afterNavLinks`, styled like Payload's own nav links.
 */
export const TranslationsNavLink: React.FC = () => {
  const { config } = useConfig()
  const pathname = usePathname()

  const href = `${config.routes.admin}${VIEW_PATH}`
  const isActive = pathname === href || pathname?.startsWith(`${href}/`)

  return (
    <Link
      className={['nav__link', isActive ? 'active' : undefined].filter(Boolean).join(' ')}
      href={href}
      prefetch={false}
      style={{
        alignItems: 'center',
        display: 'flex',
        gap: 8,
      }}
    >
      {isActive && <span className="nav__link-indicator" />}
      <span className="nav__link-label">Localisation</span>
    </Link>
  )
}
