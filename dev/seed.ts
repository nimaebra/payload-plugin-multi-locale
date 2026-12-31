import type { Payload } from 'payload'

import { devUser } from './helpers/credentials.js'

export const richText = (text: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [
          { type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text, version: 1 },
        ],
        direction: 'ltr',
        format: '',
        indent: 0,
        textFormat: 0,
        textStyle: '',
        version: 1,
      },
    ],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
})

export const seed = async (payload: Payload) => {
  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })

  if (totalDocs) {
    return
  }

  await payload.create({ collection: 'users', data: devUser, overrideAccess: true })

  const page = await payload.create({
    collection: 'pages',
    data: {
      _status: 'published',
      content: richText('We bake fresh bread every morning.') as never,
      internalCode: 'HOME-1',
      layout: [
        {
          blockType: 'callToAction',
          heading: 'Visit us today',
          links: [
            { href: '/map', label: 'Find the shop' },
            { href: '/order', label: 'Order online' },
          ],
          url: '/visit',
        },
      ],
      seo: { metaTitle: 'Neighborhood bakery' },
      summary: 'A small bakery with a big oven.',
      title: 'Welcome to our bakery',
    },
    locale: 'en',
    overrideAccess: true,
  })

  await payload.update({
    id: page.id,
    collection: 'pages',
    data: { summary: 'Eine kleine Bäckerei.', title: 'Willkommen in unserer Bäckerei' },
    locale: 'de',
    overrideAccess: true,
  })

  await payload.create({
    collection: 'tags',
    data: { name: 'Bread' },
    locale: 'en',
    overrideAccess: true,
  })

  await payload.updateGlobal({
    slug: 'header',
    data: {
      navItems: [
        { label: 'Our bread', url: '/bread' },
        { label: 'Contact', url: '/contact' },
      ],
      tagline: 'Baked before sunrise',
    },
    locale: 'en',
    overrideAccess: true,
  })
}
