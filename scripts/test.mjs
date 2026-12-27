// `npm test`: every test suite, and the frontend type check
import { backendTests, endToEndTests, frontendTests, frontendTypes, runSteps } from './run.mjs'

runSteps([backendTests, frontendTypes, frontendTests, endToEndTests])
