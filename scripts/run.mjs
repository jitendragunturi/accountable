// Runs npm scripts in turn, even after one fails, and fails if any of them did
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export const backendTests = ['Backend unit tests', ['test:backend']]
export const frontendTypes = ['Frontend type check', ['typecheck', '-w', 'frontend']]
export const frontendTests = ['Frontend unit tests', ['test', '-w', 'frontend']]
export const endToEndTests = ['End-to-end tests', ['test:e2e']]

export function runSteps(steps) {
  // npm sets npm_execpath; running it with Node avoids needing a shell on Windows
  const npm = process.env.npm_execpath
  if (!npm) {
    console.error('Run this through npm, such as: npm test')
    process.exit(1)
  }

  const results = steps.map(([name, script]) => {
    console.log(`\n== ${name}`)
    const run = spawnSync(process.execPath, [npm, 'run', ...script], {
      cwd: root,
      stdio: 'inherit',
    })
    // Stopped by hand, so don't carry on to the next one
    if (run.signal) process.exit(1)
    return [name, run.status === 0]
  })

  console.log('\nResults')
  for (const [name, passed] of results) console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name}`)
  process.exit(results.every(([, passed]) => passed) ? 0 : 1)
}
