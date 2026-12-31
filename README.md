# payload-plugin-multi-locale

Edit a [Payload](https://payloadcms.com) document or global in several languages side by side.

Payload shows one locale at a time. This plugin adds a **Translations** tab to your documents and globals, where each language is a column and every field lines up with its source text.

![Adding French next to English and German, filling in missing text, then saving both languages at once](https://raw.githubusercontent.com/nimaebra/payload-plugin-multi-locale/main/docs/demo.gif)

> **Early version (0.1).** Tested with Next.js 16 on SQLite, Postgres 16 and MongoDB 8.2. Try it on a copy of your data first.

| Payload | Status                                                     |
| ------- | ---------------------------------------------------------- |
| 3.x     | Supported from 3.97                                        |
| 4.x     | Tested with 4.0.0-beta.15. Later betas may still break it. |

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

Then regenerate the import map. Do this again when you move from Payload 3 to 4:

```bash
pnpm payload generate:importmap
```

## Options

| Option        | Type               | Default                                | Description                                               |
| ------------- | ------------------ | -------------------------------------- | --------------------------------------------------------- |
| `collections` | `CollectionSlug[]` | Every collection with localized fields | Collections that get the Translations tab                 |
| `globals`     | `GlobalSlug[]`     | Every global with localized fields     | Globals that get the Translations tab. Use `[]` for none. |
| `disabled`    | `boolean`          | `false`                                | Turns the plugin off without uninstalling it              |

The plugin adds no fields or collections, so it needs no database migration.

## Not supported yet

- Localized fields of other types, such as numbers, selects, uploads and `hasMany` text. The tab lists them, and you can edit them in the main tab.
- Arrays and blocks that are themselves localized, because each language has its own rows
- Custom field components for text and textarea fields
- Collections and globals with `endpoints: false`, because saving uses the REST API
- Payload 4 with TanStack Start. Nothing in the plugin needs Next.js there, but it hasn't been tested.

## Transactions

Saving several languages is all or nothing only if your database has transactions:

- **Postgres:** works out of the box.
- **SQLite:** set `transactionOptions: {}` on the adapter.
- **MongoDB:** needs a replica set.

Without transactions, languages saved before an error stay saved. The editor tells you which language failed and keeps your text, so you can fix it and save again.

## Development

```bash
pnpm install
pnpm dev        # demo at http://localhost:3000/admin, signs in automatically
pnpm test
pnpm lint
pnpm typecheck
```

`pnpm dev:v4`, `pnpm test:v4` and `pnpm typecheck:v4` do the same on Payload 4. They copy `src` and `dev` into `.v4`, together with the Payload 4 files in `dev-v4`, and install the beta there. Edit the originals, not `.v4`, and run the command again to pick up changes.

The demo stores its data in `dev/dev.db`. Delete that file to start over, or set `DATABASE_URL` to use Postgres or MongoDB.

To run the tests on another database, pass the URL of an empty one:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/multi_locale_test pnpm test
```

## License

MIT
