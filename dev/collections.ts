import type { CollectionConfig } from 'payload'

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: { useAsTitle: 'title' },
  fields: [
    { name: 'title', type: 'text', localized: true, required: true },
    { name: 'summary', type: 'textarea', localized: true },
    { name: 'content', type: 'richText', localized: true },
    { name: 'internalCode', type: 'text' },
    { name: 'keywords', type: 'text', hasMany: true, localized: true },
    {
      name: 'seo',
      type: 'group',
      fields: [{ name: 'metaTitle', type: 'text', localized: true }],
    },
    {
      name: 'layout',
      type: 'blocks',
      blocks: [
        {
          slug: 'callToAction',
          fields: [
            { name: 'heading', type: 'text', localized: true },
            { name: 'url', type: 'text' },
            {
              name: 'links',
              type: 'array',
              fields: [
                { name: 'label', type: 'text', localized: true },
                { name: 'href', type: 'text' },
              ],
            },
          ],
        },
      ],
    },
  ],
  versions: { drafts: true },
}

export const Tags: CollectionConfig = {
  slug: 'tags',
  admin: { useAsTitle: 'name' },
  fields: [
    { name: 'name', type: 'text', localized: true, required: true },
    {
      name: 'reviewNote',
      type: 'text',
      access: { update: () => false },
      localized: true,
    },
  ],
}
