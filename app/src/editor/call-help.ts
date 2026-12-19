import { Prec, StateEffect, StateField, type EditorState } from '@codemirror/state'
import { EditorView, keymap, showTooltip } from '@codemirror/view'
import { closeCompletion, currentCompletions } from '@codemirror/autocomplete'
import { callAt, type Call } from './calls.ts'

const graphics: Record<string, string> = {
  x: '가로 위치',
  y: '세로 위치',
  width: '너비',
  height: '높이',
  radius: '반지름',
  text: '화면에 표시할 글자',
  limit: '줄을 바꿀 너비',
  align: '글자 정렬 방식',
  sx: '가로 배율',
  sy: '세로 배율',
  ox: '가로 기준점',
  oy: '세로 기준점',
  drawable: '그릴 이미지나 객체',
  filename: '프로젝트 안의 파일 경로',
}
function explain(call: Call) {
  const name = call.args[call.active]
  const key = call.api ?? ''
  if (name === '...') return '여러 값을 쉼표로 이어 쓸 수 있어요'
  if (call.type === 'DrawMode') return '"fill"로 채우거나 "line"으로 윤곽만 그려요'
  if (call.type === 'KeyConstant') return '확인할 키 이름을 따옴표로 감싸세요'
  if (call.type === 'SourceType') return '효과음은 "static", 긴 음악은 "stream"'
  if (key.startsWith('love.graphics.')) {
    if (/\.(setColor|setBackgroundColor)$/.test(key))
      return (
        {
          red: '빨강 (0~1)',
          green: '초록 (0~1)',
          blue: '파랑 (0~1)',
          alpha: '불투명도 (0~1)',
          rgba: '색상 값이 담긴 테이블',
        } as Record<string, string>
      )[name]
    if (name === 'r' && call.args.includes('sx')) return '회전 각도 (라디안)'
    if (name === 'size' && key.endsWith('.newFont')) return '글자 크기'
    return graphics[name]
  }
  if (key.startsWith('love.filesystem.')) {
    if (['name', 'filename', 'filepath'].includes(name)) return '파일 이름과 상대 경로'
    if (name === 'data') return '파일에 기록할 내용'
    if (name === 'size') return '바이트 수'
  }
}

function tooltip(view: EditorView) {
  const dom = document.createElement('div')
  dom.className = 'cm-callHelp'
  dom.setAttribute('role', 'tooltip')
  let last: Call | undefined
  function refresh() {
    const call = currentCall(view.state)
    if (
      !call ||
      (last &&
        call.name === last.name &&
        call.variant === last.variant &&
        call.index === last.index &&
        call.args.join() === last.args.join() &&
        call.api === last.api)
    )
      return
    last = call
    const code = document.createElement('code')
    code.append(call.name + '(')
    call.args.forEach((arg, i) => {
      if (i) code.append(', ')
      if (i === call.active) {
        const mark = document.createElement('mark')
        mark.textContent = arg
        code.append(mark)
      } else code.append(arg)
    })
    code.append(')')
    const detail = document.createElement('div')
    const fallback = call.fallback === 'all' ? '전체' : call.fallback
    const position = !call.args.length
      ? '매개변수 없음'
      : call.active >= call.args.length
        ? '이 호출 형식에는 ' + (call.index + 1) + '번째 매개변수가 없어요'
        : call.index + 1 + '번째'
    detail.textContent = [position, explain(call), call.type, fallback && '기본값 ' + fallback]
      .filter(Boolean)
      .join(' · ')
    if (call.count > 1) {
      const next = document.createElement('span')
      next.textContent = call.variant + 1 + '/' + call.count + '  Ctrl+Shift+Space'
      detail.append(next)
    }
    dom.replaceChildren(code, detail)
  }
  refresh()
  return {
    dom,
    update: refresh,
    offset: { x: 0, y: 6 },
    getCoords(pos: number) {
      const caret = view.coordsAtPos(pos)
      if (!caret) return { top: -1, bottom: -1, left: -1, right: -1 }
      const bounds = view.scrollDOM.getBoundingClientRect()
      const left = Math.max(bounds.left + 4, Math.min(caret.left, bounds.right - dom.offsetWidth - 4))
      // Anchor the left edge inside the panel, but keep the caret in the
      // visible range when a narrow viewport puts that edge over the gutter.
      return { top: caret.top, bottom: caret.bottom, left, right: caret.right }
    },
  }
}

const focus = StateEffect.define<boolean>()
const action = StateEffect.define<'dismiss' | 'next'>()
type HelpState = { focused: boolean; call?: Call; hidden?: boolean; manual?: number }
const help = StateField.define<HelpState>({
  create: () => ({ focused: false }),
  update(previous, tr) {
    let { focused, hidden, manual } = previous
    for (const effect of tr.effects) {
      if (effect.is(focus)) focused = effect.value
      if (effect.is(action)) {
        if (effect.value === 'dismiss') hidden = true
        else {
          if (hidden == null && previous.call) manual = previous.call.variant + 1
          hidden = undefined
        }
      }
    }
    if (!focused || !tr.state.selection.main.empty) return { focused }
    if (
      !tr.docChanged &&
      !tr.selection &&
      focused === previous.focused &&
      !tr.effects.some((e) => e.is(action))
    )
      return previous
    const call = callAt(
      tr.state,
      tr.state.selection.main.head,
      previous.call && manual != null
        ? { open: previous.call.open, name: previous.call.name, variant: manual }
        : undefined,
    )
    if (!call) return { focused }
    if (call.open !== previous.call?.open || call.name !== previous.call?.name) {
      manual = undefined
      hidden = undefined
    }
    return { focused, call, hidden, manual }
  },
  provide: (field) =>
    showTooltip.compute([field], (state) => {
      const { call, hidden } = state.field(field)
      if (!call || hidden != null) return null
      return { pos: state.selection.main.head, above: true, create: tooltip }
    }),
})

export const currentCall = (state: EditorState) => state.field(help).call
export const callHelp = [
  EditorView.focusChangeEffect.of((_, focused) => focus.of(focused)),
  help,
  Prec.highest(
    keymap.of([
      {
        key: 'Escape',
        run(view) {
          const status = view.state.field(help)
          if (!status.call || status.hidden != null || currentCompletions(view.state).length) return false
          closeCompletion(view)
          view.dispatch({ effects: action.of('dismiss') })
          return true
        },
      },
      {
        key: 'Ctrl-Shift-Space',
        run(view) {
          if (!currentCall(view.state)) return false
          view.dispatch({ effects: action.of('next') })
          return true
        },
      },
    ]),
  ),
]
