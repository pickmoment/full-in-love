import { masters } from '../course/master/index.ts'
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { CircleAlert, CornerDownLeft, Gamepad2, Play, Terminal, TriangleAlert, X } from 'lucide-react'
import { gameSaves } from '../storage/database.ts'
import { Controller, type Request } from '../runtime/controller.ts'
import { Output } from '../runtime/adapters/audio.ts'
import { connect } from '../runtime/link.ts'
import { keys, type Key, type Metric, type MetricReason } from '../runtime/protocol.ts'
import { locate, summary } from '../runtime/location.ts'
import { decode, paths, luaFiles, target, type Project, type Entry } from '../project/model.ts'
import type { Reference } from '../analysis/lua.ts'
import { missingMessage } from '../build/game.ts'

import { foundationProgress, flight, expedition } from '../course/foundation.ts'
import { practiceCourses } from '../course/advanced.ts'
import { genres } from '../course/genres.ts'
import { sizes, windowPoint, viewport } from '../runtime/viewport.ts'
import { MaximizeButton } from './layout.tsx'
type Row = { text: string; kind?: string }
type Log = { run: Request; rows: Row[] }
export class Preview {
  controller: Controller
  screen: HTMLDivElement | null = null
  logs: Log[] = []
  selected = 0
  issues = false
  output = new Output()
  notify = () => {}
  private unlockFailure?: { run: Request; text: string }
  constructor(projectId: string | undefined) {
    this.controller = new Controller({
      // Recipe previews have independent, temporary projects.
      loadSaves: async (id) => (id === projectId ? gameSaves(id) : undefined),
      connect,
      mount: ({ width, height }) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        this.screen!.replaceChildren(canvas)
        return canvas.transferControlToOffscreen()
      },
      release: () => {
        this.output.release()
        this.screen?.blur()
        this.screen?.replaceChildren()
      },
      audio: (message) => this.output.receive(message),
      log: (run, text, kind) => {
        let log = this.logs.find((l) => l.run.runId === run.runId)
        if (!log) {
          // Keep source identity for historical errors without pinning old media in the console.
          log = { run: { ...run, snapshot: { ...run.snapshot, files: luaFiles(run.snapshot) } }, rows: [] }
          this.logs.unshift(log)
          this.selected = run.runId
          this.issues = false
        }
        log.rows.push({ text, kind })
        if (this.unlockFailure?.run === run) {
          log.rows.push({ text: this.unlockFailure.text, kind: 'error' })
          this.unlockFailure = undefined
        }
        this.notify()
      },
      render: () => this.notify(),
    })
  }
  request(p: Project) {
    this.unlockFailure = undefined
    const unlocking = this.output.unlock()
    const run = this.controller.request(p)
    void unlocking.catch((e) => {
      const text = '소리 재생 실패 · ' + e
      if (this.controller.pending === run) this.unlockFailure = { run, text }
      if (this.controller.current !== run || this.controller.state === 'Stopping') return
      const log = this.logs.find((item) => item.run.runId === run.runId)
      log?.rows.push({ text, kind: 'error' })
      this.notify()
    })
    requestAnimationFrame(() => {
      if (this.controller.current) this.screen?.focus()
    })
  }
}
export function usePreview(projectId: string | undefined, initialMetrics = true) {
  const [, refresh] = useReducer((n) => n + 1, 0)
  const [preview] = useState(() => {
    const preview = new Preview(projectId)
    preview.controller.setMetricsEnabled(initialMetrics)
    return preview
  })
  useEffect(() => {
    preview.notify = refresh
    const blur = () => preview.controller.blur()
    const warn = (e: BeforeUnloadEvent) => {
      if (preview.controller.saving) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    const visibility = () => {
      blur()
      preview.controller.setVisibility(document.hidden)
    }
    preview.controller.setVisibility(document.hidden)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', visibility)
    const tick = setInterval(() => {
      if (preview.controller.current) refresh()
    }, 250)
    return () => {
      preview.notify = () => {}
      preview.controller.stop()
      preview.output.close()
      clearInterval(tick)
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [preview])
  return preview
}
type GameProps = {
  visible: boolean
  height?: number
  dismiss: () => void
  preview: Preview
  p: Project
  focus: (flag: boolean) => void
  edit: () => void
  run: () => void
}

const metricReason: Record<MetricReason, string> = {
  unsupported: '실행기 미지원',
  'invalid-sample': '유효한 표본 부족',
  'probe-error': '수집 오류',
}

function metricText<T>(metric: Metric<T>, format: (value: T) => string) {
  return metric.status === 'measured' ? format(metric.value) : `측정 불가 · ${metricReason[metric.reason]}`
}

function GamePerformance({ controller: c }: { controller: Controller }) {
  const report = c.metrics
  const status = c.metricsStatus
  const messages = {
    idle: '실행 후 측정',
    pending: '측정 대기',
    hidden: '측정 대기 · 탭 숨김',
    disabled: '측정 꺼짐',
    unsupported: `측정 불가 · ${metricReason.unsupported}`,
    'probe-error': `측정 불가 · ${metricReason['probe-error']}`,
  }
  const revision = c.current?.revision
  return (
    <div className="gamePerformance" data-metrics-state={status}>
      <label>
        <input
          type="checkbox"
          checked={c.metricsEnabled}
          onChange={(e) => c.setMetricsEnabled(e.target.checked)}
        />
        성능 측정
      </label>
      {status === 'reported' && report ? (
        <>
          <span className="muted">
            실행 v{revision} · 프레임 {report.lastFrame}
          </span>
          <dl className="metricValues">
            <div title="브라우저 게임 루프 완료 간격 기준">
              <dt>FPS</dt>
              <dd>{metricText(report.fps, (fps) => `${fps.toFixed(1)} fps`)}</dd>
            </div>
            <div title="브라우저 게임 루프 완료 간격의 중앙값과 95백분위수">
              <dt>프레임 시간 · 중앙값 / P95</dt>
              <dd>
                {metricText(
                  report.frameMs,
                  ({ median, p95 }) => `${median.toFixed(1)} / ${p95.toFixed(1)} ms`,
                )}
              </dd>
            </div>
            <div title="마지막 프레임에 LÖVE가 보고한 드로우콜">
              <dt>드로우콜</dt>
              <dd>{metricText(report.drawCalls, (calls) => calls.toLocaleString())}</dd>
            </div>
            <div title="LÖVE가 보고한 텍스처 메모리">
              <dt>텍스처 메모리</dt>
              <dd>
                {metricText(report.textureBytes, (bytes) =>
                  bytes >= 1048576
                    ? `${(bytes / 1048576).toFixed(1)} MiB`
                    : `${(bytes / 1024).toFixed(1)} KiB`,
                )}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <span className="muted">{status !== 'reported' && messages[status]}</span>
      )}
    </div>
  )
}

export function GameScreen({
  preview,
  focus,
  onEscape,
  children,
}: {
  preview: Preview
  focus?: (flag: boolean) => void
  onEscape: () => void
  children: ReactNode
}) {
  const c = preview.controller
  const current = c.current
  const outputWidth = c.actual?.width
  const outputHeight = c.actual?.height
  useEffect(() => {
    const canvas = preview.screen?.querySelector('canvas')
    if (!canvas || !outputWidth || !outputHeight) return
    const updateFilter = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const scale = Math.min(width / outputWidth, height / outputHeight) * window.devicePixelRatio
      // Resampling a smaller preview must preserve thin text strokes.
      canvas.classList.toggle('pixel-preview', scale >= 1)
    }
    const observer = new ResizeObserver(updateFilter)
    observer.observe(canvas)
    window.addEventListener('resize', updateFilter)
    updateFilter()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateFilter)
    }
  }, [preview, current, outputWidth, outputHeight])
  const active = c.state === 'Running'
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (e.type === 'keydown' && !e.repeat) onEscape()
      return
    }
    const name = (Object.keys(keys) as Key[]).find((k) => keys[k][0] === e.code)
    if (name) {
      e.preventDefault()
      if (!e.repeat) c.input(name, e.type === 'keydown')
    }
  }
  const pointer = (e: PointerEvent<HTMLDivElement>) => {
    const canvas = e.currentTarget.querySelector('canvas')
    if (!active || !canvas || !c.actual || !e.isPrimary) return
    const point = windowPoint(canvas.getBoundingClientRect(), c.actual, e.clientX, e.clientY)
    const phase =
      e.type === 'pointerdown'
        ? 'down'
        : e.type === 'pointermove'
          ? 'move'
          : e.type === 'pointerup'
            ? 'up'
            : 'cancel'
    if (phase === 'down' && e.button !== 0) return
    const cancel =
      !point ||
      phase === 'cancel' ||
      (phase === 'up' &&
        (point.x < 0 || point.y < 0 || point.x >= c.actual.width || point.y >= c.actual.height))
    if (
      c.pointer(
        e.pointerId,
        cancel ? 'cancel' : phase,
        cancel ? -1 : point.x,
        cancel ? -1 : point.y,
        e.pointerType === 'touch',
      ) &&
      phase === 'down'
    ) {
      e.currentTarget.focus()
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  const output = c.actual ?? current?.display ?? c.display
  return (
    <div className="display">
      <div
        className="screen"
        aria-label="게임 화면"
        style={{ '--screen-aspect': output.width / output.height } as CSSProperties}
        ref={(node) => {
          preview.screen = node
        }}
        tabIndex={0}
        onBlur={() => {
          c.blur()
          focus?.(false)
        }}
        onFocus={() => focus?.(true)}
        onPointerDown={pointer}
        onPointerMove={pointer}
        onPointerUp={pointer}
        onPointerCancel={pointer}
        onLostPointerCapture={pointer}
        onKeyDown={key}
        onKeyUp={key}
      />
      {!active && <div className="overlay">{children}</div>}
    </div>
  )
}

export function Game({ preview, p, focus, edit, run, visible, height, dismiss }: GameProps) {
  const c = preview.controller
  useEffect(() => {
    if (visible) return
    c.blur()
    preview.screen?.blur()
    focus(false)
  }, [visible, c, preview, focus])
  const current = c.current
  const active = c.state === 'Running'
  // Progress-only saves in a course keep the exact same game files.
  const stale =
    current?.projectId === p.projectId &&
    p.revision !== current.revision &&
    ((!p.advancedCourse &&
      p.starCourse === undefined &&
      p.rainCourse === undefined &&
      p.basicsCourse === undefined &&
      p.masterCourse === undefined &&
      p.genreCourse === undefined &&
      !p.assetLab &&
      p.assetCourse === undefined &&
      p.labCourse === undefined) ||
      current.snapshot.files !== p.files)
  const stalled = c.stalled(document.hidden)
  const size = c.display
  const phase = c.state === 'Building' ? '실행본 준비' : c.state === 'Stopping' ? '정지 중' : c.phase
  return (
    <section className="game" hidden={!visible} style={{ height: height ?? '100%' }}>
      <div className="bar">
        <Gamepad2 />
        <span>게임</span>
        <span className="muted">
          {current
            ? current.snapshot.name + ' · #' + current.runId + ' · v' + current.revision
            : 'LÖVE ' + target.loveVersion}
        </span>
        <button className="push" onClick={edit}>
          <CornerDownLeft />
          편집기로 <kbd>Esc</kbd>
        </button>
        <MaximizeButton mode="game" />
        <button aria-label="게임 닫기" title="게임 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
      <div className="outputSettings">
        <span>다음 실행</span>
        <select
          aria-label="출력 크기"
          value={size.width + '×' + size.height}
          onChange={(e) => {
            const [width, height] = e.target.value.split('×').map(Number)
            c.display = { ...size, width, height }
            preview.notify()
          }}
        >
          {sizes.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="화면 맞춤"
          value={+size.integer}
          onChange={(e) => {
            c.display = { ...size, integer: e.target.value === '1' }
            preview.notify()
          }}
        >
          <option value="0">Fit</option>
          <option value="1">정수 Fit</option>
        </select>
        {viewport(size).fallback && <span>소수 축소</span>}
        {active && c.actual && (
          <span className="green">
            현재 {c.actual.width}×{c.actual.height} {c.actual.integer ? '정수 Fit' : 'Fit'}
          </span>
        )}
      </div>
      <GameScreen preview={preview} focus={focus} onEscape={edit}>
        {current ? (
          <span>
            {phase} · {((performance.now() - current.started) / 1000).toFixed(1)}초
          </span>
        ) : (
          <button className="start" onClick={run}>
            <Play fill="currentColor" />
            게임 실행
          </button>
        )}
      </GameScreen>
      <GamePerformance controller={c} />
      <div className={'hint ' + (stale || stalled ? 'warning' : '')}>
        {stalled ? (
          <>
            <TriangleAlert />
            응답 없음 · 마지막 응답 {Math.floor((performance.now() - c.progress) / 1000)}초 전{' '}
            <button onClick={() => c.stop()}>정지</button>
          </>
        ) : stale ? (
          <>
            <span>{p.name.startsWith('예제 · ') ? '예제 변경 사항 있음' : '변경 사항 있음'}</span>
            <button onClick={run}>다시 실행</button>
          </>
        ) : p.assetLab?.id === 'island' ? (
          <span>Enter 또는 클릭으로 출발 · 방향키나 클릭으로 이동 · 완주 후 Enter로 새 판</span>
        ) : p.assetLab?.id === 'harbor' ? (
          <span>← → 이동 · Space 점프 · 위쪽 터치로 점프 · R 다시 출발 · 도착 후 Enter</span>
        ) : p.assetLab?.id === 'balance' ? (
          <span>{masters.reels.controls}</span>
        ) : p.assetCourse !== undefined || p.assetLab?.id === 'media' ? (
          <span>표본 클릭·터치 또는 Space로 채집 · 세 개를 모은 뒤 다시 시작</span>
        ) : p.masterCourse ? (
          <span>{masters[p.masterCourse.id].controls}</span>
        ) : p.genreCourse ? (
          <span>{genres[p.genreCourse.id].controls}</span>
        ) : p.labCourse !== undefined ? (
          <span>
            {foundationProgress(p) === 0
              ? '탐사차의 위치와 속도를 확인하세요.'
              : foundationProgress(p) < expedition.findIndex((s) => s.original === 5)
                ? '달 표면을 눌러 목표 깃발을 옮기세요.'
                : '클릭·터치로 목표 지정 · 방향키나 화면 아래 버튼으로 이동'}
          </span>
        ) : p.basicsCourse !== undefined ? (
          <span>
            {foundationProgress(p) < flight.findIndex((s) => s.original === 8)
              ? '실행 후 이름과 위치, 설정 속도를 확인하세요.'
              : '화면을 누르거나 터치해 출발하세요.'}
          </span>
        ) : p.advancedCourse ? (
          <span>{practiceCourses[p.advancedCourse.id].controls}</span>
        ) : p.rainCourse !== undefined ? (
          <span>좌우 방향키·클릭·터치로 이동 · 성공 후 Space 또는 터치로 새 판</span>
        ) : p.starCourse !== undefined ? (
          <span>
            {p.starCourse < 3
              ? '실행 후 수업에서 결과를 확인하세요.'
              : p.starCourse < 7
                ? '클릭하거나 터치해서 점수를 확인하세요.'
                : '별콩을 눌러 5점 모으기 · 성공 후 누르면 새 판'}
          </span>
        ) : p.files.some((f) => f.path === 'game/trail.lua') ? (
          <span>← → 또는 클릭·터치로 이동 · Space / ↑ 점프 · Enter 가기·닫기</span>
        ) : p.files.some((f) => f.path === 'game/dialogue.lua') ? (
          <span>방향키·클릭·터치로 이동 · Enter 가기/닫기 · Backspace 남기</span>
        ) : p.files.some((f) => f.path === 'game/move.lua') ? (
          <>
            <kbd>← ↑ ↓ →</kbd> 이동 <kbd>Space</kbd> 효과음
          </>
        ) : (
          '실행 후 게임 화면을 클릭하면 키를 입력할 수 있어요.'
        )}
      </div>
    </section>
  )
}
export type Location = { file: Entry; line: number }
export function Console({
  visible,
  dismiss,
  preview,
  p,
  refs,
  jump,
}: {
  preview: Preview
  p: Project
  refs: Reference[]
  visible: boolean
  dismiss: () => void
  jump: (loc: Location) => void
}) {
  const rows = useRef<HTMLDivElement>(null)
  const log = preview.logs.find((l) => l.run.runId === preview.selected)
  useEffect(() => {
    if (visible && rows.current && !preview.issues && log) {
      const error = rows.current.querySelector<HTMLElement>('.error')
      if (error) error.scrollIntoView({ block: 'nearest' })
      else rows.current.scrollTop = rows.current.scrollHeight
    }
  }, [visible, preview.selected, preview.issues, log?.rows.length])
  const problems = refs.filter((r) => r.state !== 'found')
  const missingMain = !p.files.some((f) => f.path === 'main.lua')
  const issues = problems.length + Number(missingMain)
  const toggle = (flag: boolean) => {
    preview.issues = flag
    preview.notify()
  }
  return (
    <section className="console" hidden={!visible}>
      <div className="bar">
        <button className={!preview.issues ? 'selected' : ''} onClick={() => toggle(false)}>
          <Terminal />
          콘솔
        </button>
        <button className={preview.issues ? 'selected' : ''} onClick={() => toggle(true)}>
          <CircleAlert />
          문제 {issues || ''}
        </button>
        {log && (
          <select
            aria-label="실행 기록"
            className="push"
            value={preview.selected}
            onChange={(e) => {
              preview.selected = +e.target.value
              toggle(false)
            }}
          >
            {preview.logs.map((l) => (
              <option key={l.run.runId} value={l.run.runId}>
                {l.run.snapshot.name} · 실행 #{l.run.runId} · v{l.run.revision}
              </option>
            ))}
          </select>
        )}
        <MaximizeButton mode="console" push={!log} />
        <button aria-label="콘솔 닫기" title="콘솔 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
      <div className="rows" key={preview.selected} ref={rows}>
        {preview.issues ? (
          <>
            {missingMain && <div>루트에 main.lua를 만드세요.</div>}
            {!issues && '확인된 문제가 없습니다.'}
            {problems.map((r, i) => (
              <button
                key={i}
                onClick={() => jump({ file: p.files.find((f) => f.path === r.path)!, line: r.line })}
              >
                {r.path}:{r.line} ·{' '}
                {r.state === 'unknown' ? '미확인 · ' + r.value : missingMessage(r.target!, paths(p))}
              </button>
            ))}
          </>
        ) : log ? (
          log.rows.map((row, i) => {
            if (row.kind !== 'error')
              return (
                <div key={i} className={row.kind}>
                  {row.text}
                </div>
              )
            const loc = locate(row.text, log.run.snapshot)
            return (
              <div key={i} className="error">
                {loc ? (
                  <button onClick={() => jump(loc)}>
                    {summary(row.text)} · {loc.file.path}:{loc.line} · 해당 줄 열기
                  </button>
                ) : (
                  summary(row.text) + ' · 위치 미확인'
                )}
                <div>{row.text.split('\n')[0]}</div>
                <details>
                  <summary>원문과 스택</summary>
                  <pre>{row.text}</pre>
                </details>
              </div>
            )
          })
        ) : (
          '실행하면 print 출력과 오류가 여기에 표시됩니다.'
        )}
      </div>
    </section>
  )
}
export function Compare({
  loc,
  current,
  open,
}: {
  loc: Location
  current?: Entry
  open: (f: Entry) => void
}) {
  return (
    <>
      <h2>실행 당시 코드 · 읽기 전용</h2>
      <div className="comparison">
        {[loc.file, current].map(
          (f, i) =>
            f && (
              <div key={i}>
                <h3>
                  {i ? '현재 편집본' : '실행본'} · {f.path}
                </h3>
                <pre>
                  {decode(f.data)
                    .split('\n')
                    .map((line, n) => (
                      <span
                        className="line"
                        key={n}
                        ref={(node) => {
                          if (node && i === 0 && n + 1 === loc.line) node.scrollIntoView({ block: 'center' })
                        }}
                        data-mark={i === 0 && n + 1 === loc.line}
                      >
                        {n + 1} {line}
                      </span>
                    ))}
                </pre>
              </div>
            ),
        )}
      </div>
      {current ? (
        <button onClick={() => open(current)}>현재 편집본 열기</button>
      ) : (
        <p>현재 작업에서 실행한 파일을 열 수 없습니다.</p>
      )}
    </>
  )
}
