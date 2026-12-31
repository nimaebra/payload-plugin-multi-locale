import type { CollectionConfig, Config, EditConfig, Endpoint, GlobalConfig, Plugin } from 'payload'

import * as payload from 'payload'

import type { MultiLocalePluginConfig } from './types.js'

import { createSaveTranslationsHandler } from './endpoints/saveTranslations.js'
import { hasLocalizedField } from './lib/hasLocalizedField.js'

export type { MultiLocalePluginConfig } from './types.js'

// Added in Payload 4. There is no version export to check instead.
const isPayload4 = 'createPayloadRequestFromWebRequest' in payload

const translationsView = {
  Component: `payload-plugin-multi-locale/rsc-v${isPayload4 ? 4 : 3}#TranslationsView`,
  path: '/translations',
  tab: { href: '/translations', label: 'Translations' },
}

/** Adds the tab and its save endpoint to a collection or global. */
const withTranslations = <TEntity extends CollectionConfig | GlobalConfig>(
  entity: TEntity,
  endpoint: Endpoint,
): TEntity => ({
  ...entity,
  admin: {
    ...entity.admin,
    components: {
      ...entity.admin?.components,
      views: {
        ...entity.admin?.components?.views,
        edit: {
          ...entity.admin?.components?.views?.edit,
          translations: translationsView,
        } as EditConfig,
      },
    },
  },
  endpoints: [...(entity.endpoints || []), endpoint],
})

/** Adds a Translations tab that shows the locales of a document or global side by side. */
export const multiLocalePlugin =
  ({ collections, disabled, globals }: MultiLocalePluginConfig = {}): Plugin =>
  (config: Config): Config => {
    if (disabled || !config.localization) {
      return config
    }

    const isEnabled = (entity: CollectionConfig | GlobalConfig, slugs?: string[]) =>
      // `endpoints: false` turns off an entity's API. Adding an endpoint would turn it back on.
      entity.endpoints !== false &&
      (slugs ? slugs.includes(entity.slug) : hasLocalizedField(entity.fields, config.blocks))

    return {
      ...config,
      collections: config.collections?.map((collection) =>
        isEnabled(collection, collections)
          ? withTranslations(collection, {
              handler: createSaveTranslationsHandler({ collection: collection.slug as never }),
              method: 'patch',
              path: '/:id/translations',
            })
          : collection,
      ),
      globals: config.globals?.map((global) =>
        isEnabled(global, globals)
          ? withTranslations(global, {
              handler: createSaveTranslationsHandler({ global: global.slug as never }),
              method: 'patch',
              path: '/translations',
            })
          : global,
      ),
    }
  }
