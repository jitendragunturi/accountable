// Claude Code Stop hook: runs the quick checks when a turn ends, and sends a failure back once
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REPORT_LENGTH = 8000

/** The output of the steps that failed, or the end of everything if none is named */
function failureReport(output) {
  const failed = [...output.matchAll(/^ {2}FAILED {2}(.+)$/gm)].map((match) => match[1])
  const details = output
    .split('\n== ')
    .filter((section) => failed.includes(section.split('\n')[0]))
    .map((section) => section.slice(-REPORT_LENGTH / failed.length))
  const names = failed.length ? ` (${failed.join(', ')})` : ''
  const shown = details.join('\n== ') || output.slice(-REPORT_LENGTH)
  return `npm run check:quick failed${names}. Fix this before finishing.\n\n${shown}`
}

const { stop_hook_active: alreadyBlocked } = JSON.parse(readFileSync(0, 'utf8'))
// The turn is only still going because this hook blocked it, so let it end
if (alreadyBlocked) process.exit(0)

const check = spawnSync('npm run check:quick 2>&1', {
  cwd: root,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, NO_COLOR: '1' },
})
if (check.status === 0) process.exit(0)
console.error(failureReport(check.stdout))
process.exit(2)
