import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  lineNumbers,
  keymap,
  drawSelection,
} from '@codemirror/view'
import { EditorState, Prec, type Extension } from '@codemirror/state'
import { history, defaultKeymap, historyKeymap, indentWithTab, isolateHistory } from '@codemirror/commands'
import {
  syntaxHighlighting,
  HighlightStyle,
  StreamLanguage,
  syntaxTree,
  bracketMatching,
} from '@codemirror/language'
import { lua } from '@codemirror/legacy-modes/mode/lua'
import { tags } from '@lezer/highlight'
import {
  autocompletion,
  closeCompletion,
  closeBrackets,
  closeBracketsKeymap,
  snippet,
  type CompletionResult,
  type CompletionContext,
} from '@codemirror/autocomplete'
import { searchKeymap } from '@codemirror/search'
import { callbackNames } from './love-signatures.ts'
import { luaHover, luaOptions, topicAt } from './lua-assist.ts'
import { receiverMethods, resolveModule } from './symbols.ts'
import { callHelp, currentCall } from './call-help.ts'
import { api } from './api.ts'
import { loaders, moduleName, type Proposal, analyze, task } from '../analysis/lua.ts'
import { decode, encode, paths, change, extension, type Entry } from '../project/model.ts'
import type { Session } from '../storage/session.ts'

const functions = Object.keys(api).filter((key) => !key.includes(':'))
function callback(label: string, detail: string) {
  const body = label + detail + '\n\t${}'
  return {
    option: { label, type: 'function', detail, info: api[label].text },
    block: snippet(body + '\nend'),
    beforeEnd: snippet(body),
  }
}
const callbacks = callbackNames.map((label) => {
  const detail = api[label].signatures![0].split(' → ')[0]
  return callback(label, detail)
})

export function completion(context: CompletionContext, available: string[]): CompletionResult | null {
  const { state, pos } = context
  const token = syntaxTree(state).resolveInner(pos, -1).name
  if (/comment/i.test(token)) return null
  const match = context.matchBefore(/(?:require|(?:love\.)?\w+\.\w+)\s*\(?\s*["'][^"'\n]*/)
  if (match) {
    const [name, quote, prefix] = match.text.split(/(["'])/)
    const fn = resolveModule(state, match.from, name.trim().replace(/\($/, '').trim())
    const projectPath =
      /^love\.filesystem\.(read|load|lines|getInfo|getRealDirectory|newFile|newFileData)$/.test(fn)
    if (!projectPath && !Object.hasOwn(loaders, fn)) return null
    const options = available
      .filter((path) => projectPath || loaders[fn].includes(extension(path)))
      .map((path) => {
        const label = fn === 'require' ? moduleName(path) : path
        return {
          label,
          detail: fn === 'require' ? path : undefined,
          type: 'file',
          apply: label + (state.sliceDoc(pos, pos + 1) === quote ? '' : quote),
        }
      })
      .filter((opt) => opt.label.startsWith(prefix))
    return { from: pos - prefix.length, options, filter: false }
  }
  if (/string/i.test(token)) return null
  const word = context.matchBefore(/[\w.:]+/)
  if (!word && !context.explicit) return null
  const typed = word?.text.split('..').at(-1) ?? ''
  const from = pos - typed.length
  const line = state.doc.lineAt(pos)
  const declaration = state.sliceDoc(line.from, from).match(/^([ \t]*)function[ \t]+$/)
  if (declaration && (/^love\.\w*$/.test(typed) || 'love'.startsWith(typed))) {
    // Preserve an existing parameter list or other code on the same line.
    const nameOnly = !!state.sliceDoc(pos, line.to).trim()
    const next = line.number < state.doc.lines ? state.doc.line(line.number + 1).text : ''
    const hasEnd = next.trimEnd() === declaration[1] + 'end'
    // Mouse coordinates must not hide a game object's existing x/y in the callback.
    const before = state.sliceDoc(Math.max(0, line.from - 8192), line.from)
    const hasPosition = /\blocal\s+(?:\w+\s*,\s*)*[xy]\b/.test(before)
    return {
      from,
      options: callbacks.map((item) => {
        const { label, detail } = item.option
        if (nameOnly) return item.option
        if (hasPosition && label.startsWith('love.mouse') && detail.startsWith('(x, y,'))
          item = callback(label, detail.replace('(x, y,', '(mx, my,'))
        return { ...item.option, apply: hasEnd ? item.beforeEnd : item.block }
      }),
    }
  }
  const prefix = resolveModule(state, pos, typed)
  const isLuaName = !prefix.startsWith('love') && !prefix.includes(':')
  const luaItems = isLuaName ? luaOptions(state, from, pos, typed, context.explicit) : []
  if (isLuaName && (!context.explicit || (luaItems.length && typed))) {
    return luaItems.length ? { from, options: luaItems } : null
  }
  const method = prefix.includes(':')
  const module = prefix.match(/^love\.\w+\./)?.[0]
  const keys = method ? receiverMethods(state, pos, prefix.split(':')[0]) : functions
  const options = keys
    .filter((key) =>
      module
        ? key.startsWith(module)
        : !prefix.startsWith('love.') || (key.startsWith('love.') && key.split('.').length === 2),
    )
    .map((key) => {
      const item = api[key]
      return {
        label: method
          ? key.split(':')[1]
          : module && prefix !== typed
            ? typed.split('.')[0] + '.' + key.slice(module.length)
            : key,
        type: item.module ? 'namespace' : 'function',
        boost: item.module ? 8 : 0,
        detail: item.module ? '모듈' : (method ? key.split(':')[0] + ' ' : '') + '(' + item.args + ')',
        info: item.text,
      }
    })
  return { from: method ? pos - prefix.split(':')[1].length : from, options: [...luaItems, ...options] }
}
const colors = HighlightStyle.define([
  { tag: tags.keyword, color: '#e8a2eb' },
  { tag: tags.comment, color: '#9293ad', fontStyle: 'italic' },
  { tag: tags.string, color: '#a2dcbb' },
  { tag: tags.number, color: '#ffbe86' },
  { tag: tags.standard(tags.variableName), color: '#89cdff' },
  { tag: tags.variableName, color: '#c9d7fb' },
  { tag: tags.bool, color: '#ffbe86' },
])
export type Position = { line: number; column: number; api?: string }
export class Editors {
  private views = new Map<string, EditorView>()
  private scroll = new Map<string, { top: number; left: number }>()
  private session: Pick<Session, 'project' | 'update'>
  onPosition = (_value: Position) => {}
  onOutline = () => {}
  onHelp = (_key?: string) => {}
  onPath = (_path: string) => {}
  composing = false
  constructor(session: Pick<Session, 'project' | 'update'>) {
    this.session = session
  }
  get(f: Entry) {
    let view = this.views.get(f.id)
    if (view && f.owner === 'generated' && view.state.doc.toString() !== decode(f.data)) {
      this.drop(f.id)
      view = undefined
    }
    if (view) return view
    const source = decode(f.data).replace(/\r\n?/g, '\n')
    const speed = source.indexOf('player.speed = 120')
    const editable = f.owner === 'user'
    const commit = (v: EditorView) => {
      const p = this.session.project
      const current = p.files.find((item) => item.id === f.id)
      if (!current || !editable) return
      const text = v.state.doc.toString()
      if (text !== decode(current.data))
        this.session.update(change(p, current.id, { path: current.path, data: encode(text) }))
    }
    const extensions: Extension[] = [
      EditorView.theme({}, { dark: true }),
      EditorState.tabSize.of(2),
      EditorState.readOnly.of(!editable),
      EditorView.editable.of(editable),
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      drawSelection(),
      history(),
      bracketMatching(),
      StreamLanguage.define(lua),
      syntaxHighlighting(colors),
      closeBrackets(),
      Prec.highest(
        EditorView.domEventHandlers({
          compositionstart: (_, v) => {
            this.composing = true
            closeCompletion(v)
            return false
          },
          compositionend: (_, v) => {
            this.composing = false
            queueMicrotask(() => commit(v))
            return false
          },
          click: (e, v) => {
            const pos = v.posAtCoords({ x: e.clientX, y: e.clientY })
            if (pos === null) return false
            const p = this.session.project,
              current = p.files.find((item) => item.id === f.id)
            if (!current) return false
            const ref = analyze(task(p, current)).refs.find(
              (r) => r.state === 'found' && pos >= r.from && pos < r.to,
            )
            if (ref) this.onPath(ref.target!)
            return false
          },
        }),
      ),
      luaHover,
      keymap.of([
        {
          key: 'Mod-Shift-o',
          run: (view) => {
            closeCompletion(view)
            this.onOutline()
            return true
          },
        },
        {
          key: 'F1',
          run: (view) => {
            closeCompletion(view)
            this.onHelp(this.topic(view))
            return true
          },
        },
      ]),
      callHelp,
      autocompletion({
        override: [(ctx) => (this.composing ? null : completion(ctx, paths(this.session.project)))],
      }),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
      EditorView.updateListener.of((u) => {
        if (u.docChanged && !this.composing) commit(u.view)
        if (u.docChanged || u.selectionSet) this.position(u.view)
      }),
    ]
    view = new EditorView({
      doc: source,
      selection: { anchor: speed < 0 ? 0 : speed + 'player.speed = '.length },
      extensions,
    })
    // Leave the browser IME's native Enter behavior intact. Skip editor shortcuts.
    view.contentDOM.addEventListener(
      'keydown',
      (event) => {
        if (event.isComposing || this.composing || event.keyCode === 229) event.stopImmediatePropagation()
      },
      true,
    )
    this.views.set(f.id, view)
    return view
  }
  attach(f: Entry, parent: HTMLDivElement) {
    const view = this.get(f)
    parent.replaceChildren(view.dom)
    const scroll = this.scroll.get(f.id)
    if (scroll) {
      view.scrollDOM.scrollTop = scroll.top
      view.scrollDOM.scrollLeft = scroll.left
    }
    view.requestMeasure()
    this.position(view)
    return () => {
      this.scroll.set(f.id, { top: view.scrollDOM.scrollTop, left: view.scrollDOM.scrollLeft })
      view.dom.remove()
    }
  }
  topic(v: EditorView) {
    return topicAt(v.state, v.state.selection.main.head)?.key ?? currentCall(v.state)?.api
  }
  position(v: EditorView) {
    const pos = v.state.selection.main.head
    const line = v.state.doc.lineAt(pos)
    this.onPosition({
      line: line.number,
      column: pos - line.from + 1,
      api: this.topic(v),
    })
  }
  navigate(f: Entry, line: number, column = 0) {
    const view = this.get(f)
    const target = view.state.doc.line(Math.min(line, view.state.doc.lines))
    const anchor = Math.min(target.to, target.from + column)
    view.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: 'center' }) })
    view.focus()
  }
  jump(f: Entry, line?: number) {
    const v = this.get(f)
    if (line) {
      const target = v.state.doc.line(Math.min(v.state.doc.lines, line))
      v.dispatch({
        selection: { anchor: target.from, head: target.to },
        effects: EditorView.scrollIntoView(target.from, { y: 'center' }),
      })
    }
    v.focus()
    this.position(v)
  }
  apply(proposal: Proposal & { changes?: { from: number; to: number; insert: string }[] }) {
    const f = this.session.project.files.find((f) => f.id === proposal.id)
    if (
      !f ||
      f.owner !== 'user' ||
      !proposal.after ||
      proposal.revision !== this.session.project.revision ||
      this.composing
    )
      return false
    const v = this.get(f)
    if (v.state.doc.toString() !== proposal.before) return false
    v.dispatch({
      changes: proposal.changes ?? { from: 0, to: v.state.doc.length, insert: proposal.after },
      selection: { anchor: Math.max(0, proposal.cursor ?? 0) },
      annotations: isolateHistory.of('full'),
      scrollIntoView: true,
    })
    return true
  }
  drop(id: string) {
    this.views.get(id)?.destroy()
    this.views.delete(id)
    this.scroll.delete(id)
  }
  destroy() {
    for (const id of this.views.keys()) this.drop(id)
  }
}
