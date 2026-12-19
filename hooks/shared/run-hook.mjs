// What both hooks share. A hook never breaks the work: each unexpected error ends in silence.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PLUGIN_NAME, RECORD } from '../../scripts/shared/plugin.mjs'
import { isFile, readJson } from '../../scripts/shared/files.mjs'
import { projectRoot } from '../../scripts/shared/git.mjs'

export const input = () => JSON.parse(readFileSync(0, 'utf8'))

/** The root of a project that uses the template of this plugin, or null. */
export function ownProject(dir) {
  const root = projectRoot(dir)
  const record = path.join(root, RECORD)
  return isFile(record) && readJson(record).plugin === PLUGIN_NAME ? root : null
}

export const answer = (event, fields) => console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event, ...fields } }))

export function run(hook) {
  try {
    hook(input())
  } catch {
    // Silence: the commit and the session go on.
  }
}
