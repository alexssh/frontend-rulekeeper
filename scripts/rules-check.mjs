#!/usr/bin/env node
// Checks what a script can decide about the rules of a project. Changes nothing.
//
// Usage: node rules-check.mjs [--root <folder>] [--json]
//        node rules-check.mjs --files <file> [--files <file>]   the rules that apply to these files
//        node rules-check.mjs --changed <base>                  the same for the diff from <base>, for example origin/main,
//                                                               with the mode and the groups of a review
//        node rules-check.mjs --changed HEAD                    the same for the changes without a commit
//
// Exit code: 0 without errors, 1 with errors, 2 when the arguments are wrong.
import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fromRoot, isFile, read, readJson, slash } from './shared/files.mjs'
import { git, projectFiles, projectRoot } from './shared/git.mjs'
import { fail, parseArgs, start } from './shared/command-line.mjs'

const RULES = '.claude/rules/'
export const INDEX = `${RULES}index.md`
const LISTS = [INDEX, `${RULES}exceptions.md`, `${RULES}gaps.md`]
const MAIN = ['.claude/CLAUDE.md', 'CLAUDE.md']

/** The lines of a rule file or another document of Claude. Above them, a split helps. */
export const MAX_LINES = 300

const unquote = (text) => text.trim().replace(/^(['"])(.*)\1$/, '$2')

/** Splits `a, {b,c}` at the commas outside the brackets. */
function splitList(text) {
  const parts = ['']
  let depth = 0
  for (const char of text) {
    if (char === '{' || char === '[') depth++
    if (char === '}' || char === ']') depth--
    if (char === ',' && depth === 0) parts.push('')
    else parts[parts.length - 1] += char
  }
  return parts.map(unquote).filter(Boolean)
}

/** Reads the frontmatter. `paths` is null when the file has none, so Claude loads it in each session. */
export function parseRule(text) {
  const head = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)
  const body = head ? text.slice(head[0].length) : text
  const offset = head ? head[0].split('\n').length - 1 : 0
  let paths = null
  const lines = head ? head[1].split('\n') : []
  const at = lines.findIndex((line) => /^paths\s*:/.test(line))
  if (at >= 0) {
    const value = lines[at].replace(/^paths\s*:/, '').replace(/\s+#.*$/, '').trim()
    if (value) paths = splitList(value.replace(/^\[(.*)\]$/, '$1'))
    else {
      paths = []
      for (const line of lines.slice(at + 1)) {
        const item = line.match(/^\s*-\s+(.*)$/)
        if (item) paths.push(unquote(item[1].replace(/\s+#.*$/, '')))
        else if (line.trim() && !line.trim().startsWith('#')) break
      }
    }
    if (paths.length === 0) paths = null
  }
  return { paths, body, offset }
}

/** A glob from the root of the project as a regular expression, or null when the glob is wrong. */
export function globToRegExp(glob) {
  let source = ''
  let depth = 0
  const text = glob.replace(/^\.?\//, '')
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '\\' && i + 1 < text.length) source += text[++i].replace(/[^\w]/g, '\\$&')
    else if (char === '*' && text[i + 1] === '*') {
      const folder = text[i + 2] === '/'
      source += folder ? '(?:[^/]+/)*' : '.*'
      i += folder ? 2 : 1
    } else if (char === '*') source += '[^/]*'
    else if (char === '?') source += '[^/]'
    else if (char === '{') (source += '(?:'), depth++
    else if (char === '}' && depth) (source += ')'), depth--
    else if (char === ',' && depth) source += '|'
    else if (char === '[' && text.indexOf(']', i + 2) > 0) {
      const end = text.indexOf(']', i + 2)
      source += `[${text.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`
      i = end
    } else source += char.replace(/[.+^$()|[\]{}\\]/g, '\\$&')
  }
  if (depth) return null
  try {
    return new RegExp(`^${source}$`)
  } catch {
    return null
  }
}

/** Keeps the line numbers, and removes code blocks, inline code and HTML comments: their links are examples. */
export function withoutCode(text, inline = true) {
  const blank = (part) => part.replace(/[^\n]/g, '')
  let result = text.replace(/^([ \t]*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\2[ \t]*$|(?![\s\S]))/gm, blank).replace(/<!--[\s\S]*?-->/g, blank)
  if (inline) result = result.replace(/(`+)[^\n]*?\1/g, '')
  return result
}

/** The anchors of the headings, in the form that GitHub gives them. */
function anchors(file) {
  const seen = new Map()
  const found = new Set()
  for (const [, title] of withoutCode(read(file), false).matchAll(/^#{1,6} +(.+?)[ #]*$/gm)) {
    const slug = title.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-')
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    found.add(count ? `${slug}-${count}` : slug)
  }
  return found
}

// npm starts these scripts by itself.
const LIFECYCLE = /^(preinstall|install|postinstall|prepare|prepublishOnly|prepack|postpack)$/

/** The scripts that a script runs, by the name or by a pattern: `npm run lint:docs`, `npm test`, `run-p lint:*`. */
function innerScripts(scripts, name) {
  const words = String(scripts[name]).split(/[\s"';&|()]+/)
  // `vite build` doesn't run the script `build`, so a name without a colon needs a package manager before it.
  const byName = (other) => words.some((word, i) => word === other && (other.includes(':') || /^(run|npm|pnpm|yarn|bun|run-p|run-s)$/.test(words[i - 1] ?? '')))
  return Object.keys(scripts).filter((other) => {
    const group = other.includes(':') ? other.split(':')[0] : null
    return other !== name && ((group && (words.includes(`${group}:*`) || words.includes(`${group}:**`))) || byName(other))
  })
}

/** The scripts of package.json that the section `Commands` doesn't have. A script that another one runs needs no line. */
export function openScripts(text, scripts) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^## Commands\s*$/.test(line))
  if (start < 0) return null
  const end = lines.findIndex((line, i) => i > start && /^##? /.test(line))
  const words = new Set(lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => !line.includes('TODO:')).flatMap((line) => line.split(/[\s`"'(),;]+/)))
  const known = new Set(Object.keys(scripts).filter((name) => words.has(name)))
  // A set also gives the items that the loop adds, so a script of a script is in it too.
  for (const name of known) for (const inner of innerScripts(scripts, name)) known.add(inner)
  const automatic = (name) => LIFECYCLE.test(name) || (/^(pre|post)/.test(name) && name.replace(/^(pre|post)/, '') in scripts)
  const open = Object.keys(scripts).filter((name) => !known.has(name) && !automatic(name))
  const inner = new Set(open.flatMap((name) => innerScripts(scripts, name).filter((other) => !innerScripts(scripts, other).includes(name))))
  return { line: start + 1, names: open.filter((name) => !inner.has(name)) }
}

/** The title and the first sentence of a rule file. */
export function ruleHeading(body) {
  const title = body.match(/^# +(.+?) *$/m)
  if (!title) return {}
  const rest = body.slice(title.index + title[0].length)
  const paragraph = rest.split(/\n\s*\n/).map((part) => part.trim()).find(Boolean) ?? ''
  const first = /^([#|>-]|```|\d+\.)/.test(paragraph) ? '' : paragraph.replace(/\n/g, ' ').match(/^.*?[.!?](?=\s|$)|^.*$/)?.[0]
  return { title: title[1], first: first || undefined }
}

const plain = (text) => text.replace(/[`*_]/g, '').replace(/\s+/g, ' ').trim()

/** The file, the title and the rest of a line of the index. */
function indexItem(line) {
  const item = line.match(/^\s*[-*] +\[([^\]]+)\]\(([^)#\s]+)[^)]*\)\s*(?:[:–—-]\s*)?(.*)$/)
  return item && !item[2].includes(':') ? { file: slash(path.normalize(path.join(RULES, item[2]))), title: item[1], rest: item[3] } : null
}

/**
 * The text of the index with a line for each rule file. Keeps each other line.
 * `changed` has the new, changed and removed lines, and `bare` the rule files without a title or a first sentence.
 */
export function indexLines(text, rules) {
  const own = rules.filter((rule) => !LISTS.includes(rule.file))
  const bare = own.filter((rule) => !rule.title || !rule.first).map((rule) => rule.file)
  const wanted = new Map(own.filter((rule) => rule.title && rule.first).map((rule) => [rule.file, rule]))
  const line = (rule) => `- [${rule.title}](${rule.file.slice(RULES.length)}): ${rule.first}`
  const changed = []
  const listed = new Set()
  const visible = withoutCode(text, false).split('\n')
  const lines = text.split('\n').flatMap((old, i) => {
    const item = visible[i] && indexItem(old)
    if (!item || !item.file.startsWith(RULES) || !item.file.endsWith('.md')) return [old]
    if (!rules.some((rule) => rule.file === item.file)) return changed.push(`removed: ${old.trim()}`), []
    listed.add(item.file)
    const rule = wanted.get(item.file)
    if (!rule || (plain(item.title) === plain(rule.title) && (!item.rest || plain(item.rest) === plain(rule.first)))) return [old]
    changed.push(`changed: ${line(rule)}`)
    return [line(rule)]
  })
  const fresh = [...wanted.values()].filter((rule) => !listed.has(rule.file)).map(line)
  changed.push(...fresh.map((item) => `added: ${item}`))
  const last = lines.findLastIndex((item) => indexItem(item)?.file.startsWith(RULES))
  const empty = lines.findIndex((item) => /^(\{\{rules\}\}|The project has no rule files\.)$/.test(item.trim()))
  if (empty >= 0) {
    const none = !fresh.length && last < 0 ? ['The project has no rule files.'] : fresh
    if (lines[empty].trim() !== none[0]) lines.splice(empty, 1, ...none)
    if (!fresh.length && text !== lines.join('\n')) changed.push('filled the place of the template')
  } else if (fresh.length) {
    if (last >= 0) lines.splice(last + 1, 0, ...fresh)
    else lines.splice(lines.length - (lines.at(-1) === '' ? 1 : 0), 0, ...fresh)
  }
  return { text: lines.join('\n'), changed, bare }
}

const BRACKETS = (glob) => (/(^|[^\\])\[/.test(glob) ? '. `[x]` is a set of letters: write `\\[x\\]` for a folder with this name' : '')

export function checkRules(root) {
  const files = projectFiles(root)
  const problems = []
  const texts = new Map()
  const text = (file) => {
    if (!texts.has(file)) texts.set(file, read(path.join(root, file)))
    return texts.get(file)
  }
  const add = (level, type, file, line, message, target) => problems.push({ level, type, file, line, message, target })
  const exists = (file) => existsSync(path.join(root, file))

  const main = MAIN.filter((file) => files.includes(file))
  const entry = main.length ? main : files.filter((file) => file === 'AGENTS.md')
  const ruleFiles = files.filter((file) => file.startsWith(RULES) && file.endsWith('.md'))
  const ownDocs = files.filter((file) => /^\.claude\/(shared|references)\/.*\.md$/.test(file))
  const nested = files.filter((file) => /(^|\/)CLAUDE\.md$/.test(file) && !MAIN.includes(file))

  // Claude loads an import from outside the project only after the user approves it, and the path can hide it behind a link:
  // a package manager links a package of a workspace into node_modules.
  const top = git(root, 'rev-parse', '--show-toplevel')
  const home = realpathSync(top.ok ? path.resolve(top.out.trim()) : root)
  const isOutside = (file) => path.relative(home, realpathSync(path.join(root, file))).split(path.sep)[0] === '..'

  // The imports of the main documents, and what they import.
  const loaded = new Map()
  const load = (file, from) => {
    if (loaded.has(file)) return
    loaded.set(file, from)
    withoutCode(text(file)).split('\n').forEach((line, i) => {
      for (const [, raw] of line.matchAll(/(?:^|[\s(])@((?:[^\s@`)]|(?<=\/)@)+)/g)) {
        const name = raw.replace(/[.,;:!?]+$/, '')
        // `@scope/package` and a user name have no extension of a document.
        if (!/\.(md|mdc|txt|json|ya?ml)$/i.test(name) || /^[~/]/.test(name)) continue
        const target = slash(path.normalize(path.join(path.dirname(file), name)))
        if (!exists(target)) add('error', 'import', file, i + 1, `the import @${name} does not exist`, target)
        else if (isOutside(target)) add('warning', 'import', file, i + 1, `the import @${name} opens a file outside the repository. Claude skips it without an approval of the user. Write a link, and when to read the file`, target)
        else if (!target.startsWith('..')) load(target, file)
      }
    })
  }
  for (const file of entry) load(file, null)

  if (main.length > 1) add('warning', 'main', main[0], 1, `Claude loads two main documents: ${main.join(' and ')}`)

  // The rule files.
  const rules = ruleFiles.map((file) => {
    const rule = parseRule(text(file))
    const globs = (rule.paths ?? []).map((glob) => {
      const pattern = globToRegExp(glob)
      const line = text(file).split('\n').findIndex((part) => part.includes(glob)) + 1
      if (!pattern) add('error', 'glob', file, line, `the glob ${glob} is not valid${BRACKETS(glob)}`, glob)
      else if (!files.some((name) => pattern.test(name))) add('error', 'glob', file, line, `the glob ${glob} matches no file${BRACKETS(glob)}`, glob)
      return pattern
    })
    const { title, first } = ruleHeading(rule.body)
    if (file === INDEX) {
      // The index has its own form.
    } else if (!title) add('warning', 'form', file, rule.offset + 1, 'the rule file has no title')
    else if (!first) add('warning', 'form', file, rule.offset + 1, 'the rule file has no sentence after its title')
    if (!rule.paths) loaded.set(file, 'no paths')
    return { file, paths: rule.paths, title, first, matches: (name) => globs.some((glob) => glob?.test(name)) }
  })

  // The index: a line for each rule file, with its title and its first sentence.
  if (files.includes(INDEX)) {
    const lines = withoutCode(text(INDEX), false).split('\n')
    const listed = new Map()
    lines.forEach((line, i) => {
      const item = indexItem(line)
      if (item) listed.set(item.file, { ...item, line: i + 1 })
    })
    for (const rule of rules) {
      if (LISTS.includes(rule.file)) continue
      const line = listed.get(rule.file)
      if (!line) add('error', 'index', INDEX, 1, `no line for ${rule.file}`, rule.file)
      else if (rule.title && plain(line.title) !== plain(rule.title)) add('warning', 'index', INDEX, line.line, `the title of ${rule.file} is "${rule.title}"`, rule.file)
      else if (rule.first && line.rest && plain(line.rest) !== plain(rule.first)) add('warning', 'index', INDEX, line.line, `the first sentence of ${rule.file} is "${rule.first}"`, rule.file)
    }
  }

  // The links, the open places of the template and the commands.
  const docs = [...new Set([...entry, ...loaded.keys(), ...ruleFiles, ...ownDocs, ...nested])].filter((file) => file.endsWith('.md'))
  let pkg = null
  try {
    if (exists('package.json')) pkg = readJson(path.join(root, 'package.json'))
  } catch {
    add('error', 'json', 'package.json', 1, 'package.json is not valid JSON, so the commands are not checked')
  }
  const scripts = pkg ? (pkg.scripts ?? {}) : null
  if (pkg && entry.length) {
    const open = openScripts(text(entry[0]), scripts)
    if (open?.names.length) add('warning', 'command', entry[0], open.line, `the section Commands doesn't have these scripts of package.json: ${open.names.join(', ')}`)
    // A package with rules for an agent has docs/usage.md, and the file names CLAUDE.md. Other packages have this file for people.
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
      const usage = `node_modules/${name}/docs/usage.md`
      if (!isFile(path.join(root, usage)) || !read(path.join(root, usage)).includes('CLAUDE.md')) continue
      if (docs.some((file) => text(file).includes(`node_modules/${name}/docs/`))) continue
      add('warning', 'package', entry[0], 1, `no document names the rules of the package ${name}. Add a link to ${path.posix.relative(path.posix.dirname(entry[0]), usage)} and when to read it, or write in gaps.md why not`, usage)
    }
  }
  // The documents for people, for example the README and `docs`: only their links. A README goes out of date with no error.
  const pages = files.filter((file) => file.endsWith('.md') && !docs.includes(file))
  for (const file of [...docs, ...pages]) {
    const clean = withoutCode(text(file)).split('\n')
    clean.forEach((line, i) => {
      for (const [, raw] of line.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g)) {
        // A URL, a path from the root of a site, or a place of a template such as `{{name}}`.
        if (/^([a-z][a-z0-9+.-]*:|\/)|[{}$]/i.test(raw)) continue
        const [name, anchor] = raw.split('#')
        let decoded = name
        try {
          decoded = decodeURIComponent(name)
        } catch {}
        const target = name ? slash(path.normalize(path.join(path.dirname(file), decoded))) : file
        if (!exists(target)) add('error', 'link', file, i + 1, `the link ${raw} opens no file`, target)
        else if (anchor && target.endsWith('.md') && !anchors(path.join(root, target)).has(decodeURI(anchor).toLowerCase())) add('warning', 'link', file, i + 1, `the link ${raw} opens no heading`, target)
      }
      if (/(^|\s)TODO:/.test(line) && (entry.includes(file) || file.startsWith('.claude/'))) add('warning', 'todo', file, i + 1, 'a TODO: stays in the document')
    })
    if (pages.includes(file)) continue
    text(file).split('\n').forEach((line, i) => {
      if (/\{\{(name|rules)\}\}/.test(line)) add('error', 'todo', file, i + 1, 'a place of the template is not filled')
      // Only the main document of the root: another package can have other scripts.
      if (!scripts || !entry.includes(file)) return
      for (const [, name] of line.matchAll(/\b(?:npm|pnpm|yarn|bun) run (?!-)([\w:.-]+)(?![^\n`]*(?:--workspace|--prefix|--filter| -w ))/g)) {
        if (!(name.replace(/[.:]+$/, '') in scripts)) add('error', 'command', file, i + 1, `package.json has no script ${name}`, name)
      }
    })
  }

  // The size. The list of the open points can grow, because only a plan needs it.
  const size = (file) => text(file).trimEnd().split('\n').length
  for (const file of new Set([...entry, ...ruleFiles, ...ownDocs])) {
    if (file !== `${RULES}gaps.md` && size(file) > MAX_LINES) add('warning', 'size', file, 1, `${size(file)} lines, more than ${MAX_LINES}. Split it by the files that need each part, or remove what the code shows`)
  }

  const order = { error: 0, warning: 1 }
  problems.sort((a, b) => order[a.level] - order[b.level] || a.file.localeCompare(b.file) || a.line - b.line)
  const session = [...loaded].map(([file, from]) => ({ file, from, lines: text(file).split('\n').length }))
  return { problems, session, rules, files, docs, pages }
}

/** The rule files that apply to a list of files, and the files that no rule with `paths` names. */
export function rulesFor(rules, files) {
  const apply = rules.filter((rule) => rule.paths).map((rule) => ({ file: rule.file, files: files.filter(rule.matches) }))
  return {
    rules: apply.filter((rule) => rule.files.length),
    always: rules.filter((rule) => !rule.paths).map((rule) => rule.file),
    uncovered: files.filter((file) => !file.startsWith('.claude/') && !apply.some((rule) => rule.files.includes(file))),
  }
}

export const MAX_GROUPS = 10

/** The groups of a review: one for each rule file with `paths`, and `shared`. The smallest ones join above the maximum. */
export function reviewGroups(found, files) {
  const groups = found.rules.filter((rule) => !LISTS.includes(rule.file)).map((rule) => ({ rules: [rule.file], files: rule.files }))
  const count = groups.length
  while (groups.length > MAX_GROUPS - 1) {
    groups.sort((a, b) => b.files.length - a.files.length)
    const [b, a] = [groups.pop(), groups.pop()]
    groups.push({ rules: [...a.rules, ...b.rules], files: [...new Set([...a.files, ...b.files])].sort() })
  }
  return { mode: count > 1 ? 'agents' : 'one model', groups: [...groups, { rules: ['shared'], files }] }
}

/** The files that differ from `base`, the new ones included. `deleted` has the files that are gone, `first` is true before the first commit. */
export function changedFiles(root, base) {
  const list = (...args) => {
    const result = git(root, ...args)
    if (!result.ok) throw new Error(result.error.trim())
    return result.out.split('\0').filter(Boolean)
  }
  if (base === 'HEAD' && !git(root, 'rev-parse', '--verify', '--quiet', 'HEAD').ok) {
    const all = [...new Set(list('ls-files', '-z', '--cached', '--others', '--exclude-standard'))].filter((file) => existsSync(path.join(root, file))).sort()
    return { changed: all, added: all, deleted: [], first: true }
  }
  const from = base === 'HEAD' ? 'HEAD' : list('merge-base', base, 'HEAD')[0].trim()
  const fresh = list('ls-files', '-z', '--others', '--exclude-standard')
  const diff = (filter) => list('diff', '--name-only', '--relative', '--no-renames', '-z', `--diff-filter=${filter}`, from)
  return { changed: [...diff('AMT'), ...fresh].sort(), added: [...diff('A'), ...fresh].sort(), deleted: diff('D'), first: false }
}

function main() {
  const options = parseArgs(process.argv.slice(2), ['json'])
  const root = options.root ? path.resolve(options.root[0]) : projectRoot(process.cwd())
  if (!existsSync(root)) fail(`No folder ${root}`)
  if (options._.length) fail(`Unknown argument ${options._[0]}. Use --files for a file`)
  const result = checkRules(root)

  let scope
  let deleted = []
  if (options.files) scope = options.files.map((file) => fromRoot(root, file))
  if (options.changed) {
    try {
      ;({ changed: scope, deleted } = changedFiles(root, options.changed[0]))
    } catch (error) {
      fail(`git can't compare with ${options.changed[0]}: ${error.message}`)
    }
  }
  if (scope) {
    // The rules of a deleted file apply too: they can name it.
    const found = rulesFor(result.rules, [...scope, ...deleted])
    found.uncovered = found.uncovered.filter((file) => !deleted.includes(file))
    const review = reviewGroups(found, [...scope, ...deleted])
    if (options.json) return console.log(JSON.stringify({ files: scope, deleted, ...found, review }, null, 2))
    console.log(`Project: ${root}\nFiles: ${scope.length}, deleted: ${deleted.length}`)
    console.log('\nRule files with paths that apply:')
    for (const rule of found.rules) console.log(`- ${rule.file}: ${rule.files.join(', ')}`)
    if (!found.rules.length) console.log('- none')
    console.log('\nRule files that always apply:')
    for (const file of found.always) console.log(`- ${file}`)
    if (!found.always.length) console.log('- none')
    console.log('\nFiles that no rule file names:')
    for (const file of found.uncovered) console.log(`- ${file}`)
    if (!found.uncovered.length) console.log('- none')
    console.log(`\nReview: ${review.mode}. The groups for the mode agents:`)
    review.groups.forEach((group, i) => console.log(`${i + 1}. ${group.rules.join(', ')}: ${group.rules[0] === 'shared' ? 'all files' : group.files.join(', ')}`))
    return
  }

  const errors = result.problems.filter((problem) => problem.level === 'error').length
  if (options.json) console.log(JSON.stringify({ problems: result.problems, session: result.session, docs: result.docs }, null, 2))
  else {
    console.log(`Project: ${root}`)
    for (const problem of result.problems) console.log(`${problem.level.toUpperCase()} ${problem.type} ${problem.file}:${problem.line} ${problem.message}`)
    console.log(`${result.docs.length} documents, ${result.pages.length} other Markdown files, ${errors} errors, ${result.problems.length - errors} warnings`)
    console.log(`\nLoaded in each session: ${result.session.reduce((sum, file) => sum + file.lines, 0)} lines`)
    for (const file of result.session) console.log(`- ${file.file}: ${file.lines}`)
  }
  process.exitCode = errors ? 1 : 0
}

start(import.meta.url, main)
