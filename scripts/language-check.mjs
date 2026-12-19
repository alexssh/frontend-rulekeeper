#!/usr/bin/env node
// Checks the rules of `.claude/shared/language.md` that a script can decide: the length of the sentences, the grammar,
// the spelling and the words of the glossary. Reads `.claude`, `docs`, the main documents and the JSDoc. Changes nothing.
//
// Usage: node language-check.mjs [--root <folder>] [--json]
//        node language-check.mjs --files <file> [--files <file>]   only these files
//        node language-check.mjs --changed <base>                  only the files that differ from <base>, for example HEAD
//
// It skips a project without `language.md`, a file in another language, and a shared file that equals the template.
// The results are hints: a script doesn't understand a sentence. Exit code: 0 without problems, 1 with problems, 2 wrong arguments.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { RECORD } from './shared/plugin.mjs'
import { fromRoot, hash, isFile, read, readJson } from './shared/files.mjs'
import { projectFiles, projectRoot } from './shared/git.mjs'
import { fail, parseArgs, start } from './shared/command-line.mjs'
import { changedFiles } from './rules-check.mjs'

const LANGUAGE = '.claude/shared/language.md'
const GLOSSARY = '.claude/references/glossary.md'
const SHOWN = 100

const LIMITS = { instruction: { words: 20, sentences: 2, name: 'an instruction' }, description: { words: 25, sentences: 6, name: 'a paragraph' } }
const VERBS = `add apply ask break build call change check close commit compare copy create delete deploy describe do explain export find fix follow
  give go ignore import install keep leave link list look make map merge move name open pass prefer propose publish push put read refer remove rename
  render replace report restore return run save search select send set show skip split start stop tell test treat update use wait wrap write`.split(/\s+/)
// Words in -ing that are no forms of a verb. A project adds its own words to the glossary.
const ING = `anything binding building ceiling drawing during evening everything existing following heading incoming king meaning missing morning nothing
  outgoing padding ring setting sibling something spacing spelling spring string substring swing thing timing tracking warning wing`.split(/\s+/)
const MODALS = ['would', 'could', 'should', 'might']
const NO_PARTICIPLE = 'open|often|even|then|when|ten|seven|eleven|need|red|green|indeed'
const SPELLING = { colour: 'color', behaviour: 'behavior', centre: 'center', favour: 'favor', grey: 'gray', licence: 'license', catalogue: 'catalog',
  initialise: 'initialize', normalise: 'normalize', customise: 'customize', organise: 'organize', optimise: 'optimize', recognise: 'recognize' }

const SOURCE = /\.[cm]?[jt]sx?$|\.(vue|svelte|astro)$/
const TEST = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec|stories)\.[^/]+$|\.min\.js$/
const escape = (text) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')
const INSTRUCTION = new RegExp(`^(?:caution: )?(?:do not )?(?:${VERBS.join('|')})\\b`, 'i')

/** The rows of the glossary: its words, and the words that they replace. */
export function readGlossary(text) {
  const terms = []
  const synonyms = []
  for (const line of text.split('\n')) {
    if (!/^\s*\|/.test(line) || /^[\s|:-]+$/.test(line)) continue
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.replace(/[`*]/g, '').trim())
    if (cells[0].toLowerCase() === 'word') continue
    if (cells[0]) terms.push(cells[0].toLowerCase())
    for (const word of (cells[2] ?? '').split(',')) if (word.trim()) synonyms.push({ word: word.trim().toLowerCase(), use: cells[0] })
  }
  return { terms, synonyms }
}

/** Collects the paragraphs and the list items. `line` is the line where a block starts. */
function collector() {
  const blocks = []
  let current = null
  return {
    blocks,
    // A list can also hold facts, so an item is an instruction only when it starts like one.
    item: (text, line) => blocks.push((current = { kind: INSTRUCTION.test(text) ? 'instruction' : 'description', text, line })),
    text: (text, line) => (current ? (current.text += ` ${text}`) : blocks.push((current = { kind: 'description', text, line }))),
    close: () => (current = null),
  }
}

/** The text of a Markdown file without the frontmatter, the code blocks, the comments, the tables and the titles. */
export function markdownBlocks(source) {
  const out = collector()
  const clean = source
    .replace(/^---\n[\s\S]*?\n---(?=\n|$)/, (part) => part.replace(/[^\n]/g, ''))
    .replace(/<!--[\s\S]*?-->/g, (part) => part.replace(/[^\n]/g, ''))
  let fence = null
  clean.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    const mark = line.match(/^(`{3,}|~{3,})/)?.[1]
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length && line === mark) fence = null
      return
    }
    if (mark) {
      fence = mark
      return out.close()
    }
    if (!line || /^[#|@]/.test(line) || /^([-*_] *){3,}$/.test(line)) return out.close()
    const item = line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/)
    if (item) out.item(item[1], i + 1)
    else out.text(line.replace(/^>\s?/, ''), i + 1)
  })
  return out.blocks.filter((block) => !/^(TODO:|@)/.test(block.text))
}

/** The text of each JSDoc, without the examples, the types and the names of the parameters. */
export function jsdocBlocks(source) {
  const out = collector()
  for (const match of source.matchAll(/\/\*\*(?!\/)([\s\S]*?)\*\//g)) {
    const first = source.slice(0, match.index).split('\n').length
    let example = false
    let fence = false
    out.close()
    match[1].split('\n').forEach((raw, i) => {
      const text = raw.replace(/^\s*\*? ?/, '').trim()
      if (text.startsWith('```')) {
        fence = !fence
        return out.close()
      }
      if (fence) return
      const tag = text.match(/^@(\w+)\s*(.*)$/)
      if (tag) {
        out.close()
        example = tag[1] === 'example'
        if (example || /^(see|link|import|type|typedef|template|author|license|module|file)$/.test(tag[1])) return
        const named = /^(param|property|prop|callback)$/.test(tag[1])
        const rest = tag[2].replace(/^\{.*?\}+\s*/, '').replace(named ? /^\S+\s*(-\s+)?/ : /^-\s+/, '')
        if (rest) out.text(rest, first + i)
      } else if (example) return
      else if (!text) out.close()
      else if (/^[-*] /.test(text)) out.item(text.slice(2), first + i)
      else out.text(text, first + i)
    })
  }
  return out.blocks
}

/** The problems of one block. */
export function checkBlock(block, glossary = { terms: [], synonyms: [] }) {
  const found = []
  const limit = LIMITS[block.kind]
  const prose = block.text
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/(`+)[^\n]*?\1/g, 'CODE')
    .replace(/\{@\w+[^}]*\}/g, 'CODE')
    .replace(/\*\*([^*]+)\*\*/g, 'NAME')
    .replace(/https?:\/\/\S+/g, 'URL')
    // A quotation is the text of another person or a message, so only its end counts.
    .replace(/"[^"]*?([.!?]?)"/g, '"QUOTE$1"')
  const sentences = prose.split(/(?<=[.!?]["')]?)\s+(?=[^a-z])/).filter((part) => part.trim())
  if (sentences.length > limit.sentences) found.push(`${sentences.length} sentences in ${limit.name}, the maximum is ${limit.sentences}`)
  for (const sentence of sentences) {
    const count = sentence.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
    if (count > limit.words) found.push(`${count} words, the maximum is ${limit.words}: "${sentence}"`)
    const passive = block.kind === 'instruction' && sentence.match(new RegExp(`\\b(?:is|are|be)\\s+(?!(?:${NO_PARTICIPLE})\\b)\\w+(?:ed|en)\\b`, 'i'))
    if (passive) found.push(`use the active voice in an instruction: "${passive[0]}"`)
  }
  const lower = prose.toLowerCase()
  const allowed = new Set([...ING, ...glossary.terms.flatMap((term) => term.split(/[^a-z]+/))])
  for (const word of new Set(lower.match(/\b[a-z]+ing\b/g))) if (!allowed.has(word)) found.push(`do not use "${word}" as a verb. A noun goes into the glossary`)
  const perfect = lower.match(/\b(?:has|have|had)\s+(?:been|(?!need)\w+ed)\b/)
  if (perfect) found.push(`use a simple tense: "${perfect[0]}"`)
  for (const modal of MODALS) if (new RegExp(`\\b${modal}\\b`).test(lower)) found.push(`do not use "${modal}"`)
  for (const { word, use } of glossary.synonyms) {
    if (new RegExp(`(?<![\\w-])${escape(word)}s?(?![\\w-])`).test(lower)) found.push(`use "${use}", not "${word}"`)
  }
  for (const [british, american] of Object.entries(SPELLING)) if (new RegExp(`\\b${british}`).test(lower)) found.push(`use the American spelling: "${american}", not "${british}"`)
  return found
}

const COMMON = /^(the|and|of|is|are|to|for|with|when|not|that|it|each|this|an|from|use)$/

/** True when the letters are not Latin, or when a longer text has almost none of the common English words. */
const isForeign = (blocks) => {
  const text = blocks.map((block) => block.text.replace(/`[^`]*`/g, '')).join(' ')
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  if (words.length >= 12 && words.filter((word) => COMMON.test(word)).length / words.length < 0.04) return true
  return (text.match(/(?!\p{Script=Latin})\p{L}/gu)?.length ?? 0) > (text.match(/\p{Script=Latin}/gu)?.length ?? 0)
}

/** @param {string[]} [scope] only these files. A shared file that equals the template is then in the check too */
export function checkLanguage(root, scope, all = false) {
  const recorded = isFile(path.join(root, RECORD)) ? (readJson(path.join(root, RECORD)).files ?? {}) : {}
  const isTemplate = (file) => file.startsWith('.claude/shared/') && recorded[path.basename(file)] === hash(path.join(root, file))
  const isText = (file) => /^(\.claude|docs)\/.*\.md$|^(CLAUDE|AGENTS)\.md$/.test(file)
  const isSource = (file) => SOURCE.test(file) && !TEST.test(file)
  const files = (all ? scope : projectFiles(root).filter((file) => !scope || scope.includes(file))).filter(
    (file) => isSource(file) || (all ? file.endsWith('.md') : isText(file) && !isTemplate(file)),
  )
  const glossary = isFile(path.join(root, GLOSSARY)) ? readGlossary(read(path.join(root, GLOSSARY))) : undefined
  const problems = []
  const foreign = []
  for (const file of files) {
    const blocks = file.endsWith('.md') ? markdownBlocks(read(path.join(root, file))) : jsdocBlocks(read(path.join(root, file)))
    if (isForeign(blocks)) foreign.push(file)
    else for (const block of blocks) for (const message of checkBlock(block, glossary)) problems.push({ file, line: block.line, message })
  }
  return { problems, foreign, files }
}

function main() {
  const options = parseArgs(process.argv.slice(2), ['json'])
  const root = options.root ? path.resolve(options.root[0]) : projectRoot(process.cwd())
  if (!existsSync(root)) fail(`No folder ${root}`)
  if (options._.length) fail(`Unknown argument ${options._[0]}. Use --files for a file`)
  if (!options.files && !isFile(path.join(root, LANGUAGE))) return console.log(`No ${LANGUAGE}, so the project doesn't use these rules. Nothing to check`)
  let scope
  if (options.files) {
    scope = options.files.map((file) => fromRoot(root, file))
    const gone = scope.filter((file) => !isFile(path.join(root, file)))
    if (gone.length) fail(`No file ${gone.join(', ')}`)
  } else if (options.changed) {
    try {
      scope = changedFiles(root, options.changed[0]).changed
    } catch (error) {
      fail(`git can't compare with ${options.changed[0]}: ${error.message}`)
    }
  }
  const result = checkLanguage(root, scope, Boolean(options.files))
  if (options.json) console.log(JSON.stringify(result, null, 2))
  else {
    for (const problem of result.problems.slice(0, SHOWN)) console.log(`${problem.file}:${problem.line} ${problem.message}`)
    if (result.problems.length > SHOWN) console.log(`... and ${result.problems.length - SHOWN} more. Use --files or --changed for a part, --json for all`)
    for (const file of result.foreign) console.log(`Skipped, not in English: ${file}`)
    console.log(`${result.files.length} files, ${result.problems.length} problems`)
  }
  process.exitCode = result.problems.length ? 1 : 0
}

start(import.meta.url, main)
