// Starts the backend and the frontend together, and stops them together.
import { spawn } from 'node:child_process'
import net from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const host = '127.0.0.1'
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)

const python =
  process.platform === 'win32'
    ? join(root, '.venv', 'Scripts', 'python.exe')
    : join(root, '.venv', 'bin', 'python')

function answers(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, host, () => server.close(() => resolve(true)))
  })
}

for (const port of [apiPort, webPort]) {
  if ((await answers(port)) || !(await canListen(port))) {
    console.error(`Port ${port} is already in use. Stop the program using it, then try again.`)
    process.exit(1)
  }
}

const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  const running = children.filter((child) => child.exitCode === null && child.signalCode === null)
  let left = running.length
  if (left === 0) process.exit(code)
  for (const child of running) {
    child.once('exit', () => {
      left -= 1
      if (left === 0) process.exit(code)
    })
    child.kill()
  }
  setTimeout(() => {
    for (const child of running) child.kill('SIGKILL')
    process.exit(code)
  }, 5000).unref()
}

function start(command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit', env: process.env })
  child.on('error', (error) => {
    console.error(`Could not start ${command}: ${error.message}`)
    stop(1)
  })
  child.on('exit', () => stop(1))
  children.push(child)
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0))

async function waitFor(port) {
  for (let attempt = 0; attempt < 300 && !stopping; attempt += 1) {
    if (await answers(port)) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  if (stopping) return
  console.error('Accountable did not start within 30 seconds.')
  stop(1)
}

start(
  python,
  [
    '-m',
    'uvicorn',
    '--factory',
    'backend.main:create_app',
    '--host',
    host,
    '--port',
    String(apiPort),
    '--log-level',
    'warning',
  ],
  root,
)
// The frontend starts once the backend answers, so no early request fails
await waitFor(apiPort)
if (!stopping) {
  start(
    process.execPath,
    [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--logLevel', 'warn'],
    join(root, 'frontend'),
  )
  await waitFor(webPort)
}
if (!stopping) {
  console.log(`Accountable is running at http://${host}:${webPort}`)
  console.log('Press Ctrl+C to stop.')
}
