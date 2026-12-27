// Claude Code PreToolUse hook: blocks any edit to a .env file
import { readFileSync, realpathSync } from 'node:fs'
import { basename } from 'node:path'

// `.env` named as a file in a shell command, though not `.env.example`
const ENV_IN_COMMAND = /(^|[\s"'`=/\\<>|;&(:])\.env($|[\s"'`<>|;&):,])/i

const isNamedEnv = (path) => basename(path).toLowerCase() === '.env'

/** Also true of a link that leads to a .env */
function pointsAtEnv(path) {
  if (isNamedEnv(path)) return true
  try {
    return isNamedEnv(realpathSync(path))
  } catch {
    return false
  }
}

// A shell command can change a file in too many ways to list, so naming .env is enough
function touchesEnv({ file_path: file, notebook_path: notebook, command }) {
  if (command !== undefined) return ENV_IN_COMMAND.test(command)
  return [file, notebook].some((path) => path && pointsAtEnv(path))
}

// Only exit code 2 blocks, so a failure here has to use it too
try {
  const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))
  if (!touchesEnv(input)) process.exit(0)
  console.error('Blocked: .env holds secrets and may not be edited. Ask the user to change it.')
} catch (error) {
  console.error(`Blocked: the .env check could not run: ${error.message}`)
}
process.exit(2)
