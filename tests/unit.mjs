import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

// Node 24 no longer expands directory arguments. Keep discovery out of .work.
const files = ['server', 'games', 'tests'].flatMap(dir =>
  readdirSync(dir, { recursive: true }).filter(file => file.endsWith('.test.js')).map(file => join(dir, file)))
const result = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
