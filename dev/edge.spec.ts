import type { Payload } from 'payload'

import config from '@payload-config'
import { getPayload, handleEndpoints } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'

import type { Recipe } from './payload-types.js'

import { devUser } from './helpers/credentials.js'

let payload: Payload
let token: string
const cleanups: (() => void)[] = []

const send = async (path: string, body: unknown) => {
  const response = await handleEndpoints({
    config,
    request: new Request(`http://localhost:3000/api${path}`, {
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { Authorization: `JWT ${token}`, 'Content-Type': 'application/json' },
      method: 'PATCH',
    }),
  })

  return { body: await response.json(), status: response.status }
}

const createRecipe = () =>
  payload.create({
    collection: 'recipes',
    data: {
      name: 'Rye bread',
      details: { intro: 'Dark and dense' },
      origin: { note: 'Old', region: 'North' },
      sections: [
        {
          blockName: 'Quotes',
          blockType: 'columns',
          items: [
            { author: 'Ada', blockType: 'quote', text: 'Good' },
            { author: 'Bo', blockType: 'quote', text: 'Better' },
          ],
        },
      ],
      steps: [
        { instruction: 'Mix', minutes: 10 },
        { instruction: 'Bake', minutes: 50 },
      ],
      story: 'It began in winter.',
    },
    locale: 'en',
    overrideAccess: true,
  })

const getRecipe = (id: Recipe['id'], locale: 'de' | 'en' | 'fr') =>
  payload.findByID({
    id,
    collection: 'recipes',
    depth: 0,
    fallbackLocale: false,
    locale,
    overrideAccess: true,
  })

beforeAll(async () => {
  payload = await getPayload({ config })
  token = (await payload.login({ collection: 'users', data: devUser, overrideAccess: true })).token!
})

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

afterAll(async () => {
  await payload.destroy()
})

describe('nested fields', () => {
  test('saves named tabs, localized groups and nested blocks without touching the rest', async () => {
    const recipe = await createRecipe()
    const section = recipe.sections![0]
    const quote = section.items![1]

    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: {
        de: [
          { key: 'details.intro', value: 'Dunkel und dicht' },
          { key: 'story', value: 'Es begann im Winter.' },
          { key: 'origin.region', value: 'Norden' },
          { key: `steps#${recipe.steps![1].id}.instruction`, value: 'Backen' },
          { key: `sections#${section.id}.items#${quote.id}.text`, value: 'Besser' },
        ],
      },
      updatedAt: recipe.updatedAt,
    })
    expect(status).toBe(200)

    const [en, de] = await Promise.all([getRecipe(recipe.id, 'en'), getRecipe(recipe.id, 'de')])

    expect(de).toMatchObject({
      details: { intro: 'Dunkel und dicht' },
      origin: { region: 'Norden' },
      sections: [{ blockName: 'Quotes', items: [{ author: 'Ada' }, { text: 'Besser' }] }],
      steps: [{ minutes: 10 }, { instruction: 'Backen', minutes: 50 }],
      story: 'Es begann im Winter.',
    })
    expect(en).toMatchObject({
      details: recipe.details!,
      origin: recipe.origin!,
      sections: recipe.sections!,
      steps: recipe.steps!,
      story: recipe.story,
    })
  })

  test('keeps the other fields of a localized group in the same locale', async () => {
    const recipe = await createRecipe()

    await send(`/recipes/${recipe.id}/translations`, {
      changes: { en: [{ key: 'origin.region', value: 'South' }] },
      updatedAt: recipe.updatedAt,
    })

    expect((await getRecipe(recipe.id, 'en')).origin).toMatchObject({
      note: 'Old',
      region: 'South',
    })
  })

  test('follows a row to its new position', async () => {
    const recipe = await createRecipe()
    const [first, second] = recipe.steps!
    const reordered = await payload.update({
      id: recipe.id,
      collection: 'recipes',
      data: { steps: [second, first] },
      locale: 'en',
      overrideAccess: true,
    })

    await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [{ key: `steps#${first.id}.instruction`, value: 'Mischen' }] },
      updatedAt: reordered.updatedAt,
    })

    const { steps } = await getRecipe(recipe.id, 'de')
    expect(steps![0].instruction ?? null).toBeNull()
    expect(steps![1]).toMatchObject({ id: first.id, instruction: 'Mischen', minutes: 10 })
  })

  test('refuses a row that was removed', async () => {
    const recipe = await createRecipe()
    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [{ key: 'steps#gone.instruction', value: 'x' }] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(400)
  })
})

describe('saving', () => {
  test('clears a translation', async () => {
    const recipe = await createRecipe()

    await send(`/recipes/${recipe.id}/translations`, {
      changes: { en: [{ key: 'story', value: null }] },
      updatedAt: recipe.updatedAt,
    })

    expect((await getRecipe(recipe.id, 'en')).story ?? null).toBeNull()
  })

  test('works when a hook updates the same document again', async () => {
    const recipe = await createRecipe()
    const { hooks } = payload.collections.recipes.config

    const touch: (typeof hooks.afterChange)[number] = async ({ context, doc, req }) => {
      if (!context.touched) {
        // Makes sure the second update gets a different timestamp.
        await new Promise((resolve) => setTimeout(resolve, 5))
        await payload.update({
          id: doc.id,
          collection: 'recipes',
          context: { touched: true },
          data: { name: 'Touched' },
          overrideAccess: true,
          req: { ...req, context: { touched: true } } as never,
        })
      }

      return doc
    }

    hooks.afterChange.push(touch)
    cleanups.push(() => hooks.afterChange.splice(hooks.afterChange.indexOf(touch), 1))

    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [{ key: 'story', value: 'DE' }], fr: [{ key: 'story', value: 'FR' }] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(200)
    expect((await getRecipe(recipe.id, 'de')).story).toBe('DE')
    expect((await getRecipe(recipe.id, 'fr')).story).toBe('FR')
  })

  test('works without timestamps, several times in a row', async () => {
    const { id } = await payload.create({
      collection: 'glossary',
      data: { term: 'Dough' },
      overrideAccess: true,
    })

    for (const value of ['Teig', 'Brotteig']) {
      const { body, status } = await send(`/glossary/${id}/translations`, {
        changes: { de: [{ key: 'term', value }] },
        updatedAt: null,
      })
      expect(status).toBe(200)
      expect(body.updatedAt).toBeNull()
    }

    const saved = await payload.findByID({
      id,
      collection: 'glossary',
      locale: 'de',
      overrideAccess: true,
    })
    expect(saved.term).toBe('Brotteig')
  })

  test('accepts a save without changes', async () => {
    const recipe = await createRecipe()
    const { body, status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(200)
    expect(body.updatedAt).toBe(recipe.updatedAt)
  })

  test('respects a lock held by someone else', async () => {
    const recipe = await createRecipe()
    const other = await payload.create({
      collection: 'users',
      data: { email: `editor-${recipe.id}@example.com`, password: 'test' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'payload-locked-documents',
      data: {
        document: { relationTo: 'recipes', value: recipe.id },
        user: { relationTo: 'users', value: other.id },
      } as never,
      overrideAccess: true,
    })

    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [{ key: 'story', value: 'x' }] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(423)
    expect((await getRecipe(recipe.id, 'de')).story ?? null).toBeNull()
  })

  test('refuses locales hidden by filterAvailableLocales', async () => {
    const recipe = await createRecipe()
    const localization = payload.config.localization as Exclude<
      typeof payload.config.localization,
      false
    >
    localization.filterAvailableLocales = ({ locales }) =>
      locales.filter(({ code }) => code !== 'fr')
    cleanups.push(() => delete localization.filterAvailableLocales)

    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { fr: [{ key: 'story', value: 'x' }] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(400)
  })

  test('refuses users without update access', async () => {
    const recipe = await createRecipe()
    const { access } = payload.collections.recipes.config
    const original = access.update
    access.update = ({ req }: { req: { user: unknown } }) => !req.user
    cleanups.push(() => {
      access.update = original
    })

    const { status } = await send(`/recipes/${recipe.id}/translations`, {
      changes: { de: [{ key: 'story', value: 'x' }] },
      updatedAt: recipe.updatedAt,
    })

    expect(status).toBe(403)
  })
})

describe('bad requests', () => {
  test('answers 404 for documents that are missing, trashed or have a malformed ID', async () => {
    const body = { changes: { de: [{ key: 'story', value: 'x' }] }, updatedAt: null }
    const missing = payload.db.defaultIDType === 'number' ? '999999' : '65f000000000000000000000'
    const recipe = await createRecipe()
    await payload.update({
      id: recipe.id,
      collection: 'recipes',
      data: { deletedAt: new Date().toISOString() },
      overrideAccess: true,
    })

    for (const id of [missing, recipe.id, 'not-an-id']) {
      expect([id, (await send(`/recipes/${id}/translations`, body)).status]).toEqual([id, 404])
    }
  })

  test.each([
    ['null', 'null'],
    ['a list of changes', { changes: [], updatedAt: 1 }],
    ['a change without a key', { changes: { de: [{ value: 'x' }] }, updatedAt: null }],
    ['a change without a value', { changes: { de: [{ key: 'story' }] }, updatedAt: null }],
    ['a locale without a list', { changes: { de: { story: 'x' } }, updatedAt: null }],
  ])('answers 400 for %s', async (_, body) => {
    const recipe = await createRecipe()

    expect((await send(`/recipes/${recipe.id}/translations`, body)).status).toBe(400)
  })
})
