import { MaximizeButton } from './layout.tsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Braces,
  Box,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns2,
  FileInput,
  FunctionSquare,
  GitBranch,
  Layers,
  ListTree,
  Repeat2,
  Search,
  Variable,
  X,
} from 'lucide-react'
import { containingItem, type OutlineKind, type OutlineItem } from '../analysis/outline.ts'
import type { Analysis } from '../analysis/lua.ts'
import type { Position } from '../editor/code.ts'
import './outline.css'

const icons = {
  callback: Layers,
  function: FunctionSquare,
  module: FileInput,
  variable: Variable,
  table: Braces,
  field: Box,
  branch: GitBranch,
  loop: Repeat2,
  block: Columns2,
}
const names: Record<OutlineKind, string> = {
  callback: 'LÖVE 콜백',
  function: '함수',
  module: '모듈',
  variable: '변수',
  table: '테이블',
  field: '필드',
  branch: '조건문',
  loop: '반복문',
  block: '블록',
}
const roles: Record<string, string> = {
  'love.load': '시작 준비',
  'love.draw': '화면 그리기',
  'love.update': '매 프레임 갱신',
  'love.keypressed': '키 누름',
  'love.keyreleased': '키 뗌',
  'love.mousepressed': '마우스 누름',
  'love.touchpressed': '화면 터치',
  'love.conf': '게임 설정',
  'love.quit': '게임 종료',
}
const role = (node: OutlineItem) => (node.kind === 'callback' ? roles[node.label.split('(')[0]] : undefined)
const isFunction = (node: OutlineItem) => node.kind === 'function' || node.kind === 'callback'
const empty: OutlineItem[] = []
type Row = { node: OutlineItem; depth: number; key: string; foldable: boolean; expanded: boolean }
function rowsOf(items: OutlineItem[], folded: Set<string>, query: string, functions: boolean) {
  const rows: Row[] = []
  const expandable: string[] = []
  function visit(list: OutlineItem[], depth: number, parent: string) {
    for (const [i, node] of list.entries()) {
      const key = parent + '/' + i
      const matches =
        !query || [node.label, names[node.kind], role(node)].join(' ').toLowerCase().includes(query)
      const show = matches && (!functions || isFunction(node))
      const foldable = !!node.children.length && !functions && !query
      if (foldable) expandable.push(key)
      const expanded = !folded.has(key) || !foldable
      const at = rows.length
      if (show) rows.push({ node, depth, key, foldable, expanded })
      if (node.children.length) visit(node.children, depth + Number(show && !query), key)
      if (!expanded) rows.length = at + 1
    }
  }
  visit(items, 0, '')
  return { rows, expandable }
}

export function Outline({
  path,
  analysis,
  pending,
  position,
  close,
  go,
}: {
  path: string
  analysis?: Analysis
  pending: boolean
  position: Position
  close: () => void
  go: (line: number, column?: number) => void
}) {
  const [search, setSearch] = useState('')
  const [functions, setFunctions] = useState(false)
  const [folded, setFolded] = useState(new Set<string>())
  const [choice, setChoice] = useState(-1)
  const list = useRef<HTMLDivElement>(null)
  const query = search.trim().toLowerCase()
  const items = analysis?.outline ?? empty
  const { rows, expandable } = useMemo(
    () => rowsOf(items, folded, query, functions),
    [items, folded, query, functions],
  )
  const current = containingItem(items, position.line, position.column, functions)
  const active = rows.some((r) => r.node === current)
    ? current
    : rows.find((r) => !r.expanded && containingItem([r.node], position.line, position.column))?.node
  const selected = Math.min(choice, rows.length - 1)
  const errorLine = analysis?.error ? analysis.refs.find((r) => r.from === 0 && r.to === 0)?.line : undefined
  const allFolded = expandable.length > 0 && expandable.every((key) => folded.has(key))
  useEffect(() => {
    if (pending) return
    const target =
      selected >= 0 ? list.current?.children[selected] : list.current?.querySelector('[aria-current]')
    target?.scrollIntoView({ block: 'nearest' })
  }, [active, query, selected, pending, functions])
  function jump(node: OutlineItem) {
    if (!pending) {
      setChoice(-1)
      go(node.line, node.targetColumn ?? node.column)
    }
  }
  return (
    <aside
      className="tree codeOutline"
      aria-label="코드 구조"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          if (search) {
            setSearch('')
            setChoice(-1)
          } else close()
        }
      }}
    >
      <div className="bar">
        <ListTree />
        코드 구조
        <MaximizeButton mode="tree" name="코드 구조" push />
        <button title="코드 구조 닫기" aria-label="코드 구조 닫기" onClick={close}>
          <X />
        </button>
      </div>
      <div className="outlinePath" title={path}>
        {path}
      </div>
      <label className="search">
        <Search />
        <input
          autoFocus={window.innerWidth > 1120}
          type="search"
          placeholder="이름·종류 검색"
          aria-label="코드 구조 검색"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setChoice(e.target.value.trim() ? 0 : -1)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !rows.length) return
            if (e.key === 'Enter') {
              e.preventDefault()
              jump(rows[Math.max(0, selected)].node)
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setChoice(
                ((selected < 0 && e.key === 'ArrowUp' ? 0 : selected) +
                  (e.key === 'ArrowDown' ? 1 : -1) +
                  rows.length) %
                  rows.length,
              )
            }
          }}
        />
      </label>
      <div className="outlineFilters">
        <button
          aria-pressed={!functions}
          onClick={() => {
            setFunctions(false)
            setChoice(query ? 0 : -1)
          }}
        >
          전체
        </button>
        <button
          aria-pressed={functions}
          onClick={() => {
            setFunctions(true)
            setChoice(query ? 0 : -1)
          }}
        >
          함수만
        </button>
        {!!expandable.length && (
          <button
            className="push"
            aria-label={allFolded ? '모두 펼치기' : '모두 접기'}
            title={allFolded ? '모두 펼치기' : '모두 접기'}
            onClick={() => setFolded(new Set(allFolded ? [] : expandable))}
          >
            {allFolded ? <ChevronsUpDown /> : <ChevronsDownUp />}
          </button>
        )}
      </div>
      {errorLine && !pending && (
        <button className="outlineWarning" title={analysis?.error} onClick={() => go(errorLine)}>
          {errorLine}행 구문 확인 · 선언만 표시
        </button>
      )}
      <div ref={list} className="outlineList" aria-busy={pending}>
        {rows.map(({ node, depth, key, foldable, expanded }, i) => {
          const Icon = icons[node.kind]
          const note = role(node)
          const line = node.line === node.endLine ? node.line + '행' : node.line + '~' + node.endLine + '행'
          return (
            <div
              key={key}
              className="outlineRow"
              data-kind={node.kind}
              data-choice={selected === i}
              style={{ paddingLeft: Math.min(depth, 5) * 12 + 3 }}
            >
              {foldable ? (
                <button
                  className="outlineFold"
                  aria-label={node.label + (expanded ? ' 접기' : ' 펼치기')}
                  aria-expanded={expanded}
                  onClick={() =>
                    setFolded((old) => {
                      const next = new Set(old)
                      if (expanded) next.add(key)
                      else next.delete(key)
                      return next
                    })
                  }
                >
                  <ChevronRight />
                </button>
              ) : (
                <span className="outlineIndent" />
              )}
              <button
                className="outlineJump"
                disabled={pending}
                aria-current={active === node ? 'location' : undefined}
                title={[names[node.kind], node.label, note, line].filter(Boolean).join(' · ')}
                onClick={() => jump(node)}
              >
                <Icon aria-hidden="true" />
                <span>
                  <code>{node.label}</code>
                  {note && <small>{note}</small>}
                </span>
                <small className="push">{node.line}</small>
              </button>
            </div>
          )
        })}
        {!rows.length && (
          <p>
            {pending
              ? '구조를 읽고 있어요…'
              : query
                ? '일치하는 항목이 없어요.'
                : functions
                  ? '이 파일에 함수가 없어요.'
                  : '변수나 함수, 조건문을 작성하면 이곳에 표시돼요.'}
          </p>
        )}
      </div>
      <div className="foot">
        {pending ? '갱신 중…' : rows.length + '개 표시'}
        <span className="push">{position.line}행</span>
      </div>
    </aside>
  )
}
