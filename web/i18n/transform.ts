import ts from 'typescript'

export const TR_FN = '__vm2tr'
export const TRX_FN = '__vm2trx'
export const RUNTIME_ID = 'virtual:vm2-i18n'
export const SWITCH_ID = 'virtual:vm2-i18n-switch'

const SWITCH_TAG = 'Vm2LanguageSwitch'
const THEME_TAG = 'ThemeSwitch'
const THEME_MODULE = '@/components/theme-switch'

const HAN = /\p{Script=Han}/u

const INLINE_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'br',
  'code',
  'em',
  'i',
  'kbd',
  'mark',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'Link',
])

const LOGIC_METHODS = new Set([
  'includes',
  'startsWith',
  'endsWith',
  'indexOf',
  'lastIndexOf',
  'split',
  'replace',
  'replaceAll',
  'match',
  'matchAll',
  'search',
  'localeCompare',
  'has',
  'get',
  'set',
  'delete',
  'add',
])

const ARRAY_LOGIC_METHODS = new Set(['includes', 'indexOf', 'lastIndexOf'])

const SKIP_PROPERTY_VALUES = new Set(['value', 'key', 'id'])

const SKIP_JSX_ATTRS = new Set([
  'key',
  'value',
  'defaultValue',
  'id',
  'name',
  'to',
  'href',
  'src',
  'className',
  'type',
  'htmlFor',
  'mode',
  'variant',
  'pattern',
])

const SKIP_CALLEES = new Set(['console', 'RegExp'])

export type Edit = { start: number; end: number; text: string }

export type Occurrence = { key: string; line: number }

export type Analysis = {
  edits: Edit[]
  keys: Occurrence[]
  logicKeys: Set<string>
  logicNames: Set<string>
  skipped: Occurrence[]
  forced: Set<string>
  wrapped: Set<string>
  injected: number
}

export type Options = {
  logicKeys?: ReadonlySet<string>
  logicNames?: ReadonlySet<string>
  exclude?: ReadonlySet<string>
  allow?: ReadonlySet<string>
  fileAllow?: ReadonlySet<string>
  runtime?: ReadonlySet<string>
  languageSwitch?: boolean
}

export function hasHan(text: string): boolean {
  return HAN.test(text)
}

function unwrap(node: ts.Node): ts.Node {
  let cur = node
  while (
    cur.parent &&
    (ts.isParenthesizedExpression(cur.parent) ||
      ts.isAsExpression(cur.parent) ||
      ts.isSatisfiesExpression(cur.parent) ||
      ts.isTypeAssertionExpression(cur.parent) ||
      ts.isNonNullExpression(cur.parent))
  ) {
    cur = cur.parent
  }
  return cur
}

function calleeName(expr: ts.Expression): string | undefined {
  if (ts.isIdentifier(expr)) return expr.text
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text
  return undefined
}

function rootIdentifier(expr: ts.Expression): string | undefined {
  let cur: ts.Expression = expr
  while (ts.isPropertyAccessExpression(cur) || ts.isCallExpression(cur)) {
    cur = ts.isCallExpression(cur) ? cur.expression : cur.expression
  }
  return ts.isIdentifier(cur) ? cur.text : undefined
}

function isNameOf(node: ts.Node, parent: ts.Node): boolean {
  return (
    (ts.isPropertyAssignment(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isEnumMember(parent) ||
      ts.isGetAccessorDeclaration(parent) ||
      ts.isSetAccessorDeclaration(parent)) &&
    parent.name === node
  )
}

function isLogicContext(node: ts.Node): boolean {
  const self = unwrap(node)
  const parent = self.parent
  if (!parent) return false

  if (ts.isBinaryExpression(parent)) {
    const op = parent.operatorToken.kind
    if (
      op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      op === ts.SyntaxKind.EqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsToken ||
      (op === ts.SyntaxKind.InKeyword && parent.left === self)
    ) {
      return true
    }
  }
  if (ts.isCaseClause(parent) && parent.expression === self) return true
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === self) {
    return true
  }
  if (isNameOf(self, parent) || ts.isComputedPropertyName(parent)) return true

  if (ts.isCallExpression(parent) && parent.arguments.includes(self as ts.Expression)) {
    const name = calleeName(parent.expression)
    if (name && LOGIC_METHODS.has(name)) return true
  }
  if (ts.isNewExpression(parent)) {
    const name = calleeName(parent.expression)
    if (name === 'RegExp') return true
  }

  if (ts.isArrayLiteralExpression(parent)) {
    const arr = unwrap(parent)
    const holder = arr.parent
    if (
      holder &&
      ts.isPropertyAccessExpression(holder) &&
      holder.expression === arr &&
      ARRAY_LOGIC_METHODS.has(holder.name.text)
    ) {
      return true
    }
    if (holder && ts.isNewExpression(holder)) {
      const name = calleeName(holder.expression)
      if (name === 'Set' || name === 'Map') return true
    }
  }
  return false
}

function refName(node: ts.Node): string | undefined {
  if (ts.isIdentifier(node)) return node.text
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
    return `${node.expression.text}.${node.name.text}`
  }
  return undefined
}

function isLogicRef(node: ts.Node): boolean {
  const self = unwrap(node)
  const parent = self.parent
  if (!parent) return false
  if (ts.isBinaryExpression(parent)) {
    const op = parent.operatorToken.kind
    return (
      op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      op === ts.SyntaxKind.EqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsToken
    )
  }
  if (ts.isCaseClause(parent) && parent.expression === self) return true
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === self) return true
  if (ts.isCallExpression(parent) && parent.arguments.includes(self as ts.Expression)) {
    const name = calleeName(parent.expression)
    return !!name && LOGIC_METHODS.has(name)
  }
  if (
    ts.isPropertyAccessExpression(parent) &&
    parent.expression === self &&
    (ARRAY_LOGIC_METHODS.has(parent.name.text) ||
      parent.name.text === 'has' ||
      parent.name.text === 'get') &&
    ts.isCallExpression(parent.parent)
  ) {
    return true
  }
  return false
}

function propertyNameText(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return undefined
}

function isExported(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  )
}

function variableIsExported(decl: ts.VariableDeclaration): boolean {
  const statement = decl.parent?.parent
  return !!statement && ts.isVariableStatement(statement) && isExported(statement)
}

type Owner = { base: string; name: string; exported: boolean }

function declarationOwner(node: ts.Node): Owner | undefined {
  let cur = unwrap(node)
  const firstParent = cur.parent
  if (firstParent && ts.isArrayLiteralExpression(firstParent)) {
    const isPairKey = firstParent.elements[0] === cur
    cur = unwrap(firstParent)
    const outer = cur.parent
    if (isPairKey && outer && ts.isArrayLiteralExpression(outer)) {
      const map = unwrap(outer).parent
      if (map && ts.isNewExpression(map) && calleeName(map.expression) === 'Map') cur = unwrap(map)
    } else if (outer && ts.isNewExpression(outer) && calleeName(outer.expression) === 'Set') {
      cur = unwrap(outer)
    }
  }
  const parent = cur.parent
  if (!parent) return undefined
  if (ts.isVariableDeclaration(parent) && parent.initializer === cur && ts.isIdentifier(parent.name)) {
    const base = parent.name.text
    return { base, name: base, exported: variableIsExported(parent) }
  }
  if (ts.isPropertyAssignment(parent) && parent.initializer === cur) {
    const prop = propertyNameText(parent.name)
    const holder = unwrap(parent.parent).parent
    if (prop && holder && ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name)) {
      const base = holder.name.text
      return { base, name: `${base}.${prop}`, exported: variableIsExported(holder) }
    }
  }
  if (ts.isEnumMember(parent) && parent.initializer === cur) {
    const prop = propertyNameText(parent.name)
    const base = parent.parent.name.text
    if (prop) return { base, name: `${base}.${prop}`, exported: isExported(parent.parent) }
  }
  return undefined
}

function importedNames(source: ts.SourceFile): Set<string> {
  const names = new Set<string>()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue
    const clause = statement.importClause
    if (clause.name) names.add(clause.name.text)
    const bindings = clause.namedBindings
    if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text)
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) names.add(element.name.text)
    }
  }
  return names
}

function containsJsx(node: ts.Node): boolean {
  let found = false
  const walk = (n: ts.Node): void => {
    if (found) return
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) {
      found = true
      return
    }
    ts.forEachChild(n, walk)
  }
  walk(node)
  return found
}

function jsxTagName(node: ts.JsxElement | ts.JsxSelfClosingElement): string {
  const tag = ts.isJsxElement(node) ? node.openingElement.tagName : node.tagName
  return tag.getText()
}

function isRunMember(node: ts.JsxChild): boolean {
  if (ts.isJsxText(node)) return true
  if (ts.isJsxExpression(node)) return !node.expression || !containsJsx(node.expression)
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    return INLINE_TAGS.has(jsxTagName(node))
  }
  return false
}

function importsNamed(source: ts.SourceFile, name: string, from: string): boolean {
  return source.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false
    if (statement.moduleSpecifier.text !== from) return false
    const bindings = statement.importClause?.namedBindings
    return (
      !!bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) => element.name.text === name && !element.propertyName)
    )
  })
}

function isValueRead(node: ts.Node): boolean {
  const parent = node.parent
  if (!parent) return false
  if (ts.isPropertyAccessExpression(parent) && parent.expression === node) return false
  if (ts.isElementAccessExpression(parent) && parent.expression === node) return false
  if ((ts.isCallExpression(parent) || ts.isNewExpression(parent)) && parent.expression === node) return false
  if (ts.isShorthandPropertyAssignment(parent)) return false
  if (
    ts.isBinaryExpression(parent) &&
    parent.left === node &&
    parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  ) {
    return false
  }
  return !isLogicRef(node)
}

function isLocalSkip(node: ts.Node, keepProperty = false): boolean {
  const self = unwrap(node)
  const parent = self.parent
  if (!parent) return true

  if (
    ts.isImportDeclaration(parent) ||
    ts.isExportDeclaration(parent) ||
    ts.isExternalModuleReference(parent) ||
    ts.isLiteralTypeNode(parent) ||
    ts.isImportTypeNode(parent) ||
    ts.isModuleDeclaration(parent)
  ) {
    return true
  }
  if (
    !keepProperty &&
    ts.isPropertyAssignment(parent) &&
    parent.initializer === self &&
    ts.isIdentifier(parent.name) &&
    SKIP_PROPERTY_VALUES.has(parent.name.text)
  ) {
    return true
  }
  if (ts.isJsxAttribute(parent)) {
    const name = parent.name.getText()
    if (SKIP_JSX_ATTRS.has(name) || name.startsWith('data-')) return true
  }
  for (let cur: ts.Node | undefined = parent; cur; cur = cur.parent) {
    if (ts.isCallExpression(cur) || ts.isNewExpression(cur)) {
      const root = rootIdentifier(cur.expression)
      if (root && SKIP_CALLEES.has(root)) return true
    }
    if (ts.isTaggedTemplateExpression(cur)) return true
    if (ts.isBlock(cur) || ts.isSourceFile(cur)) break
  }
  return false
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1] === 'x' || body[1] === 'X'
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITIES[body.toLowerCase()] ?? m
  })
}

function cleanJsxText(raw: string): string {
  const lines = raw.split(/\r\n|\n|\r/)
  if (lines.length === 1) return raw
  const parts: string[] = []
  lines.forEach((line, i) => {
    let text = line.replace(/\t/g, ' ')
    if (i !== 0) text = text.replace(/^[ ]+/, '')
    if (i !== lines.length - 1) text = text.replace(/[ ]+$/, '')
    if (text) parts.push(text)
  })
  return parts.join(' ')
}

function templateKey(node: ts.TemplateExpression): string {
  let key = node.head.text
  node.templateSpans.forEach((span, i) => {
    key += `{${i}}` + span.literal.text
  })
  return key
}

export function scriptKind(fileName: string): ts.ScriptKind {
  return fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
}

export function analyze(code: string, fileName: string, options: Options = {}): Analysis {
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(fileName)
  )
  const edits: Edit[] = []
  const keys: Occurrence[] = []
  const skipped: Occurrence[] = []
  const logicKeys = new Set<string>()
  const logicNames = new Set<string>()
  const globalLogic = options.logicKeys ?? new Set<string>()
  const globalNames = options.logicNames ?? new Set<string>()
  const exclude = options.exclude ?? new Set<string>()
  const allow = options.allow ?? new Set<string>()
  const fileAllow = options.fileAllow ?? new Set<string>()
  const runtime = options.runtime ?? new Set<string>()
  const forced = new Set<string>()
  const wrapped = new Set<string>()
  let injected = 0

  const lineOf = (pos: number) => source.getLineAndCharacterOfPosition(pos).line + 1
  const filePath = fileName.replace(/\\/g, '/').toLowerCase()
  const imported = importedNames(source)
  const scoped = (name: string) => `${filePath}#${name}`
  const injectSwitch = !!options.languageSwitch && importsNamed(source, THEME_TAG, THEME_MODULE)

  const accept = (node: ts.Node, key: string): boolean => {
    if (!hasHan(key)) return false
    const isForced = fileAllow.has(key)
    const owner = declarationOwner(node)
    const ownerIsLogic =
      owner !== undefined &&
      (globalNames.has(scoped(owner.name)) || (owner.exported && globalNames.has(owner.name)))
    if (isLogicContext(node) || (ownerIsLogic && !isForced)) {
      logicKeys.add(key)
      skipped.push({ key, line: lineOf(node.getStart(source)) })
      return false
    }
    if (
      isLocalSkip(node, isForced) ||
      exclude.has(key) ||
      (globalLogic.has(key) && !allow.has(key) && !isForced)
    ) {
      skipped.push({ key, line: lineOf(node.getStart(source)) })
      return false
    }
    if (isForced) forced.add(key)
    keys.push({ key, line: lineOf(node.getStart(source)) })
    return true
  }

  const call = (key: string) => `${TR_FN}(${JSON.stringify(key)})`

  const visitChildren = (children: ts.NodeArray<ts.JsxChild>): void => {
    let i = 0
    while (i < children.length) {
      if (!isRunMember(children[i])) {
        visit(children[i])
        i++
        continue
      }
      let j = i
      while (j < children.length && isRunMember(children[j])) j++
      visitRun(children.slice(i, j))
      i = j
    }
  }

  const visitRun = (run: ts.JsxChild[]): void => {
    let text = ''
    const holes: ts.Node[] = []
    for (const child of run) {
      if (ts.isJsxText(child)) {
        text += decodeEntities(cleanJsxText(child.getText(source)))
      } else if (ts.isJsxExpression(child)) {
        const expr = child.expression
        if (!expr) continue
        if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
          text += expr.text
        } else {
          text += `{${holes.length}}`
          holes.push(expr)
        }
      } else {
        text += `{${holes.length}}`
        holes.push(child)
      }
    }
    const key = text.trim()
    const first = run[0]
    const last = run[run.length - 1]
    if (!hasHan(key)) {
      for (const child of run) visit(child)
      return
    }
    if (!accept(first, key)) {
      holes.forEach(visit)
      return
    }
    const lead = text.slice(0, text.length - text.trimStart().length)
    const trail = text.slice(text.trimEnd().length)
    const start = first.pos
    const end = last.end
    if (holes.length === 0) {
      const parts = [lead && JSON.stringify(lead), call(key), trail && JSON.stringify(trail)].filter(Boolean)
      edits.push({ start, end, text: `{${parts.join(' + ')}}` })
      return
    }
    const leadText = lead ? `{${JSON.stringify(lead)}}` : ''
    const trailText = trail ? `{${JSON.stringify(trail)}}` : ''
    edits.push({
      start,
      end: holes[0].getStart(source),
      text: `${leadText}{${TRX_FN}(${JSON.stringify(key)}, [`,
    })
    holes.forEach((hole, i) => {
      const next = holes[i + 1]
      edits.push({
        start: hole.getEnd(),
        end: next ? next.getStart(source) : end,
        text: next ? ', ' : `])}${trailText}`,
      })
      visit(hole)
    })
  }

  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) || ts.isPropertyAccessExpression(node)) {
      const name = refName(node)
      if (name && isLogicRef(node)) {
        const base = name.split('.')[0]
        logicNames.add(imported.has(base) ? name : scoped(name))
      }
      const text = node.getText(source)
      if (runtime.has(text) && isValueRead(node)) {
        wrapped.add(text)
        edits.push({ start: node.getStart(source), end: node.getEnd(), text: `${TR_FN}(${text})` })
        return
      }
    }

    if (injectSwitch && ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === THEME_TAG) {
      injected++
      edits.push({
        start: node.getStart(source),
        end: node.getEnd(),
        text: `<span className='inline-flex items-center gap-1'><${SWITCH_TAG} />${node.getText(source)}</span>`,
      })
      return
    }

    if (ts.isJsxElement(node)) {
      visit(node.openingElement)
      visitChildren(node.children)
      return
    }
    if (ts.isJsxFragment(node)) {
      visitChildren(node.children)
      return
    }

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (ts.isTaggedTemplateExpression(node.parent)) return
      if (accept(node, node.text)) {
        const replacement = ts.isJsxAttribute(node.parent) ? `{${call(node.text)}}` : call(node.text)
        edits.push({ start: node.getStart(source), end: node.getEnd(), text: replacement })
      }
      return
    }

    if (ts.isTemplateExpression(node) && !ts.isTaggedTemplateExpression(node.parent)) {
      const key = templateKey(node)
      if (accept(node, key)) {
        const spans = node.templateSpans
        edits.push({
          start: node.getStart(source),
          end: spans[0].expression.getStart(source),
          text: `${TR_FN}(${JSON.stringify(key)}, [`,
        })
        spans.forEach((span, i) => {
          const next = spans[i + 1]
          edits.push({
            start: span.expression.getEnd(),
            end: next ? next.expression.getStart(source) : node.getEnd(),
            text: next ? ', ' : '])',
          })
        })
      }
      ts.forEachChild(node, (child) => {
        if (ts.isTemplateSpan(child)) visit(child.expression)
      })
      return
    }

    if (ts.isJsxText(node)) {
      const raw = node.getText(source)
      if (!hasHan(raw)) return
      const cleaned = decodeEntities(cleanJsxText(raw))
      const key = cleaned.trim()
      if (accept(node, key)) {
        const lead = cleaned.slice(0, cleaned.length - cleaned.trimStart().length)
        const trail = cleaned.slice(cleaned.trimEnd().length)
        const parts = [lead && JSON.stringify(lead), call(key), trail && JSON.stringify(trail)].filter(
          Boolean
        )
        edits.push({ start: node.getStart(source), end: node.getEnd(), text: `{${parts.join(' + ')}}` })
      }
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return { edits, keys, logicKeys, logicNames, skipped, forced, wrapped, injected }
}

export function applyEdits(code: string, edits: Edit[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start)
  let out = code
  for (const edit of sorted) {
    const removed = out.slice(edit.start, edit.end)
    const newlines = (removed.match(/\r\n|\n|\r/g) ?? []).length
    out = out.slice(0, edit.start) + edit.text + '\n'.repeat(newlines) + out.slice(edit.end)
  }
  return out
}

export function transformSource(code: string, fileName: string, options: Options = {}) {
  const analysis = analyze(code, fileName, options)
  if (analysis.edits.length === 0) return { code: null, analysis }
  const body = applyEdits(code, analysis.edits)
  let header = `import { ${TR_FN}, ${TRX_FN} } from ${JSON.stringify(RUNTIME_ID)};`
  if (analysis.injected > 0) {
    header += `import { LanguageSwitch as ${SWITCH_TAG} } from ${JSON.stringify(SWITCH_ID)};`
  }
  return { code: header + body, analysis }
}

export function isSourceFile(fileName: string): boolean {
  const normalized = fileName.replace(/\\/g, '/')
  return (
    /\.(ts|tsx)$/.test(normalized) &&
    !normalized.endsWith('.d.ts') &&
    !/\.(test|spec)\.(ts|tsx)$/.test(normalized) &&
    !normalized.endsWith('routeTree.gen.ts')
  )
}
