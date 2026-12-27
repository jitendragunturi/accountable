// Resetting the test database, and running a second copy of the app that a test can stop
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { env, root } from './env.ts'

/** Puts the sample data back, or with `--empty` leaves no records */
export function reset(options: string[] = [], database = env.ACCOUNTABLE_DB) {
  execFileSync('uv', ['run', 'python', '-m', 'backend.seed', '--yes', ...options], {
    cwd: root,
    env: { ...process.env, ...env, ACCOUNTABLE_DB: database },
    stdio: 'pipe',
  })
}

export function startApp(settings: Record<string, string>): Promise<ChildProcess> {
  const app = spawn(process.execPath, ['scripts/dev.mjs'], {
    cwd: root,
    env: { ...process.env, ...env, ...settings },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return new Promise((resolve, reject) => {
    let output = ''
    const read = (chunk: Buffer) => {
      output += chunk
      if (output.includes('Accountable is running')) resolve(app)
    }
    app.stdout!.on('data', read)
    app.stderr!.on('data', read)
    app.once('exit', () => reject(new Error(`The app did not start:\n${output}`)))
  })
}

export function stopApp(app: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (app.exitCode !== null || app.signalCode !== null) return resolve()
    app.once('exit', () => resolve())
    // Windows has no signals to catch, so the whole process tree is ended
    if (process.platform === 'win32')
      execFileSync('taskkill', ['/pid', String(app.pid), '/T', '/F'])
    else app.kill('SIGTERM')
  })
}

/** Fills the test database to the spec's full size */
export function fillFullSize() {
  execFileSync('uv', ['run', 'python', '-m', 'e2e.full_size'], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'pipe',
  })
}
