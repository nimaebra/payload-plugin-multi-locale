import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { loadEnv } from 'payload/node'
import { fileURLToPath } from 'url'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default defineConfig(() => {
  loadEnv(path.resolve(dirname, './dev'))

  return {
    plugins: [
      tsconfigPaths({
        ignoreConfigErrors: true,
      }),
    ],
    test: {
      env: {
        // The tests need an empty database.
        DATABASE_URL:
          process.env.TEST_DATABASE_URL ||
          `file:${path.join(mkdtempSync(path.join(tmpdir(), 'multi-locale-')), 'test.db')}`,
      },
      environment: 'node',
      // The files share one database.
      fileParallelism: false,
      coverage: { include: ['src/**/*.ts'], exclude: ['src/**/*.d.ts', 'src/types.ts'] },
      include: ['dev/**/*.spec.ts'],
      hookTimeout: 30_000,
      testTimeout: 30_000,
    },
  }
})
