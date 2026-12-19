import path from 'node:path'
import type { Plugin } from 'vite'
import {
  I18N_DIR,
  LOCALES_DIR,
  SRC_DIR,
  type Logic,
  type RuleUsage,
  deadRules,
  loadConfig,
  recordUsage,
  relativeToWeb,
  scanLogic,
} from './project.ts'
import { RUNTIME_ID, SWITCH_ID, isSourceFile, transformSource } from './transform.ts'

export function vm2I18n(): Plugin {
  const runtimeFile = path.join(I18N_DIR, 'runtime.ts')
  const switchFile = path.join(I18N_DIR, 'language-switch.tsx')
  const srcPrefix = SRC_DIR.replace(/\\/g, '/') + '/'
  const localesPrefix = LOCALES_DIR.replace(/\\/g, '/') + '/'
  const enabled = !process.env.VITEST
  let logic: Logic = { keys: new Set(), names: new Set() }
  let config = loadConfig()
  let usage: RuleUsage = new Map()
  let injected = 0
  let building = false

  return {
    name: 'vm2-i18n',
    enforce: 'pre',
    configResolved(resolved) {
      building = resolved.command === 'build'
    },
    buildStart() {
      if (!enabled) return
      config = loadConfig()
      logic = scanLogic()
      usage = new Map()
      injected = 0
    },
    resolveId(id) {
      if (id === RUNTIME_ID) return runtimeFile
      if (id === SWITCH_ID) return switchFile
      return null
    },
    transform(code, id) {
      if (!enabled) return null
      const file = id.split('?')[0].replace(/\\/g, '/')
      if (file.startsWith(localesPrefix) && file.endsWith('.json')) {
        const dict = JSON.parse(code) as Record<string, string>
        const filled = Object.fromEntries(Object.entries(dict).filter(([, value]) => value))
        return { code: JSON.stringify(filled), map: null }
      }
      if (!file.startsWith(srcPrefix) || !isSourceFile(file)) return null
      const rel = relativeToWeb(file)
      const rule = config.files.get(rel)
      const result = transformSource(code, file, {
        logicKeys: logic.keys,
        logicNames: logic.names,
        exclude: config.exclude,
        allow: config.allow,
        fileAllow: rule?.allow,
        runtime: rule?.runtime,
        languageSwitch: true,
      })
      for (const key of result.analysis.logicKeys) logic.keys.add(key)
      for (const name of result.analysis.logicNames) logic.names.add(name)
      recordUsage(usage, rel, result.analysis.forced, result.analysis.wrapped)
      injected += result.analysis.injected
      if (result.code === null) return null
      return { code: result.code, map: null }
    },
    buildEnd(error) {
      if (!enabled || !building || error) return
      const problems = deadRules(config, usage)
      if (injected === 0) problems.push('language switch: no <ThemeSwitch /> from @/components/theme-switch found')
      if (problems.length) this.error(`vm2-i18n: ${problems.join('; ')}`)
    },
  }
}
