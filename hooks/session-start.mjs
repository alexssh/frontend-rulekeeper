// Tells Claude when the shared rules of the project and the plugin have different versions. Silent in each other case.
import { status } from '../scripts/template.mjs'
import { openMemory } from './shared/memory.mjs'
import { answer, ownProject, run } from './shared/run-hook.mjs'

// What the author of the plugin changed. A file that only the user changed is not news.
const NEWS = new Set(['added', 'name taken', 'removed', 'removed, you changed it', 'author changed it', 'both changed it'])

run(({ cwd, source, session_id: session = '' }) => {
  const root = ownProject(cwd)
  if (!root) return
  // The summary of a long session drops the rules with `paths`, so the hook `name-rules` names them again.
  if (source === 'compact') return openMemory('rules', session, root).save({ known: [] })
  const { from, to, newer, files } = status(root)
  if (newer) {
    return answer('SessionStart', {
      additionalContext: `The shared rules of this project are from version ${from} of frontend-rulekeeper, and the plugin on this computer has only ${to}. Tell the user one time to update the plugin. Do not change the shared rules.`,
    })
  }
  // The names come from a file of the project. Only a plain name goes into the context.
  const news = files.filter((item) => NEWS.has(item.case) && /^[\w.-]{1,64}\.md$/.test(item.file)).map((item) => item.file)
  if (!news.length) return
  answer('SessionStart', {
    additionalContext: `The shared rules of this project are from ${from ? `version ${from}` : 'an unknown version'} of frontend-rulekeeper, and the plugin has ${to}. Changed in the plugin: ${news.join(', ')}. Tell the user one time that the skill frontend-rulekeeper:project-update-shared brings the changes. Do not start it without a request.`,
  })
})
