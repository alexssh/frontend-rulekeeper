// What this plugin is: its folder, its template, its version and the files that it creates in a project.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const TEMPLATE = path.join(PLUGIN, 'templates', 'claude')
export const PLUGIN_NAME = 'frontend-rulekeeper'
export const RECORD = '.claude/shared/template.json'
export const BACKUP = '.project-migration-backup'
export const pluginVersion = () => JSON.parse(readFileSync(path.join(PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8')).version
