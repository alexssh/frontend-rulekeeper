// Reads, compares and lists files. The line ends are always \n.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { BACKUP } from './plugin.mjs'

const SKIP_DIRS = new Set(['.git', 'node_modules', BACKUP])
export const read = (file) => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
export const slash = (file) => file.split(path.sep).join('/')
export const isFile = (file) => existsSync(file) && statSync(file).isFile()

export function readJson(file) {
  try {
    return JSON.parse(read(file))
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`)
  }
}

/** The path of a file from the root of the project. Takes also a full path. */
export function fromRoot(root, file) {
  if (!path.isAbsolute(file)) return slash(path.normalize(file))
  return slash(path.relative(root, existsSync(file) ? realpathSync(file) : file))
}

/** The same hash as `git hash-object`, with the line ends of git. */
export function hash(file) {
  const body = Buffer.from(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'))
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

/** Each file below `dir`, relative to `root`. Doesn't follow links to folders. */
export function walk(root, dir = '.', skip = () => false) {
  const found = []
  for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = slash(path.join(dir, entry.name))
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !skip(file)) found.push(...walk(root, file, skip))
    } else if (entry.name !== '.DS_Store' && isFile(path.join(root, file))) {
      found.push(file)
    }
  }
  return found.sort()
}
