import path from 'node:path'
import type { Plugin } from 'vite'
import { I18N_DIR, LOCALES_DIR, SRC_DIR, type Logic, loadConfig, scanLogic } from './project.ts'
import { RUNTIME_ID, isSourceFile, transformSource } from './transform.ts'

export function vm2I18n(): Plugin {
  const runtimeFile = path.join(I18N_DIR, 'runtime.ts')
  const srcPrefix = SRC_DIR.replace(/\\/g, '/') + '/'
  const localesPrefix = LOCALES_DIR.replace(/\\/g, '/') + '/'
  const enabled = !process.env.VITEST
  let logic: Logic = { keys: new Set(), names: new Set() }
  let config = loadConfig()

  return {
    name: 'vm2-i18n',
    enforce: 'pre',
    buildStart() {
      if (!enabled) return
      config = loadConfig()
      logic = scanLogic()
    },
    resolveId(id) {
      if (id === RUNTIME_ID) return runtimeFile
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
      const result = transformSource(code, file, {
        logicKeys: logic.keys,
        logicNames: logic.names,
        exclude: config.exclude,
        allow: config.allow,
      })
      for (const key of result.analysis.logicKeys) logic.keys.add(key)
      for (const name of result.analysis.logicNames) logic.names.add(name)
      if (result.code === null) return null
      return { code: result.code, map: null }
    },
  }
}
