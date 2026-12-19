#!/usr/bin/env node
// Sets the version of a project, and prints the changes of a version. Doesn't commit, tag or publish.
//
// Usage: node version.mjs bump <patch | minor | major | x.y.z> [--dry-run] [--root <folder>]
//        node version.mjs notes [<version> | unpublished] [--root <folder>]   the current version by default
//
// `bump` changes package.json, package-lock.json and CHANGELOG.md. A version of one number, for example 12, needs no step.
// It checks everything before the first write. Exit code: 0 done, 2 the arguments or the files are wrong.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { isFile, readJson } from './shared/files.mjs'
import { projectRoot } from './shared/git.mjs'
import { fail, parseArgs, start } from './shared/command-line.mjs'

const CHANGELOG = 'CHANGELOG.md'
const NUMBER = '\\d+(?:\\.\\d+\\.\\d+(?:-[\\w.-]+)?)?'
const VERSION = /^(\d+)(?:\.(\d+)\.(\d+)(?:-([\w.-]+))?)?$/
const HEADING = new RegExp(`^(#{2,3}\\s+)(Version\\s+)?(\\[)?(v)?(${NUMBER})(?![\\w.])(\\]\\([^)]*\\)|\\])?(.*)$`, 'i')
const UNPUBLISHED = /^#{2,3}\s+\[?(?:Unpublished|Unreleased)\]?\s*$/i

const parse = (text) => {
  const match = VERSION.exec(text ?? '')
  return match && { single: match[2] === undefined, numbers: [match[1], match[2] ?? 0, match[3] ?? 0].map(Number), pre: match[4] ?? null }
}

/** Negative when `a` is lower than `b`. A prerelease is lower than its release. */
export function compare(a, b) {
  const [left, right] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i++) if (left.numbers[i] !== right.numbers[i]) return left.numbers[i] - right.numbers[i]
  if (left.pre === right.pre) return 0
  if (!left.pre || !right.pre) return left.pre ? -1 : 1
  return left.pre.localeCompare(right.pre, 'en', { numeric: true })
}

/** The version after `current`, or an Error. */
export function nextVersion(current, step) {
  const now = parse(current)
  if (!now) throw new Error(`"${current}" of package.json is not a version of the form x.y.z or N`)
  const wanted = parse(step)
  if (wanted) {
    if (wanted.single !== now.single) throw new Error(`"${step}" doesn't have the form of the current version ${current}`)
    if (compare(step, current) <= 0) throw new Error(`${step} is not higher than the current version ${current}`)
    return step
  }
  const [major, minor, patch] = now.numbers
  if (now.single) {
    if (step === undefined) return String(major + 1)
    throw new Error(`The version is one number, now ${current}, so it has no step "${step}"`)
  }
  // A prerelease goes to its own release first: 2.0.0-beta.1 -> 2.0.0
  if (step === 'patch') return `${major}.${minor}.${now.pre ? patch : patch + 1}`
  if (step === 'minor') return now.pre && !patch ? `${major}.${minor}.0` : `${major}.${minor + 1}.0`
  if (step === 'major') return now.pre && !patch && !minor ? `${major}.0.0` : `${major + 1}.0.0`
  throw new Error(`Use patch, minor, major or a version above ${current}`)
}

/** A section goes from its heading to the next heading of the same level or a higher one. */
function section(lines, matches) {
  const start = lines.findIndex(matches)
  if (start < 0) return null
  const end = lines.findIndex((line, i) => i > start && new RegExp(`^#{1,${lines[start].match(/^#+/)[0].length}}\\s`).test(line))
  return { start, body: lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim() }
}
const versionSection = (lines, version) => section(lines, (line) => HEADING.exec(line)?.[5] === version)

/** The heading of the new version in the form of the last one: `### 1.2.0`, `### Version 1.2.0`, `## [1.2.0] - 2026-07-18`. */
export function newHeading(lines, at, version, today) {
  const level = lines[at].match(/^#+/)[0]
  const last = lines.map((line) => HEADING.exec(line)).find(Boolean)
  if (!last) return lines[at].includes('[') ? `${level} [${version}] - ${today}` : `${level} ${version}`
  const date = last[7].match(/^(\s*[-–—(]?\s*)\d{4}-\d{2}-\d{2}(\)?)\s*$/)
  return `${level} ${last[2] ?? ''}${last[3] ?? ''}${last[4] ?? ''}${version}${last[3] ? ']' : ''}${date ? `${date[1]}${today}${date[2]}` : ''}`
}

function setVersion(text, version, isLock) {
  if (text.startsWith('\uFEFF')) return `\uFEFF${setVersion(text.slice(1), version, isLock)}`
  const data = JSON.parse(text)
  data.version = version
  if (isLock && data.packages?.['']) data.packages[''].version = version
  // Changes only the number when it can, so the format of the file stays.
  if (!isLock) {
    const same = text.replace(/("version"\s*:\s*)"[^"]*"/, (_, name) => `${name}"${version}"`)
    if (JSON.stringify(JSON.parse(same)) === JSON.stringify(data)) return same
  }
  const end = text.includes('\r\n') ? '\r\n' : '\n'
  return `${JSON.stringify(data, null, text.match(/^([ \t]+)"/m)?.[1] ?? '  ')}\n`.replace(/\n/g, end)
}

function load(root) {
  const file = (name) => path.join(root, name)
  const text = (name) => readFileSync(file(name), 'utf8')
  if (!isFile(file('package.json'))) throw new Error(`No package.json in ${root}`)
  const current = readJson(file('package.json')).version
  if (typeof current !== 'string') throw new Error('package.json has no version')
  if (!isFile(file(CHANGELOG))) throw new Error(`No ${CHANGELOG}, so the changes of a version are not known`)
  return { file, text, current, lines: text(CHANGELOG).replace(/^\uFEFF/, '').split(/\r?\n/) }
}

function bump(root, options) {
  const { file, text, current, lines } = load(root)
  const version = nextVersion(current, options._[1])
  const fresh = section(lines, (line) => UNPUBLISHED.test(line))
  if (!fresh) throw new Error(`${CHANGELOG} has no section "### Unpublished", so the version has no changes`)
  if (!fresh.body) throw new Error(`The section "${lines[fresh.start]}" of ${CHANGELOG} is empty. Write the changes first`)
  if (versionSection(lines, version)) throw new Error(`${CHANGELOG} has a section for ${version} already`)

  const now = new Date()
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  const heading = newHeading(lines, fresh.start, version, today)
  const raw = text(CHANGELOG).split('\n')
  raw[fresh.start] = heading + (raw[fresh.start].endsWith('\r') ? '\r' : '')
  const next = { 'package.json': setVersion(text('package.json'), version), [CHANGELOG]: raw.join('\n') }
  if (isFile(file('package-lock.json'))) next['package-lock.json'] = setVersion(text('package-lock.json'), version, true)

  if (!options['dry-run']) {
    const before = Object.fromEntries(Object.keys(next).map((name) => [name, text(name)]))
    try {
      for (const [name, value] of Object.entries(next)) writeFileSync(file(name), value)
    } catch (error) {
      for (const [name, value] of Object.entries(before)) {
        try {
          writeFileSync(file(name), value)
        } catch {}
      }
      throw new Error(`Nothing changed: ${error.message}`)
    }
  }
  console.log(`${options['dry-run'] ? 'Dry run: ' : ''}${current} -> ${version}\n${CHANGELOG}: "${lines[fresh.start].trim()}" -> "${heading}"`)
  console.log(`Files: ${Object.keys(next).join(', ')}`)
}

function notes(root, options) {
  const { current, lines } = load(root)
  const wanted = options._[1] ?? current
  const isFresh = /^(unpublished|unreleased)$/i.test(wanted)
  const found = isFresh ? section(lines, (line) => UNPUBLISHED.test(line)) : versionSection(lines, wanted.replace(/^v/, ''))
  if (!found?.body) throw new Error(`${CHANGELOG} has no changes for ${wanted}`)
  console.log(found.body)
}

function main() {
  const options = parseArgs(process.argv.slice(2), ['dry-run'])
  const command = { bump, notes }[options._[0]]
  if (!command || options._.length > 2) fail('Usage: node version.mjs bump <patch | minor | major | x.y.z> [--dry-run] | notes [<version> | unpublished]')
  command(options.root ? path.resolve(options.root[0]) : projectRoot(process.cwd()), options)
}

start(import.meta.url, main)
