# Contributing

Thanks for helping. For anything bigger than a small fix, please open an issue first so we can agree on the approach.

## Setup

You need [Node.js](https://nodejs.org) 24.22.3 or later and [pnpm](https://pnpm.io) 11.

```bash
git clone https://github.com/nimaebra/payload-plugin-multi-locale.git
cd payload-plugin-multi-locale
pnpm install
pnpm dev
```

The demo runs at http://localhost:3000/admin and signs you in automatically. Its data is in `dev/dev.db`. Delete that file to start over, or set `DATABASE_URL` to use Postgres or MongoDB.

## Where things are

| Folder           | What it holds                                                |
| ---------------- | ------------------------------------------------------------ |
| `src/index.ts`   | The plugin: adds the tab and the save endpoint to the config |
| `src/endpoints`  | Saves several languages together                             |
| `src/lib`        | Finds localized fields and builds the update                 |
| `src/components` | The Translations tab                                         |
| `src/exports`    | One entry each for Payload 3 and 4                           |
| `dev`            | Demo project, unit tests and API tests                       |
| `dev-v4`         | The demo files that differ on Payload 4                      |
| `e2e`            | Browser tests                                                |

## Checks

| Command              | What it does                                          |
| -------------------- | ----------------------------------------------------- |
| `pnpm check`         | Formatting, lint, types and tests                     |
| `pnpm test`          | Unit and API tests on a temporary SQLite database     |
| `pnpm test:coverage` | The same, with a coverage report                      |
| `pnpm test:e2e`      | Browser tests                                         |
| `pnpm check:package` | Builds the package and checks what would be published |

The browser tests need Chromium once: `pnpm exec playwright install chromium`.

To test on another database, pass the URL of an **empty** one:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/multi_locale_test pnpm test
```

### Payload 4

`pnpm dev:v4`, `pnpm test:v4`, `pnpm test:e2e:v4` and `pnpm typecheck:v4` do the same on Payload 4. They copy the project into `.v4` and install the beta there. Edit the originals, not `.v4`, and run the command again to pick up changes.

## Commits and pull requests

Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org), because they decide the next version number and fill the changelog:

| Start with                            | Example                              | Release |
| ------------------------------------- | ------------------------------------ | ------- |
| `fix:`                                | `fix: keep text typed during a save` | Patch   |
| `feat:`                               | `feat: support select fields`        | Minor   |
| `feat!:` or a `BREAKING CHANGE:` note | `feat!: drop Payload 3`              | Major   |
| `docs:`, `test:`, `chore:`, `ci:`     | `docs: explain transactions`         | None    |

Git hooks format and lint the files you commit, check the message, and run the types and tests before a push.

Please add a test for every bug fix and feature, and update the README if behavior changes.

## Releases

Releases are automatic, for maintainers:

1. Merging a `fix:` or `feat:` to `main` opens or updates a release pull request with the next version and its changelog.
2. Merging that pull request creates the GitHub release and publishes to npm.

Don't run `npm publish` by hand. It ignores the `exports` in `publishConfig`, so the package would point to files that aren't in it. If you ever have to publish by hand, use `pnpm publish`.
