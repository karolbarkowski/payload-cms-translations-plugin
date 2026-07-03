'use client'

import { useConfig } from '@payloadcms/ui'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React from 'react'

import type { TranslationsPluginConfig } from '../types'

import { DEFAULT_FIELD_TYPES, OPTIONS_COLLECTION_SLUG, PLUGIN_CUSTOM_KEY, VIEW_PATH } from '../types'
import { collectTranslatableFields, resolveLabel } from '../utils'

const linkStyle: React.CSSProperties = {
  alignItems: 'center',
  display: 'flex',
  gap: 8,
}

/**
 * Sidebar navigation for the Translations view, registered via
 * `admin.components.afterNavLinks`. Renders a link to the overview (all
 * collections) followed by one link per collection that has translatable
 * fields, each scoping the view via the `collection` query param.
 */
export const TranslationsNavLink: React.FC = () => {
  const { config } = useConfig()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const pluginConfig =
    (config.custom?.[PLUGIN_CUSTOM_KEY] as TranslationsPluginConfig | undefined) ?? {}
  const fieldTypes = pluginConfig.fieldTypes ?? DEFAULT_FIELD_TYPES

  if (!config.localization) {
    return null
  }

  const baseHref = `${config.routes.admin}${VIEW_PATH}`
  const onView = pathname === baseHref || pathname?.startsWith(`${baseHref}/`)
  const activeCollection = onView ? searchParams?.get('collection') : null

  const collections = config.collections
    .filter(
      (collection) =>
        !collection.slug.startsWith('payload') && collection.slug !== OPTIONS_COLLECTION_SLUG,
    )
    .filter(
      (collection) =>
        !pluginConfig.collections || pluginConfig.collections.includes(collection.slug),
    )
    .filter((collection) => collectTranslatableFields(collection.fields, fieldTypes).length > 0)
    .map((collection) => ({
      slug: collection.slug,
      label: resolveLabel(collection.labels?.plural, collection.slug),
    }))

  if (collections.length === 0) {
    return null
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Link
        className={['nav__link', onView && !activeCollection ? 'active' : undefined]
          .filter(Boolean)
          .join(' ')}
        href={baseHref}
        prefetch={false}
        style={linkStyle}
      >
        {onView && !activeCollection && <span className="nav__link-indicator" />}
        <span className="nav__link-label">Translations</span>
      </Link>
      {collections.map((collection) => {
        const isActive = activeCollection === collection.slug
        return (
          <Link
            className={['nav__link', isActive ? 'active' : undefined].filter(Boolean).join(' ')}
            href={`${baseHref}?collection=${encodeURIComponent(collection.slug)}`}
            key={collection.slug}
            prefetch={false}
            style={{ ...linkStyle, paddingLeft: 24 }}
          >
            {isActive && <span className="nav__link-indicator" />}
            <span className="nav__link-label">{collection.label}</span>
          </Link>
        )
      })}
    </div>
  )
}
