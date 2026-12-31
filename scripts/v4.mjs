// Runs a package script against Payload 4, in a copy of the project: node scripts/v4.mjs <script> [args]
// A copy is needed because the plugin must resolve `payload` to one version at a time.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const target = path.join(root, '.v4')
const [script, ...args] = process.argv.slice(2)

const run = (...command) => {
  const { status } = spawnSync('pnpm', command, { cwd: target, stdio: 'inherit' })

  if (status !== 0) {
    process.exit(status ?? 1)
  }
}

const readJSON = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))

if (!script) {
  console.error('Usage: pnpm v4 <script>')
  process.exit(1)
}

mkdirSync(path.join(target, 'dev'), { recursive: true })

// Clear only the copied source, so that node_modules, the demo database and the lockfile stay.
rmSync(path.join(target, 'src'), { force: true, recursive: true })
rmSync(path.join(target, 'dev/app'), { force: true, recursive: true })

for (const file of [
  '.swcrc',
  'e2e',
  'eslint.config.ts',
  'playwright.config.ts',
  'pnpm-workspace.yaml',
  'src',
  'tsconfig.json',
  'tsconfig.tools.json',
  'vitest.config.ts',
]) {
  cpSync(path.join(root, file), path.join(target, file), { recursive: true })
}

const skipped = ['.next', 'app', 'next-env.d.ts', 'payload-types.ts']

cpSync(path.join(root, 'dev'), path.join(target, 'dev'), {
  filter: (source) => {
    const name = path.relative(path.join(root, 'dev'), source)

    return !skipped.includes(name) && !/\.(?:db.*|tsbuildinfo)$/.test(name)
  },
  recursive: true,
})
cpSync(path.join(root, 'dev-v4/app'), path.join(target, 'dev/app'), { recursive: true })

const packageJSON = readJSON('package.json')

Object.assign(packageJSON.devDependencies, readJSON('dev-v4/dependencies.json'))
delete packageJSON.peerDependencies
// Sets up Git hooks, which belong to the original.
delete packageJSON.scripts.prepare
delete packageJSON.peerDependenciesMeta

writeFileSync(path.join(target, 'package.json'), `${JSON.stringify(packageJSON, null, 2)}\n`)

run('install', '--no-frozen-lockfile')
run('dev:generate-types')
run(script, ...args)
