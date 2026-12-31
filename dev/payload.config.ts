import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { multiLocalePlugin } from 'payload-plugin-multi-locale'
import { fileURLToPath } from 'url'

import { Glossary, Pages, Recipes, Tags } from './collections.js'
import { Announcement, Header } from './globals.js'
import { testEmailAdapter } from './helpers/testEmailAdapter.js'
import { seed } from './seed.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

if (!process.env.ROOT_DIR) {
  process.env.ROOT_DIR = dirname
}

const getDatabaseAdapter = (url: string) => {
  if (url.startsWith('postgres')) {
    return postgresAdapter({ pool: { connectionString: url } })
  }

  if (url.startsWith('mongodb')) {
    // Creates the collections first, so the seed doesn't write while MongoDB is still creating them.
    return mongooseAdapter({ ensureIndexes: true, url })
  }

  // SQLite only uses transactions when `transactionOptions` is set.
  return sqliteAdapter({ client: { url }, transactionOptions: {} })
}

export default buildConfig({
  admin: {
    // Signs in every request, so tests need it off to check access.
    autoLogin:
      process.env.NODE_ENV === 'test' ? false : { email: 'dev@payloadcms.com', password: 'test' },
    importMap: { baseDir: dirname },
  },
  collections: [Pages, Tags, Recipes, Glossary],
  db: getDatabaseAdapter(process.env.DATABASE_URL || `file:${path.resolve(dirname, 'dev.db')}`),
  editor: lexicalEditor(),
  email: testEmailAdapter,
  globals: [Header, Announcement],
  localization: {
    defaultLocale: 'en',
    fallback: true,
    locales: [
      { code: 'en', label: 'English' },
      { code: 'de', label: 'German' },
      { code: 'fr', label: 'French' },
      { code: 'fa', label: 'Persian', rtl: true },
    ],
  },
  onInit: seed,
  plugins: [multiLocalePlugin()],
  secret: process.env.PAYLOAD_SECRET || 'test-secret_key',
  typescript: {
    // Payload runs this in the background, where its CLI can't find a config outside the project
    // root and never exits. Run `pnpm generate:types` instead.
    autoGenerate: false,
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
