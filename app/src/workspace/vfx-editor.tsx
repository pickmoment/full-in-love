import { useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Copy, Trash2, Plus } from 'lucide-react'
import type { Project } from '../project/model.ts'
import type { Spark } from '../project/effects.ts'
import { vfxPresets } from '../project/vfx-presets.ts'
import {
  settings,
  limits,
  isCamera,
  maxLayers,
  tones,
  visual,
  shapes,
  freshLayer,
  type Layer,
  type Shape,
} from '../project/vfx.ts'
import { NumberField } from './number.tsx'
import { Timeline } from './vfx-timeline.tsx'
import { Stage, artFiles, type ActionRef } from './vfx-stage.tsx'

const groups = [...new Set(vfxPresets.map((p) => p.name.split(' · ')[0]))]
export function VfxOptions() {
  return groups.map((group) => (
    <optgroup key={group} label={group}>
      {vfxPresets
        .filter((p) => p.name.startsWith(group + ' · '))
        .map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
    </optgroup>
  ))
}
const lessons = [
  {
    title: '빛과 화염',
    ids: [1, 2],
    tip: '중심광이 번지고 원형 입자가 흩어져요. 화염의 끝 크기를 20으로 키우면 불덩이가 오래 남아 보여요.',
  },
  {
    title: '파편과 파동',
    ids: [1, 2, 3, 4],
    tip: '파편은 중력 때문에 아래로 휘어요. 파동은 한 점에서 시작해 커져요. 0.05초 늦게 출발하는 원을 찾아보세요.',
  },
  {
    title: '남는 연기',
    ids: [0, 1, 2, 3, 4],
    tip: '연기를 뒤에 깔고 0.15초 늦게 시작해요. 0.7초로 이동하면 화염이 꺼진 뒤 연기만 남아요.',
  },
  {
    title: '손맛과 소리',
    ids: [0, 1, 2, 3, 4, 5, 6, 7],
    tip: '0.08초 섬광과 흔들림, 낮은 폭발음을 겹쳐요. 눈 아이콘으로 각각 꺼 보고 필요한 강도만 남기세요.',
  },
]
export function VfxShelf({
  p,
  doc,
  suggest,
  apply,
}: {
  p: Project
  doc: Spark
  suggest?: string
  apply: (v: Spark) => void
}) {
  const [id, pick] = useState(suggest ?? 'explosion')
  const preset = vfxPresets.find((v) => v.id === id) ?? vfxPresets[0]
  const [demo, show] = useState(false)
  const [step, go] = useState(0)
  const [learning, learn] = useState(false)
  const lessonStop = useRef<(() => void) | undefined>(undefined)
  const lesson = lessons[step]
  const example = lesson.ids.map((i) => vfxPresets[0].settings.layers[i])
  return (
    <>
      <details
        className="presetShelf"
        open={!!suggest}
        onToggle={(e) => {
          if (!e.currentTarget.open) show(false)
        }}
      >
        <summary>효과 프리셋 교체 · {vfxPresets.length}종</summary>
        <div className="artRow">
          <label>
            {suggest ? '수업 추천' : '프리셋'}
            <select aria-label="교체할 프리셋" value={id} onChange={(e) => pick(e.target.value)}>
              <VfxOptions />
            </select>
          </label>
          <button aria-pressed={demo} onClick={() => show(!demo)}>
            {demo ? '비교 닫기' : '먼저 보기'}
          </button>
          <button
            onClick={() => {
              show(false)
              apply({ ...doc, ...preset.settings })
            }}
          >
            프리셋 적용
          </button>
          <small>전체 교체 · 실행 취소 가능</small>
        </div>
        {demo && <Stage key={id} compact p={p} {...preset.settings} />}
      </details>
      <details
        className="presetShelf fxLesson"
        onToggle={(e) => {
          learn(e.currentTarget.open)
          if (!e.currentTarget.open) go(0)
        }}
      >
        <summary>처음이라면 · 폭발 효과를 네 단계로 쌓아 보기</summary>
        <div className="artRow">
          {lessons.map((v, i) => (
            <button key={i} aria-pressed={i === step} onClick={() => go(i)}>
              {i + 1}. {v.title}
            </button>
          ))}
        </div>
        <p>{lesson.tip}</p>
        {learning && <Stage compact p={p} layers={example} key={step} stopRef={lessonStop} />}
        <div className="artRow">
          <button disabled={!step} onClick={() => go(step - 1)}>
            이전 단계
          </button>
          <button disabled={step === 3} onClick={() => go(step + 1)}>
            다음 단계
          </button>
          <button
            onClick={() => {
              lessonStop.current?.()
              apply({ ...doc, ...settings(example) })
            }}
          >
            이 단계로 효과 교체
          </button>
        </div>
      </details>
    </>
  )
}

function LayerControls({ p, l, save }: { p: Project; l: Layer; save: (patch: Partial<Layer>) => void }) {
  const num = (key: keyof typeof limits, label: string) => {
    const [min, max] = limits[key],
      integer = key === 'count' || key === 'trail'
    return (
      <NumberField
        label={label}
        value={l[key]}
        save={(n) => save({ [key]: n })}
        rule={{
          min,
          max,
          step: integer ? 1 : undefined,
          accepts: (n) => n >= min && n <= max && (!integer || Number.isInteger(n)),
          message: min + '–' + max + (integer ? ' 정수' : ''),
        }}
      />
    )
  }
  const shape = l.shape
  const colored = shape !== 'sprite' && (visual(shape) || shape === 'flash')
  return (
    <div className="fxControls">
      <div className="artRow">
        <label>
          이름
          <input
            className="fxName"
            aria-label="레이어 이름"
            defaultValue={l.name}
            key={l.name}
            maxLength={32}
            onBlur={(e) => {
              const name = e.target.value.trim()
              e.target.value = name || l.name
              if (name && name !== l.name) save({ name })
            }}
            onKeyDown={(e) => {
              if (!e.nativeEvent.isComposing && e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </label>
        <label>
          종류
          <select
            aria-label="레이어 종류"
            value={shape}
            onChange={(e) => {
              const s = e.target.value as Shape
              const replace = visual(s) && visual(shape) ? { shape: s } : freshLayer(s)
              save({
                ...replace,
                start: l.start,
                enabled: l.enabled,
                name: l.name === shapes[shape] ? shapes[s] : l.name,
              })
            }}
          >
            {Object.entries(shapes).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {num('start', '시작 (초)')}
        {num('life', visual(shape) ? '수명 (초)' : '길이 (초)')}
      </div>
      {shape === 'sprite' && (
        <div className="artRow">
          <label>
            그림
            <select
              aria-label="레이어 그림"
              value={l.sprite}
              onChange={(e) => {
                const sprite = e.target.value
                const animation = p.assets.some(
                  (a) => a.outputPaths[0] === sprite && a.sourcePaths[0].endsWith('/animation.json'),
                )
                save({ sprite, animation })
              }}
            >
              <option value="">픽셀·애니메이션 선택</option>
              {artFiles(p).map((f) => (
                <option key={f.id} value={f.path}>
                  {f.path}
                </option>
              ))}
            </select>
          </label>
          <small>
            {l.animation ? '원본 FPS와 반복 설정을 따라가요.' : '프로젝트 그림의 원래 색을 써요.'}
          </small>
        </div>
      )}
      {shape === 'sound' && (
        <div className="artRow">
          <label>
            소리
            <select
              aria-label="레이어 소리"
              value={l.sound}
              onChange={(e) => save({ sound: e.target.value })}
            >
              {Object.entries(tones).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
              {p.files
                .filter(
                  (f) =>
                    f.owner !== 'source' &&
                    /\.(wav|ogg)$/i.test(f.path) &&
                    !p.assets.some(
                      (a) => a.outputPaths.includes(f.path) && a.sourcePaths[0].endsWith('/music.json'),
                    ),
                )
                .map((f) => (
                  <option key={f.id} value={f.path}>
                    {f.path}
                  </option>
                ))}
            </select>
          </label>
          {num('strength', '음량 (0~1)')}
          <small>길이가 지나면 재생을 멈춰요.</small>
        </div>
      )}
      {isCamera(shape) && (
        <div className="artRow">
          {num('strength', '강도 (0~1)')}
          <small>
            {shape === 'slow'
              ? '게임 시간만 느려져요. 1이면 잠시 멈춰요. 달빛 언덕의 움직이는 별로 비교하세요.'
              : shape === 'shake'
                ? '처음에 가장 크게 흔들리고 서서히 진정돼요.'
                : '화면 중심을 확대했다가 원래대로 돌아와요.'}
          </small>
        </div>
      )}
      {visual(shape) && (
        <>
          <div className="artRow">
            {num('count', '개수')}
            <label>
              방출
              <select
                aria-label="방출 방식"
                value={l.emit > 0 ? 'stream' : 'burst'}
                onChange={(e) => save({ emit: e.target.value === 'stream' ? l.life : 0 })}
              >
                <option value="burst">한 번에</option>
                <option value="stream">연속</option>
              </select>
            </label>
            {l.emit > 0 && num('emit', '방출 시간 (초)')}
            {num('x', 'X 위치')}
            {num('y', 'Y 위치')}
            {num('width', '방출 폭')}
          </div>
          <div className="artRow">
            {num('size', '시작 크기')}
            {num('endSize', '끝 크기')}
            {num('variation', '불규칙도')}
            {num('trail', '잔상')}
            <label>
              혼합
              <select
                aria-label="혼합 방식"
                value={l.add ? 'add' : 'alpha'}
                onChange={(e) => save({ add: e.target.value === 'add' })}
              >
                <option value="alpha">일반</option>
                <option value="add">가산 발광</option>
              </select>
            </label>
          </div>
        </>
      )}
      {(colored || shape === 'sprite') && (
        <div className="artRow">
          {colored && (
            <label>
              시작 색<input type="color" value={l.color} onChange={(e) => save({ color: e.target.value })} />
            </label>
          )}
          {num('opacity', '시작 불투명도')}→
          {colored && (
            <label>
              끝 색
              <input type="color" value={l.endColor} onChange={(e) => save({ endColor: e.target.value })} />
            </label>
          )}
          {num('endOpacity', '끝 불투명도')}
        </div>
      )}
      {visual(shape) && (
        <>
          <div className="artRow">
            {num('angle', '방향 (°)')}
            {num('spread', '확산 (°)')}
            {num('speed', '속도 (px/s)')}
            {num('gravity', '중력 (px/s²)')}
          </div>
          <div className="artRow">
            {num('accel', '가속도 (px/s²)')}
            {num('spin', '자전 (°/s)')}
            {num('orbit', '공전 (°/s)')}
          </div>
          <p>
            오른쪽 0° · 위 −90° · 아래 90° · 한 바퀴 360°. 중력은 아래로, 가속도는 진행 방향으로 작용해요.
          </p>
        </>
      )}
    </div>
  )
}
export function VfxEditor({
  doc,
  p,
  apply,
  stopRef,
  gesture,
}: {
  doc: Spark
  p: Project
  apply: (v: Spark) => void
  stopRef: ActionRef
  gesture: ActionRef
}) {
  const layers = doc.layers!
  const [picked, pick] = useState(0),
    index = Math.min(picked, layers.length - 1),
    l = layers[index]
  const [only, isolate] = useState<number>()
  const solo = only !== undefined && only < layers.length ? only : undefined
  const [kind, addKind] = useState<Shape>('spark')
  const head = useRef<HTMLDivElement>(null)
  const full = layers.length >= maxLayers
  const controls = useRef<HTMLDivElement>(null)
  function jump(toControls: boolean) {
    const target = toControls ? controls.current : head.current
    const parent = target?.closest('.studio')
    const stage = target?.closest('.fxEditor')?.querySelector('.vfxStage')
    if (!target || !parent || !stage) return
    const top =
      parent.getBoundingClientRect().top +
      (getComputedStyle(stage).position === 'sticky' ? stage.clientHeight : 0)
    parent.scrollTop += target.getBoundingClientRect().top - top - (toControls ? 0 : 42)
  }
  function commit(next: Layer[], target: number) {
    isolate(undefined)
    pick(target)
    apply({ ...doc, ...settings(next, doc.loop) })
  }
  const change = (i: number, next: Layer) =>
    apply({
      ...doc,
      ...settings(
        layers.map((v, k) => (k === i ? next : v)),
        doc.loop,
      ),
    })
  function move(to: number) {
    const next = layers.slice()
    next.splice(index, 1)
    next.splice(to, 0, l)
    commit(next, to)
  }
  return (
    <div className="fxEditor">
      <Stage {...{ p, layers, solo, stopRef, head }} loop={doc.loop} focus={index} jump={jump} />
      <div className="artRow fxTools">
        <strong>
          타임라인 · {layers.length}/{maxLayers}
        </strong>
        <label>
          <input
            type="checkbox"
            checked={!!doc.loop}
            onChange={(e) => apply({ ...doc, loop: e.target.checked })}
          />
          게임에서도 반복
        </label>
        {solo !== undefined && <button onClick={() => isolate(undefined)}>전체 보기</button>}
        <select aria-label="새 레이어 종류" value={kind} onChange={(e) => addKind(e.target.value as Shape)}>
          {Object.entries(shapes).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button disabled={full} onClick={() => commit([...layers, freshLayer(kind)], layers.length)}>
          <Plus />
          레이어 추가
        </button>
      </div>
      <Timeline {...{ layers, index, select: pick, change, solo, isolate, gesture, head }} />
      <p>
        배경을 눌러 재생 위치를 정해요. 눈은 게임 적용, S는 단독 미리보기예요. 막대를 끌어 시작을, 오른쪽 끝을
        끌어 수명을 바꿔요.
      </p>
      <div className="artRow fxTools" ref={controls}>
        <strong>
          {index + 1} · {l.name}
        </strong>
        <button disabled={!index} onClick={() => move(index - 1)}>
          <ArrowUp />
          위로
        </button>
        <button disabled={index === layers.length - 1} onClick={() => move(index + 1)}>
          <ArrowDown />
          아래로
        </button>
        <button
          disabled={full}
          onClick={() => {
            const next = layers.slice()
            next.splice(index + 1, 0, { ...l, name: l.name.slice(0, 28) + ' 복사' })
            commit(next, index + 1)
          }}
        >
          <Copy />
          복제
        </button>
        <button
          disabled={layers.length === 1}
          onClick={() =>
            commit(
              layers.filter((_, i) => i !== index),
              Math.min(index, layers.length - 2),
            )
          }
        >
          <Trash2 />
          삭제
        </button>
      </div>
      <LayerControls
        key={index + '-' + l.shape}
        p={p}
        l={l}
        save={(patch) => change(index, { ...l, ...patch })}
      />
      <p>
        ‘Lua로 사용’에서 초기화·갱신·그리기를 연결하고 이벤트에서 play(x, y)를 호출하세요. 기존 반짝임
        코드에는 새 연결 코드가 필요해요.
      </p>
    </div>
  )
}
