# payload-plugin-multi-locale

[![npm version](https://img.shields.io/npm/v/payload-plugin-multi-locale?style=flat-square)](https://www.npmjs.com/package/payload-plugin-multi-locale)
[![npm downloads](https://img.shields.io/npm/dm/payload-plugin-multi-locale?style=flat-square)](https://www.npmjs.com/package/payload-plugin-multi-locale)
[![CI](https://img.shields.io/github/actions/workflow/status/nimaebra/payload-plugin-multi-locale/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/nimaebra/payload-plugin-multi-locale/actions/workflows/ci.yml)
[![Payload 3 and 4 beta](https://img.shields.io/badge/Payload-3%20%7C%204%20beta-black?style=flat-square)](#compatibility)
[![MIT license](https://img.shields.io/npm/l/payload-plugin-multi-locale?style=flat-square)](LICENSE)

Edit a [Payload](https://payloadcms.com) document or global in several languages side by side.

Payload shows one locale at a time. This plugin adds a **Translations** tab to your documents and globals, where each language is a column and every field lines up with its source text.

![Adding French next to English and German, filling in missing text, then saving both languages at once](https://raw.githubusercontent.com/nimaebra/payload-plugin-multi-locale/main/docs/demo.gif)

## Features

- **Side by side.** Show as many languages as you need next to the source language.
- **Nested fields included.** Works with text, textarea and Lexical rich text, inside groups, tabs, arrays and blocks.
- **See what's missing.** Each language has a progress count, and "Missing only" hides everything that's done.
- **One save for every language.** On databases with transactions, either all languages are saved or none are.
- **Drafts stay drafts.** Where drafts are on, changes are saved as a draft and the published version stays live until you publish.
- **No lost work.** A save is refused if someone else changed the document after you opened it.
- **Your access rules apply.** Collection, global and field access, document locks and `filterAvailableLocales` are all respected.
- **Right-to-left languages** follow the `rtl` setting of the locale.

## Install

```bash
pnpm add payload-plugin-multi-locale
```

```ts
// payload.config.ts
import { buildConfig } from 'payload'
import { multiLocalePlugin } from 'payload-plugin-multi-locale'

export default buildConfig({
  localization: {
    defaultLocale: 'en',
    locales: ['en', 'de', 'fr'],
  },
  // Put it last, so it sees fields added by other plugins.
  plugins: [multiLocalePlugin()],
})
```

Then regenerate the import map:

```bash
pnpm payload generate:importmap
```

Open any document with localized fields and choose the **Translations** tab.

## Compatibility

| Payload | Status                                                                        |
| ------- | ----------------------------------------------------------------------------- |
| 3.x     | Supported from 3.97                                                           |
| 4.x     | Beta. Tested with 4.0.0-beta.15, and later betas may need a plugin update too |

Every change is tested on both versions with SQLite, Postgres and MongoDB, using Next.js 16.

When you move from Payload 3 to 4, regenerate the import map again.

## Options

| Option        | Type               | Default                                | Description                                               |
| ------------- | ------------------ | -------------------------------------- | --------------------------------------------------------- |
| `collections` | `CollectionSlug[]` | Every collection with localized fields | Collections that get the Translations tab                 |
| `globals`     | `GlobalSlug[]`     | Every global with localized fields     | Globals that get the Translations tab. Use `[]` for none. |
| `disabled`    | `boolean`          | `false`                                | Turns the plugin off without uninstalling it              |

For example, to choose where the tab appears:

```ts
multiLocalePlugin({
  collections: ['pages', 'posts'],
  globals: [],
})
```

The plugin adds no fields or collections, so it needs no database migration.

## Not supported yet

- Localized fields of other types, such as numbers, selects, uploads and `hasMany` text. The tab lists them, and you can edit them in the main tab.
- Arrays and blocks that are themselves localized, because each language has its own rows
- Custom field components for text and textarea fields
- Collections and globals with `endpoints: false`, because saving uses the REST API
- Payload 4 with TanStack Start. Nothing in the plugin needs Next.js there, but it hasn't been tested.

## How saving works

Only the fields you changed are sent, and they go through Payload's own update operation. Your hooks, validation, access rules and versions work as usual. Each language is saved as its own update, so hooks run once per language and each one adds a version.

If someone else changed the document after you opened it, the save is refused and your text stays in the editor. This relies on `updatedAt`, so collections with `timestamps: false` don't have this check.

### Transactions

Saving several languages is all or nothing only if your database has transactions:

- **Postgres:** works out of the box.
- **SQLite:** set `transactionOptions: {}` on the adapter.
- **MongoDB:** needs a replica set.

Without transactions, languages saved before an error stay saved. The editor tells you which language failed and keeps your text, so you can fix it and save again.

## Troubleshooting

**The tab doesn't appear.** Check that `localization` is set in your config, that the collection or global has a field with `localized: true`, and that it doesn't have `endpoints: false`. New documents get the tab after the first save.

**The tab is empty or shows an error about the import map.** Run `pnpm payload generate:importmap` and restart the server.

**A field is missing.** Hidden fields, fields you can't read and fields whose `admin.condition` isn't met are left out. Other field types are listed above the columns.

**A row can't be translated yet.** Arrays and blocks are lined up by row, so add the row in the main tab first.

Something else? [Open an issue](https://github.com/nimaebra/payload-plugin-multi-locale/issues).

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the setup, the tests and how releases work.

## License

MIT
