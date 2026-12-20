import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react'
import {
  categories,
  newPage,
  newRow,
  newWidget,
  widgetSlices,
  validContentId,
  type Content,
  type GameData,
  type Story,
  type Ui,
  type Widget,
  type Page,
  type Row,
} from '../project/content.ts'
import type { Project } from '../project/model.ts'
import { NumberField } from './number.tsx'
import './content.css'

type Props<T> = {
  data: T
  change: (next: T) => void
  project: Project
  stopRef?: RefObject<(() => void) | undefined>
}

function availableId(prefix: string, items: { id: string }[]) {
  let n = 1
  while (items.some((i) => i.id === prefix + n)) n++
  return prefix + n
}

function IdField({
  id,
  items,
  save,
}: {
  id: string
  items: { id: string }[]
  save: (value: string) => void
}) {
  const [draft, setDraft] = useState<string>()
  const [error, setError] = useState(false)
  return (
    <label>
      ID
      <input
        aria-label="항목 ID"
        value={draft ?? id}
        maxLength={64}
        aria-invalid={error}
        spellCheck={false}
        onChange={(e) => {
          setDraft(e.target.value)
          setError(false)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(undefined)
            setError(false)
          }
        }}
        onBlur={() => {
          setDraft(undefined)
          if (draft === undefined || draft === id) return
          if (!validContentId(draft) || items.some((i) => i.id === draft)) {
            setError(true)
            return
          }
          save(draft)
        }}
      />
      {error && <span className="warning">영문·밑줄로 시작하고 중복되지 않는 ID를 쓰세요.</span>}
    </label>
  )
}

function Num({
  label,
  value,
  save,
  min = 0,
  max = 1e9,
  integer = true,
}: {
  label: string
  value: number
  save: (n: number) => void
  min?: number
  max?: number
  integer?: boolean
}) {
  return (
    <NumberField
      label={label}
      value={value}
      save={save}
      rule={{
        min,
        max,
        step: integer ? 1 : undefined,
        accepts: (n) => n >= min && n <= max && (!integer || Number.isInteger(n)),
        message: min + '~' + max + (integer ? ' 정수' : ''),
      }}
    />
  )
}
const formats = { font: /\.ttf$/i, image: /\.png$/i, sound: /\.(wav|ogg)$/i }
function Link({
  label,
  type,
  project,
  value,
  set,
}: {
  label: string
  type: keyof typeof formats
  project: Project
  value: string
  set: (s: string) => void
}) {
  const files = project.files.filter((f) => f.owner !== 'source' && formats[type].test(f.path))
  const missing = !!value && !files.some((f) => f.path === value)
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
        className={missing ? 'warning' : ''}
      >
        <option value="">{type === 'font' ? '기본 글꼴' : '없음'}</option>
        {missing && <option value={value}>누락 · {value}</option>}
        {files.map((f) => (
          <option key={f.id} value={f.path}>
            {f.path}
          </option>
        ))}
      </select>
    </label>
  )
}
function useUrl(project: Project, path: string) {
  const bytes = path ? project.files.find((f) => f.path === path && f.owner !== 'source')?.data : undefined
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!bytes) {
      setUrl(undefined)
      return
    }
    const src = URL.createObjectURL(
      new Blob([bytes], {
        type: /\.png$/i.test(path) ? 'image/png' : /\.ogg$/i.test(path) ? 'audio/ogg' : 'audio/wav',
      }),
    )
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [bytes, path])
  return url
}
function useFont(project: Project, path: string) {
  const bytes = path ? project.files.find((f) => f.path === path && f.owner !== 'source')?.data : undefined
  const [family, setFamily] = useState<string>()
  useEffect(() => {
    setFamily(undefined)
    if (!bytes || typeof FontFace === 'undefined') return
    let live = true
    const face = new FontFace('asset' + crypto.randomUUID(), bytes)
    void face
      .load()
      .then(() => {
        if (live) {
          document.fonts.add(face)
          setFamily(face.family)
        }
      })
      .catch(() => {})
    return () => {
      live = false
      document.fonts.delete(face)
    }
  }, [bytes])
  return family
}

function Order({
  index,
  length,
  move,
  copy,
  remove,
}: {
  index: number
  length: number
  move: (to: number) => void
  copy: () => void
  remove: () => void
}) {
  return (
    <>
      <button title="앞으로 이동" aria-label="앞으로 이동" disabled={!index} onClick={() => move(index - 1)}>
        <ChevronUp />
      </button>
      <button
        title="뒤로 이동"
        aria-label="뒤로 이동"
        disabled={index === length - 1}
        onClick={() => move(index + 1)}
      >
        <ChevronDown />
      </button>
      <button title="항목 복제" aria-label="항목 복제" disabled={length >= 512} onClick={copy}>
        <Copy />
      </button>
      <button title="항목 삭제" aria-label="항목 삭제" disabled={length <= 1} onClick={remove}>
        <Trash2 />
      </button>
    </>
  )
}
function reorder<T>(items: T[], from: number, to: number) {
  const list = items.slice()
  list.splice(to, 0, ...list.splice(from, 1))
  return list
}
const widgetTypes = { bar: '게이지', button: '버튼', text: '글자', panel: '패널', icon: '아이콘' }
function WidgetPreview({ w, selected, project }: { w: Widget; selected: boolean; project: Project }) {
  const url = useUrl(project, w.image)
  const bytes = w.border && project.files.find((f) => f.path === w.image && f.owner !== 'source')?.data
  const png =
    bytes && bytes.byteLength >= 24
      ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      : undefined
  const width = png?.getUint32(16) ?? 0,
    height = png?.getUint32(20) ?? 0
  const slices = widgetSlices(w, width, height)
  const label = w.type === 'bar' ? w.label + ' ' + w.value + ' / ' + w.max : w.label
  return (
    <g transform={`translate(${w.x} ${w.y})`}>
      <rect
        width={w.w}
        height={w.h}
        rx={5}
        fill={w.type === 'text' ? 'transparent' : w.type === 'bar' ? '#171a2b' : w.color}
      />
      {w.type === 'bar' && <rect width={(w.w * w.value) / w.max} height={w.h} rx={5} fill={w.color} />}
      {url &&
        (slices.length ? (
          slices.map((piece, i) => (
            <svg
              key={i}
              x={piece.x}
              y={piece.y}
              style={{ width: piece.w, height: piece.h, overflow: 'hidden' }}
              viewBox={piece.viewBox}
              preserveAspectRatio="none"
            >
              <image href={url} width={width} height={height} preserveAspectRatio="none" />
            </svg>
          ))
        ) : (
          <image href={url} width={w.w} height={w.h} preserveAspectRatio="none" />
        ))}
      <text
        fontSize={Math.min(
          w.size,
          w.h,
          w.w /
            Math.max(
              1,
              Array.from(label).reduce((n, c) => n + (/[^\x00-\x7f]/.test(c) ? 1 : 0.58), 0),
            ),
        )}
        fill={w.ink}
        x={w.w / 2}
        y={w.h / 2}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {label}
      </text>
      {selected && (
        <rect
          x="-1"
          y="-1"
          width={w.w + 2}
          height={w.h + 2}
          rx={6}
          fill="none"
          stroke="#ff95b7"
          strokeWidth={2}
          strokeDasharray="5 3"
        />
      )}
    </g>
  )
}

function UiEditor({ data, change, project }: Props<Ui>) {
  const { widgets } = data
  const [selection, select] = useState(0)
  const [type, setType] = useState<Widget['type']>('button')
  const index = Math.min(selection, widgets.length - 1)
  const w = widgets[index]
  const font = useFont(project, data.font)
  const [draft, setDraft] = useState<Widget>()
  const drag = useRef<{ id: number; x: number; y: number; widget: Widget }>(undefined)
  function replace(partial: Partial<Widget>) {
    change({ ...data, widgets: widgets.map((a) => (a === w ? { ...a, ...partial } : a)) })
  }
  function add(copy?: Widget) {
    const id = availableId(copy?.type ?? type, widgets)
    const widget = copy
      ? { ...copy, id, x: Math.min(copy.x + 12, 640 - copy.w), y: Math.min(copy.y + 12, 360 - copy.h) }
      : newWidget(type, id, 216, 144)
    change({ ...data, widgets: [...widgets, widget] })
    select(widgets.length)
  }
  function point(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * 640) / rect.width,
      y: ((e.clientY - rect.top) * 360) / rect.height,
    }
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || drag.current) return
    const at = point(e)
    const hit = widgets.findLastIndex(
      (item) => at.x >= item.x && at.x < item.x + item.w && at.y >= item.y && at.y < item.y + item.h,
    )
    if (hit < 0) return
    select(hit)
    drag.current = { id: e.pointerId, ...at, widget: widgets[hit] }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function cancel() {
    drag.current = undefined
    setDraft(undefined)
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const at = point(e),
      item = d.widget
    const next = {
      ...item,
      x: Math.min(640 - item.w, Math.max(0, Math.round(item.x + at.x - d.x))),
      y: Math.min(360 - item.h, Math.max(0, Math.round(item.y + at.y - d.y))),
    }
    if (e.type === 'pointermove') setDraft(next)
    else {
      cancel()
      if (next.x !== item.x || next.y !== item.y)
        change({
          ...data,
          widgets: widgets.map((a) => (a.id === item.id ? { ...a, x: next.x, y: next.y } : a)),
        })
    }
  }
  return (
    <>
      <div className="artRow">
        <select
          aria-label="추가할 위젯"
          value={type}
          onChange={(e) => setType(e.target.value as Widget['type'])}
        >
          {Object.entries(widgetTypes).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <button disabled={widgets.length >= 512} onClick={() => add()}>
          <Plus />
          위젯 추가
        </button>
        <Link
          label="글꼴"
          type="font"
          project={project}
          value={data.font}
          set={(font) => change({ ...data, font })}
        />
      </div>
      <div className="contentCanvas">
        <svg
          className="contentBoard"
          style={{ fontFamily: font }}
          role="img"
          aria-label="UI 배치"
          viewBox="0 0 640 360"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={move}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
        >
          {widgets.map((item, i) => (
            <WidgetPreview
              key={item.id}
              w={draft?.id === item.id ? draft : item}
              selected={i === index}
              project={project}
            />
          ))}
        </svg>
      </div>
      <div className="artRow">
        <select aria-label="편집할 위젯" value={index} onChange={(e) => select(+e.target.value)}>
          {widgets.map((item, i) => (
            <option key={item.id} value={i}>
              {i + 1} · {widgetTypes[item.type]} · {item.id}
            </option>
          ))}
        </select>
        <Order
          index={index}
          length={widgets.length}
          move={(i) => {
            change({ ...data, widgets: reorder(widgets, index, i) })
            select(i)
          }}
          copy={() => add(w)}
          remove={() => {
            change({ ...data, widgets: widgets.filter((a) => a !== w) })
            select(Math.max(0, index - 1))
          }}
        />
        <span className="muted">640 × 360 · 끌어서 배치 · 마지막 항목이 맨 위</span>
      </div>
      <div key={w.id} className="contentInspector">
        <div className="artRow">
          <IdField id={w.id} items={widgets} save={(id) => replace({ id })} />
          <label>
            문구
            <input
              aria-label="위젯 문구"
              value={w.label}
              maxLength={128}
              onChange={(e) => replace({ label: e.target.value })}
            />
          </label>
          <Num label="글자 크기" value={w.size} min={8} max={96} save={(size) => replace({ size })} />
          <label>
            글자색
            <input type="color" value={w.ink} onChange={(e) => replace({ ink: e.target.value })} />
          </label>
          {w.type !== 'text' && (
            <label>
              채우기색
              <input type="color" value={w.color} onChange={(e) => replace({ color: e.target.value })} />
            </label>
          )}
        </div>
        <div className="artRow">
          <Num label="X" value={draft?.x ?? w.x} max={640 - w.w} save={(x) => replace({ x })} />
          <Num label="Y" value={draft?.y ?? w.y} max={360 - w.h} save={(y) => replace({ y })} />
          <Num label="너비" value={w.w} min={1} max={640 - w.x} save={(w) => replace({ w })} />
          <Num label="높이" value={w.h} min={1} max={360 - w.y} save={(h) => replace({ h })} />
          {w.type === 'bar' ? (
            <>
              <Num
                label="현재값"
                value={w.value}
                max={w.max}
                integer={false}
                save={(value) => replace({ value })}
              />
              <Num
                label="최댓값"
                value={w.max}
                min={1}
                save={(max) => replace({ max, value: Math.min(max, w.value) })}
              />
            </>
          ) : (
            <Link
              label="위젯 그림"
              type="image"
              project={project}
              value={w.image}
              set={(image) => replace({ image })}
            />
          )}
          {w.image && (w.type === 'button' || w.type === 'panel') && (
            <>
              <Num
                label="9분할 테두리(px)"
                value={w.border ?? 0}
                max={179}
                save={(border) => replace({ border })}
              />
              <span className="muted">0은 전체 늘리기 · 모서리는 그림과 위젯 크기에 맞춰 제한됩니다.</span>
            </>
          )}
        </div>
      </div>
      <div className="contentCode">
        {w.type === 'button' || w.type === 'icon' ? (
          <code>hud:hit(x, y) == "{w.id}"</code>
        ) : (
          <code>
            hud:setValue("{w.id}", {w.type === 'bar' ? w.value : '"Hello"'})
          </code>
        )}
      </div>
    </>
  )
}

function Destination({
  pages,
  value,
  label,
  set,
}: {
  pages: Page[]
  value: string
  label: string
  set: (target: string) => void
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">끝내기</option>
        {pages.map((p, i) => (
          <option key={p.id} value={p.id}>
            {i + 1} · {p.id}
          </option>
        ))}
      </select>
    </label>
  )
}
function StoryView({
  page,
  font,
  project,
  playing,
  go,
}: {
  page: Page
  font: string
  project: Project
  playing: boolean
  go: (id: string) => void
}) {
  const background = useUrl(project, page.background),
    portrait = useUrl(project, page.portrait),
    audio = useUrl(project, page.sound)
  const family = useFont(project, font)
  const [error, setError] = useState(false)
  const advance = useRef(go)
  advance.current = go
  useEffect(() => {
    if (!playing || page.choices.length || !page.duration) return
    const timer = setTimeout(() => advance.current(page.next), page.duration * 1000)
    return () => clearTimeout(timer)
  }, [playing, page.next, page.choices.length, page.duration])
  return (
    <div className="contentCanvas">
      <div className={'contentScene ' + (playing ? page.motion : '')} style={{ fontFamily: family }}>
        {background && (
          <img
            className="contentBackdrop"
            src={background}
            alt=""
            style={{ animationDuration: (page.duration || 3) + 's' }}
          />
        )}
        {portrait && <img className="contentPortrait" src={portrait} alt="초상화" />}
        <div className="contentBubble">
          <strong>{page.speaker}</strong>
          <div className="contentSpeech">{page.text}</div>
          <div className="contentOptions">
            {page.choices.map((c, i) => (
              <button key={i} onClick={() => go(c.target)}>
                {i + 1}. {c.label}
              </button>
            ))}
            {!page.choices.length && (
              <button onClick={() => go(page.next)}>{page.next ? '다음 ▸' : '끝내기'}</button>
            )}
          </div>
        </div>
      </div>
      {playing && audio && <audio key={audio} autoPlay src={audio} onError={() => setError(true)} />}
      {error && <span className="warning">미리보기에서 소리를 재생할 수 없습니다.</span>}
    </div>
  )
}
function StoryEditor({ data, change, project, stopRef }: Props<Story>) {
  const { pages } = data
  const [selection, select] = useState(0)
  const [play, setPlay] = useState<{ id: string; step: number }>()
  useEffect(() => {
    if (!stopRef) return
    const stop = () => setPlay(undefined)
    stopRef.current = stop
    return () => {
      if (stopRef.current === stop) stopRef.current = undefined
    }
  }, [stopRef])
  const index = Math.min(selection, pages.length - 1)
  const page = pages[index]
  const showing = play ? pages.find((p) => p.id === play.id) : page
  function go(id: string) {
    setPlay({ id, step: (play?.step ?? 0) + 1 })
  }
  function replace(partial: Partial<Page>) {
    change({ ...data, pages: pages.map((p) => (p === page ? { ...p, ...partial } : p)) })
  }
  function redirect(target: string) {
    change({
      ...data,
      pages: pages
        .filter((p) => !!target || p !== page)
        .map((p) => ({
          ...p,
          id: p === page ? target : p.id,
          next: p.next === page.id ? target : p.next,
          choices: p.choices.map((c) => (c.target === page.id ? { ...c, target } : c)),
        })),
    })
    if (!target) select(Math.max(0, index - 1))
  }
  function add(copy?: Page) {
    const id = availableId('scene', pages)
    const next = copy ? { ...copy, id } : newPage(id)
    const before = pages.map((p) =>
      !copy && p === page && !p.next && !p.choices.length ? { ...p, next: id } : p,
    )
    change({ ...data, pages: [...before, next] })
    select(pages.length)
  }
  const refCount = pages.filter(
    (p) => p !== page && (p.next === page.id || p.choices.some((c) => c.target === page.id)),
  ).length
  return (
    <>
      <div className="artRow">
        <button onClick={() => go(pages[0].id)}>처음부터 재생</button>
        <button onClick={() => go(page.id)}>이 장면 재생</button>
        {play && <button onClick={() => setPlay(undefined)}>편집으로 돌아가기</button>}
        {play && showing && <span className="green">{showing.id} · 재생 중</span>}
      </div>
      {showing ? (
        <StoryView
          key={play?.step ?? 'edit'}
          page={showing}
          font={data.font}
          project={project}
          playing={!!play}
          go={go}
        />
      ) : (
        <div className="contentCode">
          이야기가 끝났습니다. <button onClick={() => setPlay(undefined)}>편집 계속하기</button>
        </div>
      )}
      {!play && (
        <>
          <div className="artRow">
            <select aria-label="편집할 장면" value={index} onChange={(e) => select(+e.target.value)}>
              {pages.map((p, i) => (
                <option key={p.id} value={i}>
                  {i + 1} · {p.id} {p.speaker}
                </option>
              ))}
            </select>
            <button disabled={pages.length >= 512} onClick={() => add()}>
              <Plus />
              장면 추가
            </button>
            <Order
              index={index}
              length={pages.length}
              move={(i) => {
                change({ ...data, pages: reorder(pages, index, i) })
                select(i)
              }}
              copy={() => add(page)}
              remove={() => redirect('')}
            />
            {refCount > 0 && (
              <span className="warning">
                삭제하면 이곳을 가리키는 {refCount}개 장면의 연결이 ‘끝내기’로 바뀝니다.
              </span>
            )}
          </div>
          <div key={page.id} className="contentInspector">
            <div className="artRow">
              <IdField id={page.id} items={pages} save={redirect} />
              <label>
                화자
                <input
                  aria-label="화자"
                  value={page.speaker}
                  maxLength={64}
                  onChange={(e) => replace({ speaker: e.target.value })}
                />
              </label>
              <Link
                label="글꼴"
                type="font"
                project={project}
                value={data.font}
                set={(font) => change({ ...data, font })}
              />
            </div>
            <label className="contentNote">
              대사
              <textarea
                aria-label="대사"
                rows={2}
                maxLength={1024}
                value={page.text}
                onChange={(e) => replace({ text: e.target.value })}
              />
            </label>
            <div className="artRow">
              <Link
                label="초상화"
                type="image"
                project={project}
                value={page.portrait}
                set={(portrait) => replace({ portrait })}
              />
              <Link
                label="배경"
                type="image"
                project={project}
                value={page.background}
                set={(background) => replace({ background })}
              />
              <Link
                label="시작 소리"
                type="sound"
                project={project}
                value={page.sound}
                set={(sound) => replace({ sound })}
              />
            </div>
            <div className="artRow">
              <label>
                연출
                <select
                  value={page.motion}
                  onChange={(e) => replace({ motion: e.target.value as Page['motion'] })}
                >
                  <option value="none">없음</option>
                  <option value="fade">밝아지기</option>
                  <option value="pan">배경 이동</option>
                </select>
              </label>
              {!page.choices.length && (
                <>
                  <Destination
                    pages={pages}
                    label="다음 장면"
                    value={page.next}
                    set={(next) => replace({ next })}
                  />
                  <Num
                    label="자동 진행(초)"
                    integer={false}
                    max={600}
                    value={page.duration}
                    save={(duration) => replace({ duration })}
                  />
                  <span className="muted">0초는 입력 대기</span>
                </>
              )}
              <button
                disabled={page.choices.length >= 4}
                onClick={() =>
                  replace({
                    choices: [
                      ...page.choices,
                      { label: '선택 ' + (page.choices.length + 1), target: page.next },
                    ],
                  })
                }
              >
                <Plus />
                선택지 추가
              </button>
            </div>
            {page.choices.map((c, i) => {
              const edit = (next: typeof c) =>
                replace({ choices: page.choices.map((a) => (a === c ? next : a)) })
              return (
                <div key={i} className="artRow">
                  <label>
                    선택 {i + 1}
                    <input
                      maxLength={80}
                      aria-label={'선택 ' + (i + 1)}
                      value={c.label}
                      onChange={(e) => edit({ ...c, label: e.target.value })}
                    />
                  </label>
                  <Destination
                    pages={pages}
                    label={'목적지 ' + (i + 1)}
                    value={c.target}
                    set={(target) => edit({ ...c, target })}
                  />
                  <button
                    aria-label={'선택지 ' + (i + 1) + ' 삭제'}
                    onClick={() => replace({ choices: page.choices.filter((a) => a !== c) })}
                  >
                    <Trash2 />
                  </button>
                </div>
              )
            })}
          </div>
          <div className="contentCode">
            <code>story:start("{page.id}")</code> · <code>story:advance(1)</code> · 첫 장면부터 시작하며
            선택지는 입력을 기다립니다.
          </div>
        </>
      )}
    </>
  )
}
function DataEditor({ data, change, project, stopRef }: Props<GameData>) {
  const { rows, category } = data
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (!stopRef) return
    const stop = () => audio.current?.pause()
    stopRef.current = stop
    return () => {
      if (stopRef.current === stop) stopRef.current = undefined
    }
  }, [stopRef])
  const [selection, select] = useState(0)
  const index = Math.min(selection, rows.length - 1)
  const row = rows[index]
  const [name, ...fields] = categories[category]
  const image = useUrl(project, row.image),
    sound = useUrl(project, row.sound)
  function replace(partial: Partial<Row>) {
    change({ ...data, rows: rows.map((r) => (r === row ? { ...r, ...partial } : r)) })
  }
  function add(copy?: Row) {
    const id = availableId(category, rows)
    change({ ...data, rows: [...rows, copy ? { ...copy, id } : newRow(id)] })
    select(rows.length)
  }
  return (
    <>
      <div className="artRow">
        <strong>
          {name} · {rows.length}개
        </strong>
        <button disabled={rows.length >= 512} onClick={() => add()}>
          <Plus />
          {name} 추가
        </button>
        <Order
          index={index}
          length={rows.length}
          move={(i) => {
            change({ ...data, rows: reorder(rows, index, i) })
            select(i)
          }}
          copy={() => add(row)}
          remove={() => {
            change({ ...data, rows: rows.filter((r) => r !== row) })
            select(Math.max(0, index - 1))
          }}
        />
      </div>
      <div className="contentTable">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>이름</th>
              {fields.map((f) => (
                <th key={f}>{f}</th>
              ))}
              <th>그림</th>
              <th>소리</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} aria-selected={i === index} onClick={() => select(i)}>
                <td>
                  <button onClick={() => select(i)}>{r.id}</button>
                </td>
                <td>{r.name}</td>
                <td>{r.power}</td>
                <td>{r.cost}</td>
                <td>{r.amount}</td>
                <td title={r.image}>{r.image ? '연결' : '–'}</td>
                <td title={r.sound}>{r.sound ? '연결' : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div key={row.id} className="contentInspector">
        <div className="artRow">
          <IdField id={row.id} items={rows} save={(id) => replace({ id })} />
          <label>
            이름
            <input
              aria-label="항목 이름"
              value={row.name}
              maxLength={80}
              onChange={(e) => replace({ name: e.target.value })}
            />
          </label>
        </div>
        <div className="artRow">
          <Num label={fields[0]} value={row.power} integer={false} save={(power) => replace({ power })} />
          <Num label={fields[1]} value={row.cost} integer={false} save={(cost) => replace({ cost })} />
          <Num label={fields[2]} value={row.amount} integer={false} save={(amount) => replace({ amount })} />
        </div>
        <label className="contentNote">
          설명
          <textarea
            aria-label="설명"
            rows={2}
            maxLength={1024}
            value={row.description}
            onChange={(e) => replace({ description: e.target.value })}
          />
        </label>
        <div className="artRow">
          {image && <img className="contentIcon" src={image} alt={row.name + ' 그림'} />}
          <Link
            label="연결할 그림"
            type="image"
            project={project}
            value={row.image}
            set={(image) => replace({ image })}
          />
          <Link
            label="연결할 소리"
            type="sound"
            project={project}
            value={row.sound}
            set={(sound) => replace({ sound })}
          />
          {sound && <audio ref={audio} controls aria-label="연결한 소리 듣기" src={sound} />}
        </div>
      </div>
      <div className="contentCode">
        <code>local row = records:get("{row.id}")</code>
        <br />
        {fields.map((f, i) => (
          <span key={f}>
            {f} <code>row.{['power', 'cost', 'amount'][i]}</code>　
          </span>
        ))}
      </div>
    </>
  )
}
export function ContentEditor({ data, change, project, stopRef }: Props<Content>) {
  return (
    <section className="contentDesigner">
      {data.kind === 'ui' ? (
        <UiEditor data={data} change={change} project={project} />
      ) : data.kind === 'story' ? (
        <StoryEditor stopRef={stopRef} data={data} change={change} project={project} />
      ) : (
        <DataEditor stopRef={stopRef} data={data} change={change} project={project} />
      )}
    </section>
  )
}
