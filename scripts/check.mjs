// `npm run check`: formatting, linting, types, secrets and tests. `--quick` skips end-to-end tests
import { backendTests, endToEndTests, frontendTests, frontendTypes, runSteps } from './run.mjs'

const quick = process.argv.includes('--quick')

runSteps([
  ['Prettier', ['format:check:frontend']],
  ['ESLint', ['lint:frontend']],
  ['ruff format', ['format:check:backend']],
  ['ruff check', ['lint:backend']],
  frontendTypes,
  ['ty', ['typecheck:backend']],
  ['gitleaks', ['secrets']],
  backendTests,
  frontendTests,
  ...(quick ? [] : [endToEndTests]),
])
