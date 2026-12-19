// Runs before each shell command, and acts only on `git push` in a project with the template of this plugin.
//
// The `ask` rules of settings.json compare only the text of a command. This hook also knows the active branch,
// so it asks the user before a push to the main branch, a force push and a push that deletes a branch.
import { git } from '../scripts/shared/git.mjs'
import { gitCommands } from './shared/git-command.mjs'
import { answer, ownProject, run } from './shared/run-hook.mjs'

const VALUE = new Set(['-o', '--push-option', '--receive-pack', '--exec', '--repo'])

/** Why the user must decide about this push, or null. */
export function pushReason(args, active, main) {
  const words = []
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (VALUE.has(arg)) i++
    else if (/^--(force|mirror|delete|prune)/.test(arg) || /^-[a-z]*[fd]/.test(arg)) return `it has the option ${arg}`
    else if (/^--(all|branches)$/.test(arg)) return 'it pushes all branches, the main branch too'
    else if (!/^\d?>/.test(arg) && !arg.startsWith('-')) words.push(arg)
  }
  const refs = words.slice(1)
  for (const ref of refs.length ? refs : ['HEAD']) {
    if (ref.startsWith('+')) return `${ref} is a force push`
    if (/^:./.test(ref)) return `${ref} deletes a branch of the remote`
    const target = (ref.split(':')[1] ?? ref).replace(/^refs\/heads\//, '')
    const branch = /^(HEAD|@)$/.test(target) ? active : target
    if (main.includes(branch)) return `it changes the branch ${branch} of the remote`
  }
  return null
}

run(({ tool_input: { command = '' } = {}, cwd }) => {
  for (const { folder, args } of gitCommands(command, 'push', cwd)) {
    const root = ownProject(folder)
    if (!root || args.includes('--dry-run') || args.includes('-n')) continue
    const active = git(root, 'symbolic-ref', '--short', '-q', 'HEAD').out.trim()
    const remote = git(root, 'symbolic-ref', '--short', '-q', 'refs/remotes/origin/HEAD').out.trim().replace(/^origin\//, '')
    const reason = pushReason(args, active, ['main', 'master', remote].filter(Boolean))
    if (reason) return answer('PreToolUse', { permissionDecision: 'ask', permissionDecisionReason: `frontend-rulekeeper: look at this push, because ${reason}.` })
  }
})
