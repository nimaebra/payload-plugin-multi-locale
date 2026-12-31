// @ts-expect-error It comes without types.
import payloadEsLintConfig from '@payloadcms/eslint-config'

const defaultESLintIgnores = [
  '**/.temp',
  '**/.*', // ignore all dotfiles
  '**/.git',
  '**/.hg',
  '**/.pnp.*',
  '**/.svn',
  '**/tsconfig.tsbuildinfo',
  '**/README.md',
  '*.config.ts',
  '**/payload-types.ts',
  '**/dist/',
  '**/.yarn/',
  '**/build/',
  '**/coverage/',
  '**/playwright-report/',
  '**/test-results/',
  '**/node_modules/',
  '**/temp/',
]

export default [
  // The template lists these but never applies them.
  {
    ignores: [
      ...defaultESLintIgnores,
      '**/importMap.js',
      '.v4/**',
      'dev-v4/**',
      'scripts/**',
      '**/next-env.d.ts',
    ],
  },
  ...payloadEsLintConfig,
  {
    rules: {
      'no-restricted-exports': 'off',
    },
  },
  {
    languageOptions: {
      parserOptions: {
        sourceType: 'module',
        ecmaVersion: 'latest',
        projectService: {
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 40,
          allowDefaultProject: ['scripts/*.ts', '*.js', '*.mjs', '*.spec.ts', '*.d.ts'],
        },
        // projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]
