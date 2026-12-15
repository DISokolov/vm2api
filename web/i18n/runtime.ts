import { Fragment, type ReactNode, createElement } from 'react'

export type Lang = 'zh' | 'en' | 'ru'

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
]

type Dictionary = Record<string, string>

const STORAGE_KEY = 'vm2api.lang'

const dictionaries = import.meta.glob<Dictionary>('./locales/*.json', {
  eager: true,
  import: 'default',
})

function dictionary(lang: Lang): Dictionary {
  return dictionaries[`./locales/${lang}.json`] ?? {}
}

function isLang(value: unknown): value is Lang {
  return value === 'zh' || value === 'en' || value === 'ru'
}

function readStored(): Lang | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isLang(value) ? value : null
  } catch {
    return null
  }
}

function detect(): Lang {
  const stored = readStored()
  if (stored) return stored
  const preferred =
    typeof navigator === 'undefined'
      ? []
      : navigator.languages?.length
        ? navigator.languages
        : [navigator.language]
  for (const tag of preferred) {
    const base = String(tag || '').toLowerCase().split('-')[0]
    if (isLang(base)) return base
  }
  return 'en'
}

export const currentLang: Lang = detect()

const chain: Dictionary[] =
  currentLang === 'ru'
    ? [dictionary('ru'), dictionary('en')]
    : currentLang === 'en'
      ? [dictionary('en')]
      : []

function lookup(key: string): string {
  for (const dict of chain) {
    const value = dict[key]
    if (value) return value
  }
  return key
}

export function __vm2tr(key: string, args?: readonly unknown[]): string {
  const text = lookup(key)
  if (!args) return text
  return text.replace(/\{(\d+)\}/g, (match, index: string) => {
    const i = Number(index)
    return i < args.length ? String(args[i]) : match
  })
}

export function __vm2trx(key: string, args: readonly ReactNode[]): ReactNode {
  const parts: ReactNode[] = []
  lookup(key)
    .split(/\{(\d+)\}/)
    .forEach((part, i) => {
      if (i % 2 === 0) {
        if (part) parts.push(part)
      } else {
        const index = Number(part)
        parts.push(index < args.length ? args[index] : `{${part}}`)
      }
    })
  return createElement(Fragment, null, ...parts)
}

export function setLanguage(lang: Lang): void {
  if (lang === currentLang) return
  try {
    window.localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    return
  }
  window.location.reload()
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : currentLang
  if (document.title) document.title = __vm2tr(document.title)
}
