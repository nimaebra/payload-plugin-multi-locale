import type { Payload } from 'payload'

import config from '@payload-config'
import { getPayload, handleEndpoints } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import type { SaveTranslationsBody } from '../src/types.js'
import type { Page } from './payload-types.js'

import { devUser } from './helpers/credentials.js'
import { richText } from './seed.js'

let payload: Payload
let token: string
/** False on a single MongoDB server, which has no transactions. */
let hasTransactions: boolean
let page: Page

const patch = async (path: string, body: Partial<SaveTranslationsBody>, auth = true) => {
  const response = await handleEndpoints({
    config,
    request: new Request(`http://localhost:3000/api${path}`, {
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: `JWT ${token}` } : {}),
      },
      method: 'PATCH',
    }),
  })

  return { body: await response.json(), status: response.status }
}

const getPage = (locale: 'de' | 'en' | 'fr', draft = true) =>
  payload.findByID({
    id: page.id,
    collection: 'pages',
    depth: 0,
    draft,
    fallbackLocale: false,
    locale,
    overrideAccess: true,
  })

beforeAll(async () => {
  payload = await getPayload({ config })
  token = (await payload.login({ collection: 'users', data: devUser, overrideAccess: true })).token!

  const transactionID = await payload.db.beginTransaction()
  hasTransactions = Boolean(transactionID)

  if (transactionID) {
    await payload.db.rollbackTransaction(transactionID)
  }
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(async () => {
  page = await payload.create({
    collection: 'pages',
    data: {
      _status: 'published',
      content: richText('Bread') as never,
      internalCode: 'A-1',
      layout: [
        {
          blockType: 'callToAction',
          heading: 'Visit',
          links: [
            { href: '/1', label: 'One' },
            { href: '/2', label: 'Two' },
          ],
          url: '/visit',
        },
      ],
      title: 'Hello',
    },
    locale: 'en',
    overrideAccess: true,
  })
})

describe('saving translations', () => {
  test('saves several locales at once and leaves everything else alone', async () => {
    const block = page.layout![0]
    const heading = `layout#${block.id}.heading`
    const secondLink = `layout#${block.id}.links#${block.links![1].id}.label`

    const { status } = await patch(`/pages/${page.id}/translations`, {
      changes: {
        de: [
          { key: 'title', value: 'Hallo' },
          { key: heading, value: 'Besuchen' },
          { key: 'content', value: richText('Brot') },
          { key: 'seo.metaTitle', value: 'Bäckerei' },
        ],
        fr: [
          { key: 'title', value: 'Bonjour' },
          { key: secondLink, value: 'Deux' },
        ],
      },
      updatedAt: page.updatedAt,
    })

    expect(status).toBe(200)

    const [en, de, fr] = await Promise.all([getPage('en'), getPage('de'), getPage('fr')])

    expect(de.title).toBe('Hallo')
    expect(de.seo?.metaTitle).toBe('Bäckerei')
    expect(JSON.stringify(de.content)).toContain('Brot')
    expect(de.layout![0].heading).toBe('Besuchen')
    expect(fr.title).toBe('Bonjour')
    expect(fr.layout![0].heading ?? null).toBeNull()
    expect(fr.layout![0].links![1].label).toBe('Deux')

    expect(en.title).toBe('Hello')
    expect(en.internalCode).toBe('A-1')
    expect(JSON.stringify(en.content)).toContain('Bread')
    expect(en.layout![0]).toMatchObject({
      heading: 'Visit',
      links: [
        { href: '/1', label: 'One' },
        { href: '/2', label: 'Two' },
      ],
      url: '/visit',
    })
  })

  test('keeps the published version until someone publishes', async () => {
    await patch(`/pages/${page.id}/translations`, {
      changes: { en: [{ key: 'title', value: 'Draft title' }] },
      updatedAt: page.updatedAt,
    })

    expect((await getPage('en', false)).title).toBe('Hello')
    expect((await getPage('en', true)).title).toBe('Draft title')
  })

  test('saves nothing when one locale fails, or says what was saved', async () => {
    const { body, status } = await patch(`/pages/${page.id}/translations`, {
      changes: {
        de: [{ key: 'title', value: 'Hallo' }],
        fr: [{ key: 'internalCode', value: 'hacked' }],
      },
      updatedAt: page.updatedAt,
    })

    expect(status).toBe(400)
    expect((await getPage('en')).internalCode).toBe('A-1')

    if (hasTransactions) {
      expect(body.errors[0].data?.saved).toBeUndefined()
      expect((await getPage('de')).title ?? null).toBeNull()
      return
    }

    // The editor needs this to save again after the error is fixed.
    const { saved } = body.errors[0].data
    expect(saved.locales).toEqual(['de'])

    const retry = await patch(`/pages/${page.id}/translations`, {
      changes: { fr: [{ key: 'title', value: 'Bonjour' }] },
      updatedAt: saved.updatedAt,
    })
    expect(retry.status).toBe(200)
  })

  test('refuses to overwrite a newer version', async () => {
    await payload.update({
      id: page.id,
      collection: 'pages',
      data: { title: 'Newer' },
      draft: true,
      overrideAccess: true,
    })

    const { status } = await patch(`/pages/${page.id}/translations`, {
      changes: { en: [{ key: 'title', value: 'Older' }] },
      updatedAt: page.updatedAt,
    })

    expect(status).toBe(409)
    expect((await getPage('en')).title).toBe('Newer')
  })

  test('rejects anonymous requests, unknown locales and malformed bodies', async () => {
    const path = `/pages/${page.id}/translations`
    const { updatedAt } = page
    const changes = { en: [{ key: 'title', value: 'x' }] }

    expect((await patch(path, { changes, updatedAt }, false)).status).toBe(403)
    expect((await patch(path, { changes: { xx: changes.en }, updatedAt })).status).toBe(400)
    expect((await patch(path, { updatedAt })).status).toBe(400)
    expect((await getPage('en')).title).toBe('Hello')
  })
})

describe('collections without drafts', () => {
  test('names the locale that failed validation', async () => {
    const tag = await payload.create({
      collection: 'tags',
      data: { name: 'Bread' },
      overrideAccess: true,
    })
    const { body, status } = await patch(`/tags/${tag.id}/translations`, {
      changes: { de: [{ key: 'name', value: null }] },
      updatedAt: tag.updatedAt,
    })

    expect(status).toBe(400)
    expect(body.errors[0].message).toContain('[de]')
  })

  test('respects field access', async () => {
    const tag = await payload.create({
      collection: 'tags',
      data: { name: 'Bread', reviewNote: 'keep' },
      overrideAccess: true,
    })

    await patch(`/tags/${tag.id}/translations`, {
      changes: { en: [{ key: 'reviewNote', value: 'changed' }] },
      updatedAt: tag.updatedAt,
    })

    const saved = await payload.findByID({ id: tag.id, collection: 'tags', overrideAccess: true })
    expect(saved.reviewNote).toBe('keep')
  })
})

describe('globals', () => {
  const getGlobal = <TSlug extends 'announcement' | 'header'>(
    slug: TSlug,
    locale: 'de' | 'en',
    draft = false,
  ) =>
    payload.findGlobal({
      slug,
      depth: 0,
      draft,
      fallbackLocale: false,
      locale,
      overrideAccess: true,
    })

  test('saves several locales, rows included, and leaves everything else alone', async () => {
    const header = await getGlobal('header', 'en')
    const [first, second] = header.navItems!

    const { status } = await patch('/globals/header/translations', {
      changes: {
        de: [
          { key: 'tagline', value: 'Vor Sonnenaufgang gebacken' },
          { key: `navItems#${second.id}.label`, value: 'Kontakt' },
        ],
        en: [{ key: `navItems#${first.id}.label`, value: 'Bread' }],
      },
      updatedAt: header.updatedAt!,
    })

    expect(status).toBe(200)

    const [en, de] = await Promise.all([getGlobal('header', 'en'), getGlobal('header', 'de')])

    expect(de.tagline).toBe('Vor Sonnenaufgang gebacken')
    expect(de.navItems![0].label ?? null).toBeNull()
    expect(de.navItems![1].label).toBe('Kontakt')
    expect(en.tagline).toBe('Baked before sunrise')
    expect(en.navItems).toMatchObject([
      { id: first.id, label: 'Bread', url: '/bread' },
      { id: second.id, label: 'Contact', url: '/contact' },
    ])
  })

  test('saves nothing when one locale fails', async () => {
    const { updatedAt } = await getGlobal('header', 'en')
    const { body, status } = await patch('/globals/header/translations', {
      changes: {
        en: [{ key: 'tagline', value: 'Changed' }],

        de: [{ key: 'tagline', value: null }],
      },
      updatedAt,
    })

    expect(status).toBe(400)
    expect(body.errors[0].message).toContain('[de]')
    expect(body.errors[0].data.saved?.locales).toEqual(hasTransactions ? undefined : ['en'])
    expect((await getGlobal('header', 'en')).tagline).toBe(
      hasTransactions ? 'Baked before sunrise' : 'Changed',
    )
  })

  test('saves a global for the first time, then refuses a second first save', async () => {
    const changes = {
      de: [{ key: 'message', value: 'Heute geschlossen' }],
      en: [{ key: 'message', value: 'Closed today' }],
    }

    expect((await getGlobal('announcement', 'en', true)).updatedAt ?? null).toBeNull()

    const save = () => patch('/globals/announcement/translations', { changes, updatedAt: null })

    expect((await save()).status).toBe(200)
    expect((await getGlobal('announcement', 'de', true)).message).toBe('Heute geschlossen')
    expect((await getGlobal('announcement', 'en', true)).message).toBe('Closed today')
    // Drafts are on, so nothing is live yet.
    expect((await getGlobal('announcement', 'en')).message ?? null).toBeNull()

    expect((await save()).status).toBe(409)
  })

  test('rejects anonymous requests', async () => {
    const body = { changes: { en: [{ key: 'tagline', value: 'x' }] }, updatedAt: null }

    expect((await patch('/globals/header/translations', body, false)).status).toBe(403)
  })
})
