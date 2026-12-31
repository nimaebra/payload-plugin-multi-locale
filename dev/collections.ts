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

/** Every kind of nesting the plugin supports, so tests can cover them together. */
export const Recipes: CollectionConfig = {
  slug: 'recipes',
  admin: { useAsTitle: 'name' },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      type: 'tabs',
      tabs: [
        { name: 'details', fields: [{ name: 'intro', type: 'text', localized: true }] },
        { fields: [{ name: 'story', type: 'textarea', localized: true }], label: 'Story' },
      ],
    },
    {
      name: 'origin',
      type: 'group',
      fields: [
        { name: 'region', type: 'text' },
        { name: 'note', type: 'text' },
      ],
      localized: true,
    },
    {
      name: 'steps',
      type: 'array',
      fields: [
        { name: 'instruction', type: 'text', localized: true },
        { name: 'minutes', type: 'number', required: true },
      ],
    },
    {
      name: 'sections',
      type: 'blocks',
      blocks: [
        {
          slug: 'columns',
          fields: [
            {
              name: 'items',
              type: 'blocks',
              blocks: [
                {
                  slug: 'quote',
                  fields: [
                    { name: 'text', type: 'text', localized: true },
                    { name: 'author', type: 'text', required: true },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  trash: true,
}

/** Has no `updatedAt`, so the editor can't use it to notice that a save went through. */
export const Glossary: CollectionConfig = {
  slug: 'glossary',
  admin: { useAsTitle: 'term' },
  fields: [{ name: 'term', type: 'text', localized: true }],
  timestamps: false,
  // On by default in Payload 4, where it requires timestamps.
  versions: false,
}
