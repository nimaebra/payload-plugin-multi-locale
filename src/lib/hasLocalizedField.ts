import type { Block, Field } from 'payload'

import { getFieldBlocks } from './getFieldBlocks.js'

/** Runs on the raw config, before Payload has sanitized it. */
export const hasLocalizedField = (
  fields: Field[],
  sharedBlocks: Block[] = [],
  seen: Set<string> = new Set(),
): boolean =>
  fields.some((field) => {
    if ('localized' in field && field.localized) {
      return true
    }

    if (field.type === 'tabs') {
      return field.tabs.some(
        (tab) =>
          ('localized' in tab && tab.localized) ||
          hasLocalizedField(tab.fields, sharedBlocks, seen),
      )
    }

    if (field.type === 'blocks') {
      return getFieldBlocks<Block>(field).some((blockOrSlug) => {
        const block =
          typeof blockOrSlug === 'string'
            ? sharedBlocks.find(({ slug }) => slug === blockOrSlug)
            : blockOrSlug

        // Shared blocks can contain themselves.
        if (!block || seen.has(block.slug)) {
          return false
        }

        return hasLocalizedField(block.fields, sharedBlocks, new Set([block.slug, ...seen]))
      })
    }

    return 'fields' in field && hasLocalizedField(field.fields, sharedBlocks, seen)
  })
