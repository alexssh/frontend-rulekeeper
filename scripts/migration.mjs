#!/usr/bin/env node
// The backup of a migration, and the check that nothing is lost.
//
// Usage: node migration.mjs <command> [--root <folder>]
//
//   hide      hides the plan and the backup from git, with .git/info/exclude
//   backup    copies the documents for agents into .project-migration-backup. Never writes over a backup
//   compare   shows what the backup has and the project doesn't. Changes nothing
//
// Exit code: 0 done, 1 a person must decide, 2 the arguments or the files are wrong.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { BACKUP } from './shared/plugin.mjs'
import { hash, isFile, read, readJson, slash, walk } from './shared/files.mjs'
import { git, projectRoot } from './shared/git.mjs'
import { fail, parseArgs, start } from './shared/command-line.mjs'

const PLAN = '.project-migration.md'
const DONE = `${BACKUP}/.complete`
const SETTINGS = ['.claude/settings.json', '.claude/settings.local.json']
const DOCUMENT = /(^|\/)(CLAUDE|CLAUDE\.local|AGENTS)\.md$/

function hide(root) {
  const found = git(root, 'rev-parse', '--git-path', 'info/exclude')
  if (!found.ok) return console.log('No repository, nothing to hide')
  const file = path.resolve(root, found.out.trim())
  const text = existsSync(file) ? readFileSync(file, 'utf8') : ''
  const missing = [PLAN, BACKUP].filter((name) => !text.split(/\r?\n/).includes(name))
  if (missing.length) {
    mkdirSync(path.dirname(file), { recursive: true })
    appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`)
  }
  console.log(`Hidden from git: ${PLAN}, ${BACKUP}`)
}

/**
 * Copies a folder with the content of its links, because a copied link is no backup of the file behind it.
 * Gives the links that it can't copy: a link that opens nothing, or a folder that holds itself.
 */
function copyFolder(from, to, skip, parents = []) {
  const real = realpathSync(from)
  if (parents.includes(real)) return [from]
  const left = []
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    const file = path.join(from, name)
    if (skip(file)) continue
    if (!existsSync(file)) left.push(file)
    else if (statSync(file).isDirectory()) left.push(...copyFolder(file, path.join(to, name), skip, [...parents, real]))
    else if (statSync(file).isFile()) copyFileSync(file, path.join(to, name))
  }
  return left
}

function backup(root) {
  if (existsSync(path.join(root, BACKUP))) {
    if (isFile(path.join(root, DONE))) return console.log(`${BACKUP} is complete from an earlier run. It stays as it is`)
    console.error(`${BACKUP} is from a run that stopped in the middle. Nothing changed. Ask the user what to do with it`)
    process.exit(1)
  }
  const documents = walk(root, '.', (dir) => /(^|\/)\.claude$/.test(dir)).filter((file) => DOCUMENT.test(file))
  mkdirSync(path.join(root, BACKUP))
  for (const file of documents) {
    const target = path.join(root, BACKUP, file)
    mkdirSync(path.dirname(target), { recursive: true })
    copyFileSync(path.join(root, file), target)
  }
  const own = path.join(root, '.claude')
  const skip = new Set([path.join(own, 'worktrees'), path.join(root, BACKUP)])
  const left = existsSync(own) ? copyFolder(own, path.join(root, BACKUP, '.claude'), (file) => skip.has(file) || /^(node_modules|\.git)$/.test(path.basename(file))) : []
  writeFileSync(path.join(root, DONE), '')
  console.log(`${BACKUP}: ${documents.length} documents${existsSync(own) ? ' and .claude' : ''}`)
  if (left.length) console.log(`Links that the backup can't have, because they open nothing or their own folder:\n${left.map((file) => `- ${slash(path.relative(root, file))}`).join('\n')}`)
}

/** Each key and each item of `old` that `now` doesn't have. */
function missingValues(old, now, at = '') {
  if (Array.isArray(old)) {
    const items = Array.isArray(now) ? now.map((item) => JSON.stringify(item)) : []
    return old.filter((item) => !items.includes(JSON.stringify(item))).map((item) => `${at}: ${JSON.stringify(item)}`)
  }
  if (old && typeof old === 'object') return Object.keys(old).flatMap((key) => missingValues(old[key], now?.[key], at ? `${at}.${key}` : key))
  return old === now ? [] : [`${at}: ${JSON.stringify(old)}, now ${JSON.stringify(now)}`]
}

function compare(root) {
  if (!isFile(path.join(root, DONE))) fail(`No complete backup in ${BACKUP}`)
  const from = path.join(root, BACKUP)
  const old = walk(from).filter((file) => file !== '.complete')
  const worktrees = (dir) => dir === '.claude/worktrees'
  const now = existsSync(path.join(root, '.claude')) ? walk(root, '.claude', worktrees) : []

  const isSkill = (file) => file.startsWith('.claude/skills/')
  const places = new Set([...now.filter((file) => file.endsWith('.md')), 'CLAUDE.md', ...old.filter((file) => file.endsWith('.md'))])
  const text = [...places].filter((file) => isFile(path.join(root, file))).map((file) => read(path.join(root, file))).join('\n')
  const seen = new Set()
  let lost = 0
  console.log('Old lines that no new document has:')
  for (const file of old.filter((name) => name.endsWith('.md') && !isSkill(name))) {
    read(path.join(from, file)).split('\n').forEach((raw, i) => {
      const line = raw.trim()
      if (!line || seen.has(line)) return
      seen.add(line)
      if (text.includes(line)) return
      lost++
      console.log(`- ${file}:${i + 1} ${line}`)
    })
  }
  console.log(`${seen.size} old lines compared, ${lost} not found`)

  const gone = old.filter((file) => !existsSync(path.join(root, file)))
  console.log(`\nFiles that only the backup has:\n${gone.map((file) => `- ${file}`).join('\n') || '- none'}`)

  const changed = old.filter((file) => (!file.endsWith('.md') || isSkill(file)) && !gone.includes(file) && hash(path.join(from, file)) !== hash(path.join(root, file)))
  console.log(`\nOther files that differ:\n${changed.map((file) => `- ${file}`).join('\n') || '- none'}`)

  const values = []
  for (const file of SETTINGS.filter((name) => changed.includes(name))) {
    try {
      values.push(...missingValues(readJson(path.join(from, file)), readJson(path.join(root, file))).map((value) => `${file} ${value}`))
    } catch (error) {
      values.push(`${file}: compare it by hand. ${error.message}`)
    }
  }
  console.log(`\nSettings that the project lost or changed:\n${values.map((value) => `- ${value}`).join('\n') || '- none'}`)
  if (lost || gone.length || values.length || changed.some((file) => !SETTINGS.includes(file))) process.exitCode = 1
}

function main() {
  const options = parseArgs(process.argv.slice(2))
  const root = options.root ? path.resolve(options.root[0]) : projectRoot(process.cwd())
  const commands = { hide, backup, compare }
  const command = commands[options._[0]]
  if (!command) fail(`Usage: node migration.mjs ${Object.keys(commands).join(' | ')} [--root <folder>]`)
  if (!existsSync(root)) fail(`No folder ${root}`)
  console.log(`Project: ${root}`)
  command(root)
}

start(import.meta.url, main)
