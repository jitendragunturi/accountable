import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import a11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores([
    '**/node_modules/',
    '**/coverage/',
    'test-results/',
    'playwright-report/',
    '.venv/',
    '.claude/',
    'assets/',
    'course/',
    'docs/',
  ]),
  js.configs.recommended,
  { files: ['**/*.{ts,tsx}'], extends: [tseslint.configs.recommended] },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, a11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
  { rules: { complexity: ['error', 15] } },
)
