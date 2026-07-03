import type { Config } from 'payload'

import { translationsOptionsCollection } from './collections/TranslationsOptions'
import { translationsUpdateEndpoint } from './endpoints/update'
import { translationsUpdateOptionEndpoint } from './endpoints/updateOption'
import { PLUGIN_CUSTOM_KEY, type TranslationsPluginConfig, VIEW_PATH } from './types'
export type { TranslationsPluginConfig } from './types'

/**
 * Payload CMS 3.x plugin that adds a "Translations" view to the admin panel:
 * a matrix of every localized text field across all collections and locales,
 * with inline editing (auto-save on blur), copy-between-locales and a
 * pluggable auto-translate hook (stubbed for now, ONNX Runtime later).
 *
 * ```ts
 * import { buildConfig } from 'payload'
 * import { translationsPlugin } from 'payload-translations-plugin'
 *
 * export default buildConfig({
 *   localization: {
 *     locales: ['en', 'pl', 'de'],
 *     defaultLocale: 'en',
 *   },
 *   plugins: [translationsPlugin()],
 * })
 * ```
 */
export const translationsPlugin =
  (pluginConfig: TranslationsPluginConfig = {}) =>
  (incomingConfig: Config): Config => {
    if (pluginConfig.enabled === false) {
      return incomingConfig
    }

    const config: Config = {
      ...incomingConfig,
      admin: {
        ...incomingConfig.admin,
        components: {
          ...incomingConfig.admin?.components,
          afterNavLinks: [
            ...(incomingConfig.admin?.components?.afterNavLinks ?? []),
            'payload-translations-plugin/client#TranslationsNavLink',
          ],
          views: {
            ...incomingConfig.admin?.components?.views,
            translations: {
              Component: 'payload-translations-plugin/rsc#TranslationsView',
              path: VIEW_PATH,
            },
          },
        },
      },
      // Hidden storage for translated radio/select option labels.
      collections: [...(incomingConfig.collections ?? []), translationsOptionsCollection],
      // Plugin options are stored on config.custom so both the server view
      // and the update endpoint can read them at runtime.
      custom: {
        ...incomingConfig.custom,
        [PLUGIN_CUSTOM_KEY]: pluginConfig,
      },
      endpoints: [
        ...(incomingConfig.endpoints ?? []),
        translationsUpdateEndpoint,
        translationsUpdateOptionEndpoint,
      ],
    }

    return config
  }

export default translationsPlugin
