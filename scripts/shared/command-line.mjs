// The arguments, the errors and the start of a script.
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Reads `--name value`, `--name` and the other arguments. */
export function parseArgs(args, flags = []) {
  const options = { _: [] }
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) options._.push(args[i])
    else if (flags.includes(args[i].slice(2))) options[args[i].slice(2)] = true
    else {
      const name = args[i].slice(2)
      if (i + 1 >= args.length) fail(`--${name} needs a value`)
      options[name] = [...(options[name] ?? []), args[++i]]
    }
  }
  return options
}

export function fail(message, code = 2) {
  console.error(message)
  process.exit(code)
}

/** Runs `main` when node starts this module, not when another module imports it. A wrong file gives one line, not a stack. */
export async function start(url, main) {
  if (!process.argv[1] || realpathSync(process.argv[1]) !== realpathSync(fileURLToPath(url))) return
  try {
    await main()
  } catch (error) {
    fail(error.name === 'Error' ? error.message : error.stack)
  }
}
