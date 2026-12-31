import type { Configuration } from 'lint-staged'

const config: Configuration = {
  '*': 'prettier --write --ignore-unknown',
  '{src,dev,e2e}/**/*.{ts,tsx}': 'eslint --fix',
}

export default config
