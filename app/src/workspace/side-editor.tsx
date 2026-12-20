import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import {
  MousePointer2,
  Hand,
  Mountain,
  Minus,
  Flag,
  Gem,
  MapPin,
  Anchor,
  Play,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Spline,
  Copy,
} from 'lucide-react'
import {
  jumpPath,
  mapIssues,
  sideLimits,
  type Point,
  type Marker,
  type SideMap,
} from '../project/side-map.ts'
import {
  clamp,
  dragMap,
  gridAt,
  labelOf,
  layerOf,
  names,
  nextId,
  pick,
  placeMarker,
  replacePiece,
  type Drag,
  type Piece,
} from './side-tools.ts'
import { drawSideScene } from './side-art.ts'
import { FallLine, Overview, guides } from './side-overlay.tsx'
import { SideTest } from './side-test.tsx'
import { NumberField } from './number.tsx'
import './side-editor.css'

const tools = {
  select: ['선택', MousePointer2],
  pan: ['이동', Hand],
  ground: [names.ground, Mountain],
  air: [names.air, Minus],
  start: [names.start, MapPin],
  flag: [names.flag, Flag],
  gem: [names.gem, Gem],
  goal: [names.goal, Anchor],
} as const
type Tool = keyof typeof tools
const layers = { background: '배경', terrain: '발판', objects: '물체' }
type Layer = keyof typeof layers
const allLayers = { background: true, terrain: true, objects: true }
function range(min: number, max: number) {
  return {
    min,
    max,
    step: 1,
    message: min + '~' + max + ' 정수',
    accepts: (v: number) => Number.isInteger(v) && v >= min && v <= max,
  }
}
function middle(p: Piece) {
  return p.x + ('w' in p ? p.w / 2 : 0)
}
function takeoff(piece: Piece, dir: number) {
  if (!('w' in piece)) return piece.x
  const edge = Math.min(20, Math.floor(piece.w / 2))
  return piece.x + (dir === 0 ? Math.round(piece.w / 2) : dir < 0 ? edge : piece.w - edge)
}
export function SideEditor({
  target,
  data,
  change,
  stopRef,
}: {
  target?: Piece
  data: SideMap
  change: (d: SideMap) => void
  stopRef: RefObject<(() => void) | undefined>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Drag | undefined>(undefined)
  const [draft, setDraft] = useState<SideMap>()
  const [tool, setTool] = useState<Tool>('select')
  const [selected, select] = useState<string | undefined>(data.platforms[0]?.id)
  const [scroll, setScroll] = useState(0)
  const [grid, setGrid] = useState(true)
  const [snap, setSnap] = useState(true)
  const [arc, setArc] = useState(true)
  const [direction, setDirection] = useState(1)
  const [origin, setOrigin] = useState<number>()
  const [visible, show] = useState(allLayers)
  const [locked, lock] = useState({ terrain: false, objects: false })
  const [cursor, setCursor] = useState<Point>()
  const [trial, test] = useState<{ at?: Point }>()
  const stop = useCallback(() => test(undefined), [])
  const d = draft ?? data
  const camera = clamp(scroll, 0, d.width - 640)
  const look = (x: number) => setScroll(clamp(x, 0, d.width - 640))
  const items: Piece[] = [...d.platforms, ...d.markers]
  const piece = items.find((p) => p.id === selected)
  const platform = piece && 'w' in piece ? piece : undefined
  const active = piece && visible[layerOf(piece)] ? piece : undefined
  const pickable = (key: 'objects' | 'terrain') => visible[key] && !locked[key]
  const canEdit = piece && pickable(layerOf(piece))
  const increment = snap ? 20 : 1
  const issues = useMemo(() => mapIssues(d), [d])
  const minWidth = Math.max(640, ...items.map((p) => p.x + ('w' in p ? p.w : 0)))
  const startX = platform
    ? clamp(origin ?? takeoff(platform, direction), platform.x, platform.x + platform.w)
    : 0
  const path = useMemo(
    () =>
      arc && platform && visible.terrain ? jumpPath(d, { x: startX, y: platform.y }, direction) : undefined,
    [arc, platform, visible.terrain, startX, d, direction],
  )
  const dest = path?.points.at(-1)
  const modeLayer =
    tool === 'air' || tool === 'ground'
      ? 'terrain'
      : tool === 'select' || tool === 'pan'
        ? undefined
        : 'objects'
  const help =
    modeLayer && !pickable(modeLayer)
      ? layers[modeLayer] + ' 레이어를 표시하고 잠금을 풀어 주세요.'
      : tool === 'select'
        ? '물체를 끌어 옮기고 발판 양 끝의 네모로 길이를 조절하세요.'
        : tool === 'pan'
          ? '화면을 좌우로 끌어 이동하세요.'
          : modeLayer === 'terrain'
            ? '발판의 윗면을 가로로 그리세요. 한 번 누르면 100px로 놓여요.'
            : tool === 'gem'
              ? '보석을 놓을 곳을 누르세요. 발판 근처에서는 여행자의 가슴 높이에 놓여요.'
              : '발판 위를 누르면 가장 가까운 윗면에 붙어요.'
  const cancel = useCallback(() => {
    drag.current = undefined
    setDraft(undefined)
  }, [])
  useLayoutEffect(() => {
    cancel()
    stop()
    window.addEventListener('blur', cancel)
    return () => window.removeEventListener('blur', cancel)
  }, [data, cancel, stop])
  useLayoutEffect(() => {
    if (!target) return
    stop()
    setScroll(Math.floor(target.x / 640) * 640)
    const frame = requestAnimationFrame(() => canvas.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [target, stop])
  useLayoutEffect(() => {
    if (trial) return
    const ctx = canvas.current!.getContext('2d')!
    drawSideScene(ctx, d, { ...visible, camera, time: 0.2 })
    guides(ctx, camera, grid, active, path)
  }, [d, visible, camera, active, path, grid, trial])

  function focus(id?: string, center = false) {
    select(id)
    setOrigin(undefined)
    const item = items.find((p) => p.id === id)
    if (center && item) {
      show({ ...visible, [layerOf(item)]: true })
      look(middle(item) - 320)
    }
    setTool('select')
  }
  function browse(x: number) {
    const left = clamp(x, 0, d.width - 640)
    look(left)
    const inView = (x: number) => left <= x && x < left + 640
    if (piece && inView(platform ? startX : piece.x)) return
    const next = visible.terrain && d.platforms.find((p) => inView(takeoff(p, direction)))
    select(next ? next.id : undefined)
    setOrigin(undefined)
  }
  function remove() {
    if (!piece || !canEdit) return
    change({
      ...d,
      platforms: d.platforms.filter((p) => p.id !== piece.id),
      markers: d.markers.filter((m) => m.id !== piece.id),
    })
    focus()
  }
  function copy() {
    if (!piece || !canEdit) return
    if ('w' in piece) {
      const p = {
        ...piece,
        id: nextId(d, 'platform'),
        x: clamp(piece.x + 40, 0, d.width - piece.w),
        y: piece.y >= 80 ? piece.y - 60 : piece.y + 60,
      }
      change({ ...d, platforms: [...d.platforms, p] })
      select(p.id)
    } else {
      const m = {
        ...piece,
        id: nextId(d, piece.type),
        x: piece.x + 40 > d.width ? piece.x - 40 : piece.x + 40,
      }
      change({ ...d, markers: [...d.markers, m] })
      select(m.id)
    }
    setOrigin(undefined)
    setTool('select')
  }
  function coords(e: PointerEvent<HTMLCanvasElement>, offset = camera): Point {
    const b = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.round(offset + (640 * (e.clientX - b.left)) / b.width),
      y: Math.round((360 * (e.clientY - b.top)) / b.height),
    }
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button > 1 || drag.current) return
    const from = coords(e)
    const pan = e.button === 1 || tool === 'pan'
    if (!pan && modeLayer && !pickable(modeLayer)) return
    e.currentTarget.focus({ preventScroll: true })
    const held: Drag = { data, from, camera, pointer: e.pointerId, action: 'pan' }
    if (!pan) {
      if (tool === 'select') {
        const radius = Math.min(16, Math.max(8, 5400 / e.currentTarget.clientWidth))
        const item = pick(d, from, pickable('terrain'), pickable('objects'), radius)
        focus(item?.id)
        if (!item) return
        held.piece = item
        held.action = 'move'
        if ('w' in item && Math.abs(from.y - item.y) <= radius) {
          const dl = Math.abs(item.x - from.x),
            dr = Math.abs(item.x + item.w - from.x)
          if (Math.min(dl, dr) <= radius) held.action = dl < dr ? 'left' : 'right'
        }
      } else if (tool === 'air' || tool === 'ground') {
        held.action = 'draw'
        held.piece = {
          id: nextId(d, 'platform'),
          x: clamp(gridAt(from.x, increment), 0, d.width),
          y: clamp(gridAt(from.y, increment), ...sideLimits.y),
          w: 100,
          floating: tool === 'air',
        }
        select(held.piece.id)
        setOrigin(undefined)
        setDraft(dragMap(held, from, increment, false))
      } else {
        const existing =
          tool === 'start' || tool === 'goal' ? d.markers.find((m) => m.type === tool) : undefined
        const m: Marker = {
          type: tool,
          id: existing?.id ?? nextId(d, tool),
          ...placeMarker(d, tool, from, increment),
        }
        change(existing ? replacePiece(d, m) : { ...d, markers: [...d.markers, m] })
        focus(m.id)
        return
      }
    }
    drag.current = held
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLCanvasElement>, finish = false) {
    const held = drag.current
    const to = coords(e, held?.camera)
    if (!held) {
      setCursor(to)
      return
    }
    if (held.pointer !== e.pointerId) return
    if (held.action === 'pan') browse(held.camera + held.from.x - to.x)
    else {
      const next = dragMap(held, to, increment, pickable('objects'))
      if (finish) {
        if (held.data === data && next !== data) change(next)
        setTool('select')
      } else setDraft(next)
    }
    if (finish) cancel()
  }
  function edit(p: Piece, carry = false) {
    setOrigin(undefined)
    change(replacePiece(d, p, carry && pickable('objects')))
    if (p.x < camera || p.x > camera + 640) look(p.x - 160)
  }

  if (trial) return <SideTest data={data} at={trial.at} exit={stop} stopRef={stopRef} />
  return (
    <section className="sideEditor" aria-label="횡스크롤 월드맵 편집기">
      <div className="artRow sideTop">
        <button className="playClip" disabled={!!issues.length} onClick={() => test({})}>
          <Play />
          전체 시험
        </button>
        <button
          disabled={!platform || !visible.terrain}
          onClick={() => platform && test({ at: { x: startX, y: platform.y } })}
        >
          여기서 시험
        </button>
        <button className="push" aria-pressed={arc} onClick={() => setArc(!arc)}>
          <Spline />
          점프 궤적
        </button>
        <label>
          <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} />
          격자
        </label>
        <label>
          <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />
          20px 맞춤
        </label>
      </div>
      <div className="sideStrip">
        <button aria-label="이전 화면" disabled={!camera} onClick={() => browse(camera - 640)}>
          <ChevronLeft />
        </button>
        <Overview data={d} camera={camera} look={browse} selected={selected} />
        <button
          aria-label="다음 화면"
          disabled={camera >= d.width - 640}
          onClick={() => browse(camera + 640)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="artRow sideTools">
        {(Object.keys(tools) as Tool[]).map((id) => {
          const [name, Icon] = tools[id]
          return (
            <button key={id} aria-pressed={tool === id} onClick={() => setTool(id)}>
              <Icon />
              {name}
            </button>
          )
        })}
      </div>
      <div className="sideLayout">
        <div>
          <div className="sideStage">
            <canvas
              ref={canvas}
              width={640}
              height={360}
              tabIndex={0}
              aria-label="횡스크롤 지도 캔버스"
              style={{ cursor: tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair' }}
              onPointerDown={down}
              onPointerMove={(e) => move(e)}
              onPointerUp={(e) => move(e, true)}
              onLostPointerCapture={cancel}
              onPointerCancel={cancel}
              onPointerLeave={() => setCursor(undefined)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  cancel()
                  setTool('select')
                }
                if (!drag.current && (e.key === 'Delete' || e.key === 'Backspace')) {
                  e.preventDefault()
                  remove()
                }
              }}
            />
            {target && (
              <div
                className={'sideTarget' + ('w' in target ? '' : ' marker')}
                aria-label={'목표 위치 · ' + labelOf(target) + ' X ' + target.x + ' Y ' + target.y}
                role="img"
                style={{
                  left: ((target.x - camera) / 640) * 100 + '%',
                  top: (target.y / 360) * 100 + '%',
                  width: (('w' in target ? target.w : 32) / 640) * 100 + '%',
                }}
              />
            )}
            <output>
              {camera}–{camera + 640} / {d.width} px
            </output>
            {cursor && !draft && (
              <output className="sidePos">
                X {cursor.x} · Y {cursor.y}
              </output>
            )}
          </div>
          <p className={modeLayer && !pickable(modeLayer) ? 'warning' : ''}>{help}</p>
        </div>
        <div className="sideInspector">
          {issues.length > 0 && (
            <div className="sideIssues" role="alert">
              {issues.map((issue, i) => (
                <button
                  key={i}
                  onClick={() => ('id' in issue ? focus(issue.id, true) : setTool(issue.missing))}
                >
                  {'id' in issue && issue.id + ' · '}
                  {issue.message}
                </button>
              ))}
            </div>
          )}
          <div className="artRow sideProps" key={selected}>
            <select
              aria-label="편집할 물체"
              value={piece?.id ?? ''}
              onChange={(e) => focus(e.target.value, true)}
            >
              <option value="">물체 선택</option>
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {labelOf(p)} · {p.id}
                </option>
              ))}
            </select>
            {piece && !canEdit && <span>숨김 또는 잠금 상태</span>}
            {piece && canEdit && (
              <>
                <NumberField
                  label="X"
                  value={piece.x}
                  rule={range(0, d.width - (platform?.w ?? 0))}
                  save={(x) => edit({ ...piece, x }, true)}
                />
                <NumberField
                  label="Y"
                  value={piece.y}
                  rule={platform ? range(...sideLimits.y) : range(0, 360)}
                  save={(y) => edit({ ...piece, y }, true)}
                />
                {platform && (
                  <>
                    <NumberField
                      label="너비"
                      value={platform.w}
                      rule={range(sideLimits.minWidth, d.width - platform.x)}
                      save={(w) => edit({ ...platform, w })}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={platform.floating}
                        onChange={(e) => edit({ ...platform, floating: e.target.checked })}
                      />
                      공중
                    </label>
                  </>
                )}
                {(platform || ('type' in piece && (piece.type === 'gem' || piece.type === 'flag'))) && (
                  <button aria-label="선택 복제" title="선택 복제" onClick={copy}>
                    <Copy />
                  </button>
                )}
                <button aria-label="선택 삭제" title="선택 삭제" onClick={remove}>
                  <Trash2 />
                </button>
              </>
            )}
          </div>
          {platform && visible.terrain && (
            <div className="artRow sideArc">
              <NumberField
                label="출발 X"
                value={startX}
                rule={range(platform.x, platform.x + platform.w)}
                save={setOrigin}
              />
              <select
                aria-label="점프 방향"
                value={direction}
                onChange={(e) => {
                  setDirection(+e.target.value)
                  setOrigin(undefined)
                }}
              >
                <option value={1}>오른쪽</option>
                <option value={0}>제자리</option>
                <option value={-1}>왼쪽</option>
              </select>
              {path && dest && (
                <span role="status" className={path.landed ? 'sideGood' : 'warning'}>
                  {path.landed
                    ? (path.landed === platform.id ? '같은 발판' : '착지 · ' + path.landed) +
                      ' (X ' +
                      Math.round(dest.x) +
                      ')'
                    : '추락 예상 · 발판 간격을 줄여 보세요.'}
                </span>
              )}
            </div>
          )}
          <details className="sideSettings">
            <summary>지도 크기와 점프 설정</summary>
            <div className="artRow">
              <NumberField
                label="지도 너비"
                value={d.width}
                rule={range(minWidth, sideLimits.width[1])}
                save={(width) => change({ ...d, width })}
              />
              <NumberField
                label="추락선 Y"
                value={d.fallY}
                rule={range(...sideLimits.fallY)}
                save={(fallY) => change({ ...d, fallY })}
              />
              <NumberField
                label="이동 속도"
                value={d.speed}
                rule={range(...sideLimits.speed)}
                save={(speed) => change({ ...d, speed })}
              />
              <NumberField
                label="점프 초속"
                value={d.jump}
                rule={range(...sideLimits.jump)}
                save={(jump) => change({ ...d, jump })}
              />
              <NumberField
                label="중력"
                value={d.gravity}
                rule={range(...sideLimits.gravity)}
                save={(gravity) => change({ ...d, gravity })}
              />
            </div>
            <p>
              한 화면은 640×360px예요. 지도 끝을 줄이려면 바깥 물체를 먼저 옮기세요. 속도는 px/s, 중력은
              px/s²예요.
            </p>
            <FallLine data={d} step={increment} save={(fallY) => change({ ...d, fallY })} />
            <p>
              붉은 선을 끌어 추락 높이를 정하세요. 발이 이 선을 지나면 마지막 깃발이나 출발 위치로 돌아가요.
            </p>
          </details>
          <div className="artRow sideLayers">
            {(Object.keys(layers) as Layer[]).map((k) => (
              <div key={k}>
                <button
                  aria-label={layers[k] + ' 표시'}
                  aria-pressed={visible[k]}
                  onClick={() => show({ ...visible, [k]: !visible[k] })}
                >
                  {visible[k] ? <Eye /> : <EyeOff />}
                  {layers[k]}
                </button>
                {k !== 'background' && (
                  <button
                    aria-label={layers[k] + ' 잠금'}
                    aria-pressed={locked[k]}
                    onClick={() => lock({ ...locked, [k]: !locked[k] })}
                  >
                    {locked[k] ? <Lock /> : <LockOpen />}
                  </button>
                )}
              </div>
            ))}
          </div>
          <p>
            축소 지도를 누르면 해당 구간으로 이동해요. 발판을 선택하면 점프 궤적을 확인하고 출발 위치를 바꿀
            수 있어요. 물체를 잠그면 발판만 움직여요.
          </p>
          <p>
            ‘Lua로 사용’으로 게임에 연결하세요. 배경이 화면을 채우므로 점수판과 대사는 지도를 그린 다음에
            그리세요.
          </p>
        </div>
      </div>
    </section>
  )
}
