// Runs before `dev` and `test`: installs whatever is missing.
// Uses only Node's built-in modules, so it works before anything is installed.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

function installedVersion(name, folder) {
  for (const base of [join(root, folder), root]) {
    const manifest = join(base, 'node_modules', name, 'package.json')
    if (existsSync(manifest)) return readJson(manifest).version
  }
  return null
}

function somethingMissing() {
  return ['.', 'frontend'].some((folder) => {
    const { dependencies = {}, devDependencies = {} } = readJson(join(root, folder, 'package.json'))
    return Object.entries({ ...dependencies, ...devDependencies }).some(
      // An alias such as `npm:typescript@7.1.2` installs as version 7.1.2
      ([name, version]) => installedVersion(name, folder) !== version.split('@').at(-1),
    )
  })
}

function run(command, args, help) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.error || result.status !== 0) {
    console.error(help)
    process.exit(1)
  }
}

if (somethingMissing()) {
  console.log('Installing the frontend libraries...')
  // npm sets npm_execpath; running it with Node avoids needing a shell on Windows
  const npm = process.env.npm_execpath
  const args = ['install', '--no-audit', '--no-fund']
  const help = 'Could not install the frontend libraries. The first start needs the internet.'
  if (npm) run(process.execPath, [npm, ...args], help)
  else run('npm', args, help)
}

run(
  'uv',
  ['sync', '--quiet'],
  'Could not set up the backend. Check that uv is installed (https://docs.astral.sh/uv/). The first start needs the internet.',
)
