// Runs before each shell command, and acts only on `git commit` in a project with the template of this plugin.
//
// - A broken rule file stops the commit, one time for each problem and three times at most in a session. The next try
//   goes through, so the agent can't get into a loop when the user wants the commit as it is.
// - A new file that usually has secrets gives the decision to the user, each time: a commit goes to the remote at once.
// - New code that no rule file names gives a reminder, one time in a session. It never stops the commit.
import { existsSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readJson } from '../scripts/shared/files.mjs'
import { git } from '../scripts/shared/git.mjs'
import { changedFiles, checkRules, globToRegExp, rulesFor } from '../scripts/rules-check.mjs'
import { gitCommands } from './shared/git-command.mjs'
import { answer, ownProject, run } from './shared/run-hook.mjs'

const MAX_STOPS = 3
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|s?css|less|html)$/
const TEST = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec|stories)\./
const SECRET = /(^|\/)(\.env(\.[\w.-]+)?|[^/]+\.(pem|key|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519))$/
const EXAMPLE = /[.-](example|sample|template|dist)$/

/** What the session knows already. A broken file counts as empty. */
function openMemory(session, root) {
  const key = createHash('sha1').update(`${session}\n${root}`).digest('hex').slice(0, 16)
  const file = path.join(tmpdir(), `frontend-rulekeeper-${key}.json`)
  let memory = {}
  try {
    if (existsSync(file)) memory = readJson(file)
  } catch {}
  const known = Array.isArray(memory.known) ? memory.known : []
  return { known, stops: Number(memory.stops) || 0, save: (next) => writeFileSync(file, JSON.stringify(next)) }
}

run(({ tool_input: { command = '' } = {}, cwd, session_id: session = '' }) => {
  const [commit] = gitCommands(command, 'commit', cwd)
  if (!commit) return
  const root = ownProject(commit.folder)
  if (!root) return

  const { changed, added, deleted, first } = changedFiles(root, 'HEAD')
  const { problems, rules } = checkRules(root)
  const broken = problems.filter(({ level, type, file, target }) => {
    if (level !== 'error') return false
    if (changed.includes(file)) return true
    if (type === 'glob') return deleted.some((name) => globToRegExp(target)?.test(name))
    return type === 'index' ? changed.includes(target) || deleted.includes(target) : deleted.includes(target)
  })

  const memory = openMemory(session, root)
  const list = broken.map((problem) => `- ${problem.file}:${problem.line} ${problem.message}`).join('\n')
  // Without the line: the same problem on another line is not a new one.
  const keys = broken.map(({ file, type, target, message }) => `${type} ${file} ${target ?? message}`)
  if (keys.some((key) => !memory.known.includes(key)) && memory.stops < MAX_STOPS) {
    memory.save({ known: [...new Set([...memory.known, ...keys])], stops: memory.stops + 1 })
    return answer('PreToolUse', {
      permissionDecision: 'deny',
      permissionDecisionReason: `frontend-rulekeeper: the files of this project have broken rules after this change:\n${list}\nFix them in the same commit by the skill frontend-rulekeeper:project-write-rules. When the user wants the commit as it is, run the same command again: it goes through.`,
    })
  }
  const context = broken.length ? `frontend-rulekeeper: the commit goes through with broken rules. Name them in the report:\n${list}` : undefined

  const staged = new Set(git(root, 'diff', '--cached', '--name-only', '--relative', '-z').out.split('\0'))
  const addsAll = gitCommands(command, 'add', cwd).length > 0
  const secrets = added.filter((file) => SECRET.test(file) && !EXAMPLE.test(file) && (addsAll || staged.has(file)))
  if (secrets.length) {
    return answer('PreToolUse', {
      permissionDecision: 'ask',
      permissionDecisionReason: `frontend-rulekeeper: these new files usually have secrets, and the commit can take them:\n${secrets.map((file) => `- ${file}`).join('\n')}\nSay no, and add them to .gitignore, when they have a password, a key or a token.`,
      additionalContext: context,
    })
  }
  if (context) return answer('PreToolUse', { additionalContext: context })

  if (first || changed.some((file) => file.startsWith('.claude/rules/')) || memory.known.includes('reminder')) return
  const bare = rulesFor(rules, added).uncovered.filter((file) => CODE.test(file) && !TEST.test(file) && file.includes('/'))
  if (!bare.length) return
  memory.save({ known: [...memory.known, 'reminder'], stops: memory.stops })
  const names = bare.slice(0, 10).map((file) => `- ${file}`).join('\n')
  answer('PreToolUse', {
    additionalContext: `frontend-rulekeeper: no rule file names these new files:\n${names}${bare.length > 10 ? `\n- and ${bare.length - 10} more` : ''}\nWhen they belong to a feature with a rule file, add them to its \`paths\`. When the change made a decision that the code does not show, write it by \`Rules during the work\` of knowledge.md. In each other case do nothing.`,
  })
})
