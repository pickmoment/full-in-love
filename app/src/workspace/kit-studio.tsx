import './studio.css'
import './asset-library.css'
import { lazy, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Code2, Download, Undo2, Redo2 } from 'lucide-react'
import {
  kitFor,
  kitNames,
  readKit,
  putKit,
  kitDependencies,
  type Kit,
  type KitData,
  type KitKind,
} from '../project/kit.ts'
import { triggerKeys, type Cue, type Light } from '../project/cues.ts'
import { isEffectAsset, readEffect } from '../project/effects.ts'
import { duration, layer } from '../project/vfx.ts'
import { artEntry } from '../project/art.ts'
import { type Entry, type Project } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Piece } from './side-tools.ts'
import { drawVfx, imagesFor } from './vfx-render.ts'
import { CuePlayer } from './vfx-audio.ts'
import { NumberField } from './number.tsx'

const CatalogEditor = lazy(() => import('./catalog.tsx').then((m) => ({ default: m.CatalogEditor })))
const SideEditor = lazy(() => import('./side-editor.tsx').then((m) => ({ default: m.SideEditor })))
const WorldEditor = lazy(() => import('./world.tsx').then((m) => ({ default: m.WorldEditor })))
const ContentEditor = lazy(() => import('./content.tsx').then((m) => ({ default: m.ContentEditor })))

export type KitCreation = { kind: 'kit'; type: KitKind; preset: string; label: string; source?: Kit }
export type KitHistory = { undo: KitData[]; redo: KitData[] }
type Stop = RefObject<(() => void) | undefined>

function CueEditor({
  data: d,
  change,
  project: p,
  stopRef,
}: {
  data: Cue | Light
  change: (d: KitData) => void
  project: Project
  stopRef: Stop
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [player] = useState(() => new CuePlayer())
  const [error, setError] = useState('')
  const play = useRef(() => {})
  const files = p.files.filter((f) => f.owner !== 'source' && /\.(wav|ogg)$/i.test(f.path))
  const effects = useMemo(
    () =>
      p.assets.flatMap((a) => {
        if (!isEffectAsset(a) || !a.sourcePaths[0].endsWith('/spark.json') || a.status !== 'ready') return []
        const fx = readEffect(p, artEntry(p, a))
        return fx.kind === 'spark' && fx.layers
          ? [{ path: a.outputPaths[1], layers: fx.layers.filter((l) => l.enabled) }]
          : []
      }),
    [p],
  )
  useLayoutEffect(() => {
    const node = canvas.current!,
      ctx = node.getContext('2d')!
    const layers = d.kind === 'cue' ? (effects.find((f) => f.path === d.effect)?.layers ?? []) : []
    const images = imagesFor(
      p,
      layers.map((l) => l.sprite),
    )
    const draw = (t: number) => {
      drawVfx(node, layers, false, t, d, 'night', images, 0)
      ctx.save()
      if (d.kind === 'light') {
        const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.radius)
        g.addColorStop(0, d.color + '00')
        g.addColorStop(1, d.color)
        ctx.globalAlpha = d.strength / 100
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 640, 360)
      } else {
        ctx.globalAlpha = Math.max(0, 1 - t)
        ctx.fillStyle = '#ffeb88'
        ctx.font = 'bold 20px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(d.text, d.x, d.y + 18 - 35 * t)
      }
      ctx.restore()
    }
    draw(0.15)
    let frame = 0
    const stop = () => {
      cancelAnimationFrame(frame)
      player.stop()
    }
    stopRef.current = stop
    play.current = () => {
      if (d.kind !== 'cue') return
      stop()
      setError('')
      const sounds = d.sound
        ? [...layers, { ...layer('sound'), sound: d.sound, life: 30, strength: 1, start: 0 }]
        : layers
      void player.play(p, sounds, 0, 1).catch((e) => setError(String(e)))
      const start = performance.now(),
        end = Math.max(1, duration(layers))
      function tick() {
        const t = (performance.now() - start) / 1000
        draw(t)
        if (t < end) frame = requestAnimationFrame(tick)
      }
      tick()
    }
    return () => {
      stop()
      if (stopRef.current === stop) stopRef.current = undefined
    }
  }, [p, d, effects, player, stopRef])
  useLayoutEffect(() => () => player.dispose(), [player])
  return (
    <>
      <div className="artRow">
        {d.kind === 'cue' ? (
          <>
            <label>
              실행 조건
              <select value={d.key} onChange={(e) => change({ ...d, key: e.target.value })}>
                {Object.entries(triggerKeys).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              표시 문구
              <input
                value={d.text}
                maxLength={100}
                onChange={(e) => change({ ...d, text: e.target.value })}
              />
            </label>
            <button onClick={() => play.current()}>이벤트 테스트</button>
            <button onClick={() => stopRef.current?.()}>정지</button>
          </>
        ) : (
          <>
            <label>
              그늘 색
              <input type="color" value={d.color} onChange={(e) => change({ ...d, color: e.target.value })} />
            </label>
            <label>
              어둡기
              <input
                type="range"
                value={d.strength}
                onChange={(e) => change({ ...d, strength: +e.target.value })}
              />
              {d.strength}%
            </label>
            <label>
              빛 반경
              <input
                type="range"
                min="1"
                max="800"
                value={d.radius}
                onChange={(e) => change({ ...d, radius: +e.target.value })}
              />
              {d.radius}px
            </label>
          </>
        )}
      </div>
      <canvas
        className="kitCanvas"
        width={640}
        height={360}
        ref={canvas}
        aria-label="위치 미리보기"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect()
          change({
            ...d,
            x: Math.round(((e.clientX - b.left) * 640) / b.width),
            y: Math.round(((e.clientY - b.top) * 360) / b.height),
          })
        }}
      />
      <div className="artRow">
        <NumberField label="X" value={d.x} save={(x) => change({ ...d, x })} />
        <NumberField label="Y" value={d.y} save={(y) => change({ ...d, y })} />
        <span>화면을 눌러 위치를 정하세요.</span>
      </div>
      {d.kind === 'cue' ? (
        <>
          <div className="artRow">
            <label>
              이벤트 소리
              <select value={d.sound} onChange={(e) => change({ ...d, sound: e.target.value })}>
                <option value="">없음</option>
                {d.sound && !files.some((f) => f.path === d.sound) && (
                  <option value={d.sound}>누락 · {d.sound}</option>
                )}
                {files.map((f) => (
                  <option key={f.id}>{f.path}</option>
                ))}
              </select>
            </label>
            <label>
              이벤트 효과
              <select value={d.effect} onChange={(e) => change({ ...d, effect: e.target.value })}>
                <option value="">없음</option>
                {d.effect && !effects.some((f) => f.path === d.effect) && (
                  <option value={d.effect}>누락 · {d.effect}</option>
                )}
                {effects.map((f) => (
                  <option key={f.path}>{f.path}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="readout">
            프로젝트에서 만든 효과음과 레이어 효과를 연결하세요. 게임에서 직접 호출하려면 실행 조건을 바꾸고
            ‘Lua로 사용’의 호출 예를 복사하세요.
          </p>
        </>
      ) : (
        <p className="readout">
          게임에서 조명을 적용할 장면을 먼저 그리고 그 뒤에 조명을 그리세요. 셰이더를 사용할 수 없으면 약한
          단색 그늘로 표시합니다.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
function downloadLua(output: Entry) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([output.data], { type: 'text/plain' }))
  link.download = output.path.split('/').at(-1)!
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function KitStudio({
  mapTarget,
  s,
  f,
  cache,
  insert,
  open,
  copy,
  stopRef,
  links,
}: {
  s: Session
  f: Entry
  mapTarget?: Piece
  cache: Map<string, KitHistory>
  insert: (f: Entry) => void
  open: (f: Entry) => void
  copy: (action: KitCreation) => void
  stopRef: Stop
  links: () => void
}) {
  const p = s.project
  const a = kitFor(p, f.path)!
  const doc = useMemo(() => readKit(p, a), [f])
  const d = doc.data
  const [history] = useState(() => {
    if (!cache.has(f.id)) cache.set(f.id, { undo: [], redo: [] })
    return cache.get(f.id)!
  })
  const [error, setError] = useState('')
  const output = a.status === 'ready' ? p.files.find((f) => f.path === doc.path) : undefined
  const missing = kitDependencies(d).filter(
    (path) => !p.files.some((f) => f.path === path) && !p.assets.some((a) => a.outputPaths.includes(path)),
  )
  function change(data: KitData, dir?: 'undo' | 'redo') {
    try {
      if (!s.project.files.includes(f)) throw Error('원본이 변경되었습니다. 다시 시도하세요.')
      const updated = putKit(s.project, { ...doc, data })
      setError('')
      if (updated === s.project) return
      const stack = dir === 'undo' ? history.redo : history.undo
      stack.push(d)
      if (stack.length > 80) stack.shift()
      if (dir) history[dir].pop()
      else history.redo = []
      s.update(updated)
    } catch (e) {
      setError(String(e))
    }
  }
  function travel(dir: 'undo' | 'redo') {
    const step = history[dir].at(-1)
    if (step) change(step, dir)
  }
  return (
    <div
      className="studio kitStudio"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (
          e.nativeEvent.isComposing ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
          return
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          travel(e.shiftKey ? 'redo' : 'undo')
        }
      }}
    >
      <div className="artRow artHeader">
        <button aria-label="실행 취소" disabled={!history.undo.length} onClick={() => travel('undo')}>
          <Undo2 />
        </button>
        <button aria-label="다시 적용" disabled={!history.redo.length} onClick={() => travel('redo')}>
          <Redo2 />
        </button>
        <strong>
          {kitNames[d.kind]} · {doc.path}
        </strong>
        <button className="push" disabled={!output} onClick={() => insert(output!)}>
          <Code2 />
          Lua로 사용
        </button>
        <button disabled={!output} onClick={() => open(output!)}>
          Lua 보기
        </button>
        <button onClick={links}>사용처</button>
        <button disabled={!output} onClick={() => downloadLua(output!)}>
          <Download />
          Lua 저장
        </button>
        <button
          onClick={() =>
            copy({ kind: 'kit', type: d.kind, preset: 'copy', label: kitNames[d.kind], source: doc })
          }
        >
          복사본 만들기
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {missing.length > 0 && (
        <p className="warning">
          누락된 파일 · {missing.join(', ')} · 다른 파일을 선택하거나 연결을 해제하세요.
        </p>
      )}
      {d.kind === 'catalog' ? (
        <CatalogEditor data={d} change={change} />
      ) : d.kind === 'side' ? (
        <SideEditor target={mapTarget} data={d} change={change} stopRef={stopRef} />
      ) : d.kind === 'world' ? (
        <WorldEditor
          pathName={doc.path}
          data={d.world}
          change={(world) => change({ kind: 'world', world })}
          project={p}
        />
      ) : d.kind === 'cue' || d.kind === 'light' ? (
        <CueEditor data={d} change={change} project={p} stopRef={stopRef} />
      ) : (
        <ContentEditor stopRef={stopRef} data={d} change={change} project={p} />
      )}
    </div>
  )
}
