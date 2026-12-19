import { describe, expect, it } from 'vitest'
import { deadRules, recordUsage, type Config, type RuleUsage } from './project'
import { analyze, transformSource } from './transform'

const file = 'src/example.tsx'

describe('fileAllow', () => {
  const fileAllow = new Set(['可用'])

  it('translates a skipped property value only when allowed', () => {
    const source = `const option = { key: '可用' }`
    expect(transformSource(source, file).code).toBeNull()

    const { code, analysis } = transformSource(source, file, { fileAllow })
    expect(analysis.forced.has('可用')).toBe(true)
    expect(code).toContain('key: __vm2tr("可用")')
  })

  it('never translates a comparison operand', () => {
    const { code, analysis } = transformSource(`x === '可用'`, file, { fileAllow })
    expect(analysis.logicKeys.has('可用')).toBe(true)
    expect(analysis.forced.size).toBe(0)
    expect(code).toBeNull()
  })
})

describe('runtime', () => {
  const runtime = new Set(['c.label'])

  it('wraps a JSX value only with a matching rule', () => {
    const source = '<div>{c.label}</div>'
    expect(transformSource(source, file).code).toBeNull()

    const { code, analysis } = transformSource(source, file, { runtime })
    expect(analysis.wrapped.has('c.label')).toBe(true)
    expect(code).toContain('<div>{__vm2tr(c.label)}</div>')
  })

  it.each(['c.label = next', 'c.label.trim()'])('leaves %s intact', (source) => {
    const { code, analysis } = transformSource(source, file, { runtime })
    expect(analysis.wrapped.size).toBe(0)
    expect(code).toBeNull()
  })
})

describe('languageSwitch', () => {
  const source = `import { ThemeSwitch } from '@/components/theme-switch'
const view = <><ThemeSwitch /><ThemeSwitch /></>`

  it('imports the switch once and inserts it before each theme switch', () => {
    const { code, analysis } = transformSource(source, file, { languageSwitch: true })
    expect(analysis.injected).toBe(2)
    const header = code?.split('import { ThemeSwitch }')[0]
    expect(header).toContain('import { LanguageSwitch as Vm2LanguageSwitch } from "virtual:vm2-i18n-switch"')
    expect(code?.match(/virtual:vm2-i18n-switch/g)).toHaveLength(1)
    expect(code?.match(/<span[^>]*><Vm2LanguageSwitch \/><ThemeSwitch \/><\/span>/g)).toHaveLength(2)
  })

  it('does not inject by default', () => {
    expect(transformSource(source, file).code).toBeNull()
  })

  it('ignores a theme switch from another module', () => {
    const other = source.replace('@/components/theme-switch', './other')
    expect(transformSource(other, file, { languageSwitch: true }).code).toBeNull()
  })
})

it('reports only file rules missing from recorded usage', () => {
  const allow = new Set(['可用', '未使用'])
  const runtime = new Set(['c.label', 'c.title'])
  const config: Config = {
    exclude: new Set(),
    allow: new Set(),
    files: new Map([[file, { allow, runtime }]]),
  }
  const usage: RuleUsage = new Map()
  const { forced, wrapped } = analyze(`const option = { key: '可用', label: c.label }`, file, {
    fileAllow: allow,
    runtime,
  })
  recordUsage(usage, file, forced, wrapped)

  expect(deadRules(config, usage)).toEqual([`${file}: allow "未使用"`, `${file}: runtime c.title`])
})
