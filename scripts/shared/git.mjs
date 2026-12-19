// Asks git about a project: its root and its files. Works also in a folder without a repository.
import { spawnSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { isFile, walk } from './files.mjs'
import { RECORD } from './plugin.mjs'

export function git(root, ...args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })
  return { ok: result.status === 0, status: result.status, out: result.stdout ?? '', error: result.stderr ?? '' }
}

/** The root of the project: the nearest folder with the record of the template, or the root of the repository. */
export function projectRoot(dir) {
  const found = git(dir, 'rev-parse', '--show-toplevel')
  const start = realpathSync(dir)
  const top = found.ok ? path.resolve(found.out.trim()) : start
  for (let folder = start; folder !== top && folder !== path.dirname(folder); folder = path.dirname(folder)) {
    if (isFile(path.join(folder, RECORD))) return folder
  }
  return top
}

const skipWorktrees = (dir) => dir === '.claude/worktrees'

/** The files of the project that git doesn't ignore, and the files of `.claude`. */
export function projectFiles(root) {
  const listed = git(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard')
  if (!listed.ok) return walk(root, '.', skipWorktrees)
  const files = listed.out.split('\0').filter((file) => file && isFile(path.join(root, file)))
  const own = existsSync(path.join(root, '.claude')) ? walk(root, '.claude', skipWorktrees) : []
  return [...new Set([...files, ...own])].filter((file) => !file.startsWith('.claude/worktrees/')).sort()
}
