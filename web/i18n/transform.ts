import ts from 'typescript'

export const TR_FN = '__vm2tr'
export const RUNTIME_ID = 'virtual:vm2-i18n'

const HAN = /\p{Script=Han}/u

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
  skipped: Occurrence[]
}

export type Options = {
  logicKeys?: ReadonlySet<string>
  exclude?: ReadonlySet<string>
  allow?: ReadonlySet<string>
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

function isLocalSkip(node: ts.Node): boolean {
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
  const globalLogic = options.logicKeys ?? new Set<string>()
  const exclude = options.exclude ?? new Set<string>()
  const allow = options.allow ?? new Set<string>()

  const lineOf = (pos: number) => source.getLineAndCharacterOfPosition(pos).line + 1

  const accept = (node: ts.Node, key: string): boolean => {
    if (!hasHan(key)) return false
    if (isLogicContext(node)) {
      logicKeys.add(key)
      skipped.push({ key, line: lineOf(node.getStart(source)) })
      return false
    }
    if (isLocalSkip(node) || exclude.has(key) || (globalLogic.has(key) && !allow.has(key))) {
      skipped.push({ key, line: lineOf(node.getStart(source)) })
      return false
    }
    keys.push({ key, line: lineOf(node.getStart(source)) })
    return true
  }

  const call = (key: string) => `${TR_FN}(${JSON.stringify(key)})`

  const visit = (node: ts.Node): void => {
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
  return { edits, keys, logicKeys, skipped }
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
  const header = `import { ${TR_FN} } from ${JSON.stringify(RUNTIME_ID)};`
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
