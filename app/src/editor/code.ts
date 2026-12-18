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
  type CompletionResult,
  type CompletionContext,
} from '@codemirror/autocomplete'
import { searchKeymap } from '@codemirror/search'
import { api } from './api.ts'
import { loaders, moduleName, type Proposal, analyze, task } from '../analysis/lua.ts'
import { decode, encode, paths, change, extension, type Entry } from '../project/model.ts'
import type { Session } from '../storage/session.ts'

export function completion(context: CompletionContext, available: string[]): CompletionResult | null {
  const { state, pos } = context
  const token = syntaxTree(state).resolveInner(pos, -1).name
  if (/comment/i.test(token)) return null
  const match = context.matchBefore(/(?:require|love\.(?:audio|graphics)\.\w+)\s*\(?\s*["'][^"'\n]*/)
  if (match) {
    const [name, quote, prefix] = match.text.split(/(["'])/)
    const fn = name.trim().replace(/\($/, '').trim()
    if (!Object.hasOwn(loaders, fn)) return null
    const options = available
      .filter((path) => extension(path) === loaders[fn])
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
  const prefix = word?.text ?? ''
  if (!context.explicit && !prefix.startsWith('love') && !prefix.endsWith(':')) return null
  const method = prefix.includes(':')
  const options = Object.keys(api)
    .filter((key) => method === key.includes(':'))
    .map((key) => ({
      label: method ? key.split(':')[1] : key,
      type: 'function',
      detail: '(' + api[key].args + ')',
      info: api[key].text,
    }))
  return { from: method ? pos - prefix.split(':')[1].length : (word?.from ?? pos), options }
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
  position(v: EditorView) {
    const pos = v.state.selection.main.head
    const line = v.state.doc.lineAt(pos)
    const token = Array.from(line.text.matchAll(/(?:love\.[\w.]+|\w+:[\w]+)/g)).find(
      (m) => line.from + m.index! <= pos && line.from + m.index! + m[0].length >= pos,
    )?.[0]
    const method = token?.split(':')[1]
    const key = method ? Object.keys(api).find((name) => name.endsWith(':' + method)) : token
    this.onPosition({
      line: line.number,
      column: pos - line.from + 1,
      api: key && api[key] ? key : undefined,
    })
  }
  jump(f: Entry, line?: number) {
    const v = this.get(f)
    if (line) {
      const target = v.state.doc.line(Math.min(v.state.doc.lines, line))
      v.dispatch({ selection: { anchor: target.from, head: target.to }, scrollIntoView: true })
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
