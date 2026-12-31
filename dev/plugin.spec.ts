import type { Config, Field } from 'payload'

import { multiLocalePlugin } from 'payload-plugin-multi-locale'
import { describe, expect, test } from 'vitest'

const localized: Field = { name: 'title', type: 'text', localized: true }
const plain: Field = { name: 'code', type: 'text' }

const config = {
  collections: [
    { slug: 'posts', fields: [localized] },
    { slug: 'logs', fields: [plain] },
  ],
  globals: [
    { slug: 'header', fields: [localized] },
    { slug: 'settings', fields: [plain] },
    { slug: 'private', endpoints: false, fields: [localized] },
  ],
  localization: { defaultLocale: 'en', locales: ['en', 'de'] },
} as unknown as Config

const slugsWithTab = async (options?: Parameters<typeof multiLocalePlugin>[0]) => {
  const { collections = [], globals = [] } = await multiLocalePlugin(options)(config)

  return [...collections, ...globals]
    .filter(({ admin }) => {
      const edit = admin?.components?.views?.edit
      return edit && 'translations' in edit
    })
    .map(({ slug }) => slug)
}

describe('multiLocalePlugin', () => {
  test('adds the tab wherever there are localized fields and an API', async () => {
    expect(await slugsWithTab()).toEqual(['posts', 'header'])
  })

  test('lets collections and globals be chosen separately', async () => {
    expect(await slugsWithTab({ globals: [] })).toEqual(['posts'])
    expect(await slugsWithTab({ collections: [] })).toEqual(['header'])
    expect(await slugsWithTab({ disabled: true })).toEqual([])
  })
})
