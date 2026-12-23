// `npm test`: runs every suite, even after one fails, and fails if any of them did.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const suites = [
  ['Backend unit tests', ['run', 'test:backend']],
  ['Frontend type check', ['run', 'typecheck', '-w', 'frontend']],
  ['Frontend unit tests', ['run', 'test', '-w', 'frontend']],
  ['End-to-end tests', ['run', 'test:e2e']],
]

// npm sets npm_execpath; running it with Node avoids needing a shell on Windows
const npm = process.env.npm_execpath
if (!npm) {
  console.error('Run this with: npm test')
  process.exit(1)
}

const results = suites.map(([name, args]) => {
  const run = spawnSync(process.execPath, [npm, ...args], { cwd: root, stdio: 'inherit' })
  // Stopped by hand, so don't carry on to the next one
  if (run.signal) process.exit(1)
  return [name, run.status === 0]
})

console.log('\nResults')
for (const [name, passed] of results) console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name}`)
process.exit(results.every(([, passed]) => passed) ? 0 : 1)
