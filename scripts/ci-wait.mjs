#!/usr/bin/env node
// Waits for the checks of a pull request or of a commit on GitHub, and stops after a limit. Changes nothing.
//
// Usage: node ci-wait.mjs <number> [--commit <sha>] [--minutes 30]   the checks of a pull request
//        node ci-wait.mjs --commit <sha> [--minutes 30]              the GitHub Actions of a commit, for example after a merge
//
// The result counts only for the commit: --commit, or HEAD of the folder. It needs `gh` with a login.
// Exit code: 0 each check passes, 1 a check fails, 2 the arguments or `gh` are wrong, 3 no checks or no result in time.
import { spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { git } from './shared/git.mjs'
import { fail, parseArgs, start } from './shared/command-line.mjs'

const NO_CHECKS_MINUTES = 5
const FAILED = new Set(['fail', 'cancel'])

function gh(...args) {
  const result = spawnSync('gh', args, { encoding: 'utf8' })
  if (result.error) throw new Error(`gh doesn't start: ${result.error.message}`)
  return { out: result.stdout.trim(), error: result.stderr.trim() }
}

function json(...args) {
  const { out, error } = gh(...args)
  if (/^[[{]/.test(out)) return JSON.parse(out)
  if (/no checks reported/i.test(error)) return []
  throw new Error(`gh ${args.slice(0, 2).join(' ')}: ${error || 'no answer'}`)
}

/** The checks of the commit, or null while GitHub shows an older commit. */
function checks(number, commit) {
  if (number) {
    if (json('pr', 'view', number, '--json', 'headRefOid').headRefOid !== commit) return null
    return json('pr', 'checks', number, '--json', 'name,bucket,link').map(({ name, bucket, link }) => ({ name, bucket, link }))
  }
  const bucket = (run) => (run.status !== 'completed' ? 'pending' : /^(success|skipped|neutral)$/.test(run.conclusion) ? 'pass' : 'fail')
  return json('run', 'list', '--commit', commit, '--json', 'name,status,conclusion,url').map((run) => ({ name: run.name, bucket: bucket(run), link: run.url }))
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const number = options._[0]
  const minutes = Number(options.minutes?.[0] ?? 30)
  const every = Number(options.every?.[0] ?? 20)
  if (options._.length > 1 || (number && !/^\d+$/.test(number)) || (!number && !options.commit) || !(minutes > 0 && minutes <= 120) || !(every > 0)) {
    fail('Usage: node ci-wait.mjs <number> [--commit <sha>] | --commit <sha> [--minutes <1 to 120>]')
  }
  const head = git(process.cwd(), 'rev-parse', '--verify', `${options.commit?.[0] ?? 'HEAD'}^{commit}`)
  if (!head.ok) fail(`No commit ${options.commit?.[0] ?? 'HEAD'} in this folder`)
  const commit = head.out.trim()

  const began = Date.now()
  const passed = () => (Date.now() - began) / 60000
  let last = []
  let green = false
  let errors = 0
  for (;;) {
    try {
      last = checks(number, commit)
      errors = 0
    } catch (error) {
      // The network can fail one time. A missing login fails each time.
      if (++errors === 3) throw error
    }
    const report = () => (last ?? []).map((check) => `- ${check.bucket}: ${check.name} ${check.link ?? ''}`).join('\n')
    if (!errors && last?.some((check) => FAILED.has(check.bucket))) fail(`CI failed on ${commit}:\n${report()}`, 1)
    const done = !errors && last?.length && last.every((check) => check.bucket !== 'pending')
    // A second look: another workflow can start some seconds later.
    if (done && green) return console.log(`CI passed on ${commit}:\n${report()}`)
    green = Boolean(done)
    if (!errors && last?.length === 0 && passed() >= Math.min(NO_CHECKS_MINUTES, minutes)) fail(`No checks on ${commit} after ${Math.round(passed())} minutes`, 3)
    if (passed() >= minutes) fail(last ? `No result after ${minutes} minutes:\n${report()}` : `After ${minutes} minutes the pull request still has another last commit than ${commit}. Push the branch, or name the commit`, 3)
    await sleep(every * 1000)
  }
}

start(import.meta.url, main)
