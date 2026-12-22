// What a hook already said in a session. A small file in the temporary folder of the system.
import { createHash } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readJson } from '../../scripts/shared/files.mjs'

/** The memory of one hook in one session. A broken file counts as empty. */
export function openMemory(name, session, root) {
  const key = createHash('sha1').update(`${name}\n${session}\n${root}`).digest('hex').slice(0, 16)
  const file = path.join(tmpdir(), `frontend-rulekeeper-${key}.json`)
  let memory = {}
  try {
    if (existsSync(file)) memory = readJson(file)
  } catch {}
  const known = Array.isArray(memory.known) ? memory.known : []
  return { known, stops: Number(memory.stops) || 0, save: (next) => writeFileSync(file, JSON.stringify(next)) }
}
