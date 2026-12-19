import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, isSourceFile } from './transform.ts'

export const I18N_DIR = path.dirname(fileURLToPath(import.meta.url))
export const WEB_DIR = path.resolve(I18N_DIR, '..')
export const SRC_DIR = path.join(WEB_DIR, 'src')
export const LOCALES_DIR = path.join(I18N_DIR, 'locales')
export const LANGS = ['en', 'ru'] as const

export type FileRule = { allow: Set<string>; runtime: Set<string> }

export type Config = {
  exclude: Set<string>
  allow: Set<string>
  files: Map<string, FileRule>
  complete: string[]
}

type RawFileRule = { allow?: string[]; runtime?: string[] }

export function loadConfig(): Config {
  const raw = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'config.json'), 'utf8')) as {
    exclude?: string[]
    allow?: string[]
    files?: Record<string, RawFileRule>
    complete?: string[]
  }
  const files = new Map<string, FileRule>()
  for (const [file, rule] of Object.entries(raw.files ?? {})) {
    files.set(file, { allow: new Set(rule.allow ?? []), runtime: new Set(rule.runtime ?? []) })
  }
  return {
    exclude: new Set(raw.exclude ?? []),
    allow: new Set(raw.allow ?? []),
    files,
    complete: raw.complete ?? [],
  }
}

export function relativeToWeb(file: string): string {
  return path.relative(WEB_DIR, file).replace(/\\/g, '/')
}

export type RuleUsage = Map<string, { allow: Set<string>; runtime: Set<string> }>

export function recordUsage(usage: RuleUsage, rel: string, forced: Iterable<string>, wrapped: Iterable<string>): void {
  const entry = usage.get(rel) ?? { allow: new Set<string>(), runtime: new Set<string>() }
  for (const key of forced) entry.allow.add(key)
  for (const expr of wrapped) entry.runtime.add(expr)
  usage.set(rel, entry)
}

export function deadRules(config: Config, usage: RuleUsage): string[] {
  const dead: string[] = []
  for (const [file, rule] of config.files) {
    const used = usage.get(file)
    for (const key of rule.allow) if (!used?.allow.has(key)) dead.push(`${file}: allow ${JSON.stringify(key)}`)
    for (const expr of rule.runtime) if (!used?.runtime.has(expr)) dead.push(`${file}: runtime ${expr}`)
  }
  return dead
}

export function listSourceFiles(dir: string = SRC_DIR): string[] {
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listSourceFiles(full))
    else if (isSourceFile(full)) out.push(full)
  }
  return out.sort()
}

export type Logic = { keys: Set<string>; names: Set<string> }

export function scanLogic(files: string[] = listSourceFiles()): Logic {
  const sources = files.map((file) => [file, fs.readFileSync(file, 'utf8')] as const)
  const names = new Set<string>()
  for (const [file, code] of sources) {
    for (const name of analyze(code, file).logicNames) names.add(name)
  }
  const keys = new Set<string>()
  for (const [file, code] of sources) {
    for (const key of analyze(code, file, { logicNames: names }).logicKeys) keys.add(key)
  }
  return { keys, names }
}

export function readTitle(): string | undefined {
  const html = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8')
  return html.match(/<title>([^<]*)<\/title>/)?.[1].trim()
}

const ROUTES_DIR = path.join(SRC_DIR, 'routes', '_authenticated')
const IMPORT_RE = /(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g
const RESOLVE_SUFFIXES = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']

function resolveImport(from: string, spec: string, known: Set<string>): string | undefined {
  let base: string
  if (spec.startsWith('@/')) base = path.join(SRC_DIR, spec.slice(2))
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec)
  else return undefined
  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = path.resolve(base + suffix)
    if (known.has(candidate)) return candidate
  }
  return undefined
}

function reachable(entries: string[], known: Set<string>): Set<string> {
  const seen = new Set<string>()
  const stack = [...entries]
  while (stack.length) {
    const file = stack.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    for (const match of fs.readFileSync(file, 'utf8').matchAll(IMPORT_RE)) {
      const target = resolveImport(file, match[1] ?? match[2], known)
      if (target) stack.push(target)
    }
  }
  return seen
}

export function routeFiles(route: string, files: string[]): Set<string> {
  const known = new Set(files.map((file) => path.resolve(file)))
  const entries = [...known].filter((file) => {
    const rel = path.relative(ROUTES_DIR, file).replace(/\\/g, '/')
    return rel === `${route}.tsx` || rel.startsWith(`${route}/`)
  })
  if (!entries.length) throw new Error(`vm2-i18n: route not found: ${route}`)
  const result = reachable(entries, known)
  for (const file of reachable([path.join(ROUTES_DIR, 'route.tsx')].filter((f) => known.has(f)), known)) {
    result.delete(file)
  }
  return result
}
