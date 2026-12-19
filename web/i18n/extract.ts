import fs from 'node:fs'
import path from 'node:path'
import {
  I18N_DIR,
  LANGS,
  LOCALES_DIR,
  type RuleUsage,
  deadRules,
  listSourceFiles,
  loadConfig,
  readTitle,
  recordUsage,
  relativeToWeb,
  scanLogic,
} from './project.ts'
import { analyze } from './transform.ts'

type Dictionary = Record<string, string>

function readDictionary(lang: string): Dictionary {
  const file = path.join(LOCALES_DIR, `${lang}.json`)
  if (!fs.existsSync(file)) return {}
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Dictionary
}

function writeDictionary(lang: string, dict: Dictionary): void {
  const sorted: Dictionary = {}
  for (const key of Object.keys(dict).sort()) sorted[key] = dict[key]
  fs.mkdirSync(LOCALES_DIR, { recursive: true })
  fs.writeFileSync(path.join(LOCALES_DIR, `${lang}.json`), JSON.stringify(sorted, null, 2) + '\n')
}

const files = listSourceFiles()
const config = loadConfig()
const logic = scanLogic(files)

const used = new Map<string, string>()
const skipped = new Map<string, string>()
const usage: RuleUsage = new Map()
for (const file of files) {
  const rel = relativeToWeb(file)
  const rule = config.files.get(rel)
  const result = analyze(fs.readFileSync(file, 'utf8'), file, {
    logicKeys: logic.keys,
    logicNames: logic.names,
    exclude: config.exclude,
    allow: config.allow,
    fileAllow: rule?.allow,
    runtime: rule?.runtime,
  })
  recordUsage(usage, rel, result.forced, result.wrapped)
  for (const { key, line } of result.keys) if (!used.has(key)) used.set(key, `${rel}:${line}`)
  for (const { key, line } of result.skipped) if (!skipped.has(key)) skipped.set(key, `${rel}:${line}`)
}
const title = readTitle()
if (title) used.set(title, 'index.html')

const skippedOnly = [...skipped.keys()].filter((key) => !used.has(key))
fs.writeFileSync(
  path.join(I18N_DIR, 'skipped.txt'),
  skippedOnly
    .sort()
    .map((key) => `${skipped.get(key)}\t${JSON.stringify(key)}`)
    .join('\n') + '\n'
)

process.stdout.write(`strings: ${used.size}, skipped: ${skippedOnly.length}\n`)
for (const lang of LANGS) {
  const dict = readDictionary(lang)
  let missing = 0
  for (const key of used.keys()) {
    if (!(key in dict)) dict[key] = ''
    if (!dict[key]) missing++
  }
  let obsolete = 0
  for (const key of Object.keys(dict)) {
    if (used.has(key)) continue
    if (dict[key]) obsolete++
    else delete dict[key]
  }
  writeDictionary(lang, dict)
  process.stdout.write(`${lang}: translated ${used.size - missing}, missing ${missing}, obsolete ${obsolete}\n`)
}

const dead = deadRules(config, usage)
for (const rule of dead) process.stderr.write(`dead rule: ${rule}\n`)
if (dead.length) process.exitCode = 1
