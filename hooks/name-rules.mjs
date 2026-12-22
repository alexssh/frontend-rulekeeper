// Runs before each shell command, and names the rule files whose `paths` match a file of the command.
//
// Claude Code loads these rules when Claude uses its file tools, or shows one file with `cat`. A change with `sed -i`, a script
// or a search doesn't load them. The hook names each rule file one time in a session, and it never stops a command.
// It gives only the names: the texts can be long, and Claude can have them already.
import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { isFile, read, slash, walk } from '../scripts/shared/files.mjs'
import { globToRegExp, parseRule } from '../scripts/rules-check.mjs'
import { folderAt } from './shared/git-command.mjs'
import { openMemory } from './shared/memory.mjs'
import { answer, ownProject, run } from './shared/run-hook.mjs'

const RULES = '.claude/rules'
// A quoted text can have a space or a bracket. A script in the command names its files in quotes too.
const FILE = /"([^"\n]+)"|'([^'\n]+)'|([^\s"'`;&|<>=,:]+)/g
const MAX_FILES = 200

/** The files of the project that the command names, from the root of the project. */
function filesOf(command, cwd, root) {
  const found = new Set()
  const take = (text, index) => {
    if (found.size >= MAX_FILES || !/[./]/.test(text) || text.length > 500) return
    // A script often names a file from the root, also after `cd`.
    for (const folder of [folderAt(command, index, cwd), root]) {
      const full = path.resolve(folder, text)
      if (!isFile(full)) continue
      const file = slash(path.relative(root, realpathSync(full)))
      if (!file.startsWith('..')) return found.add(file)
    }
  }
  for (const match of command.matchAll(FILE)) {
    const quoted = match[1] ?? match[2]
    take(quoted ?? match[3], match.index)
    // The quotes can hold a whole script.
    if (quoted) for (const [word] of quoted.matchAll(/[^\s"'`;&|<>=,:()]+/g)) take(word, match.index)
  }
  return [...found]
}

run(({ tool_input: { command = '' } = {}, cwd, session_id: session = '', agent_id: agent = '' }) => {
  const root = ownProject(cwd)
  if (!root || !existsSync(path.join(root, RULES))) return
  const files = filesOf(command, cwd, root)
  if (!files.length) return

  // An agent has its own context, so it has its own memory.
  const memory = openMemory('rules', `${session}${agent}`, root)
  // The command itself shows these rules.
  const shown = files.filter((file) => file.startsWith(`${RULES}/`))
  const rules = walk(root, RULES)
    .filter((file) => file.endsWith('.md') && !shown.includes(file) && !memory.known.includes(file))
    .filter((file) => {
      const globs = (parseRule(read(path.join(root, file))).paths ?? []).map(globToRegExp)
      return files.some((name) => globs.some((glob) => glob?.test(name)))
    })
  if (!rules.length && shown.every((file) => memory.known.includes(file))) return
  memory.save({ known: [...new Set([...memory.known, ...shown, ...rules])] })
  if (!rules.length) return
  answer('PreToolUse', {
    additionalContext: `frontend-rulekeeper: these rule files apply to the files of this command:\n${rules.sort().map((file) => `- ${file}`).join('\n')}\nBefore you change or review these files, read each one that is not in your context yet.`,
  })
})
