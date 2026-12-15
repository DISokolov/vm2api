import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, isSourceFile } from './transform.ts'

export const I18N_DIR = path.dirname(fileURLToPath(import.meta.url))
export const WEB_DIR = path.resolve(I18N_DIR, '..')
export const SRC_DIR = path.join(WEB_DIR, 'src')
export const LOCALES_DIR = path.join(I18N_DIR, 'locales')
export const LANGS = ['en', 'ru'] as const

export type Config = { exclude: Set<string>; allow: Set<string> }

export function loadConfig(): Config {
  const raw = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'config.json'), 'utf8')) as {
    exclude?: string[]
    allow?: string[]
  }
  return { exclude: new Set(raw.exclude ?? []), allow: new Set(raw.allow ?? []) }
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
