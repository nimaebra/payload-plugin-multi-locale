import type { GlobalConfig } from 'payload'

export const Header: GlobalConfig = {
  slug: 'header',
  fields: [
    { name: 'tagline', type: 'text', localized: true, required: true },
    {
      name: 'navItems',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', localized: true },
        { name: 'url', type: 'text' },
      ],
    },
  ],
}

/** Not seeded, so the demo also covers a global that was never saved. */
export const Announcement: GlobalConfig = {
  slug: 'announcement',
  fields: [
    { name: 'message', type: 'textarea', localized: true, required: true },
    { name: 'link', type: 'text' },
  ],
  versions: { drafts: true },
}
