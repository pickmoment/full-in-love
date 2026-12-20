import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
  type CSSProperties,
} from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { duration, span, shapes, visual, type Layer } from '../project/vfx.ts'
import type { ActionRef } from './vfx-stage.tsx'
type Mode = 'start' | 'life'
type Draft = { index: number; next: Layer }
const seconds = (n: number) => Math.round(n * 100) / 100
export function Timeline({
  layers,
  index,
  select,
  change,
  solo,
  isolate,
  gesture,
  head,
}: {
  layers: Layer[]
  index: number
  select: (i: number) => void
  change: (i: number, next: Layer) => void
  solo?: number
  isolate: (i?: number) => void
  gesture: ActionRef
  head: RefObject<HTMLDivElement | null>
}) {
  const total = duration(layers)
  useLayoutEffect(() => {
    const rail = head.current!
    const row = rail.querySelector<HTMLElement>('[data-selected=true]')!
    const top = row.getBoundingClientRect().top - rail.getBoundingClientRect().top
    if (top < 23) rail.scrollTop += top - 23
    else if (top + row.offsetHeight > rail.clientHeight)
      rail.scrollTop += top + row.offsetHeight - rail.clientHeight
  }, [index, layers.length])
  const [draft, show] = useState<Draft>()
  const drag = useRef<{
    target: HTMLButtonElement
    pointer: number
    move: (x: number) => Draft
    cancel: () => void
  }>(undefined)
  useLayoutEffect(() => {
    const cancel = () => drag.current?.cancel()
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drag.current) {
        e.preventDefault()
        cancel()
      }
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
      cancel()
    }
  }, [layers])
  function handle(i: number, mode: Mode) {
    const l = layers[i],
      moving = mode === 'start'
    const min = moving ? 0 : 0.05,
      max = moving ? 10 : 8
    const next = (delta: number) => ({ ...l, [mode]: Math.min(max, Math.max(min, seconds(l[mode] + delta))) })
    const title = moving ? '시작' : visual(l.shape) ? '수명' : '길이'
    const own = (e: PointerEvent<HTMLButtonElement>) =>
      drag.current?.target === e.currentTarget && drag.current?.pointer === e.pointerId
        ? drag.current
        : undefined
    return (
      <button
        className={moving ? 'fxMove' : 'fxResize'}
        role="slider"
        aria-label={i + 1 + '번 ' + title}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={draft?.index === i ? draft.next[mode] : l[mode]}
        title={title + ' 조절 · 드래그 또는 방향키'}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            change(i, next((e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 0.1 : 0.01)))
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || gesture.current) return
          const target = e.currentTarget,
            pointer = e.pointerId,
            x = e.clientX,
            w = target.closest('.fxRail')!.getBoundingClientRect().width
          select(i)
          target.setPointerCapture(pointer)
          const cancel = () => {
            drag.current = undefined
            if (gesture.current === cancel) gesture.current = undefined
            if (target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer)
            show(undefined)
          }
          gesture.current = cancel
          drag.current = {
            target,
            pointer,
            cancel,
            move: (px) => ({ index: i, next: next(((px - x) * total) / w) }),
          }
        }}
        onPointerMove={(e) => {
          const d = own(e)
          if (d) show(d.move(e.clientX))
        }}
        onPointerUp={(e) => {
          const d = own(e)
          if (!d) return
          const result = d.move(e.clientX)
          d.cancel()
          if (result.next[mode] !== l[mode]) change(i, result.next)
        }}
        onPointerCancel={(e) => own(e)?.cancel()}
        onLostPointerCapture={(e) => own(e)?.cancel()}
      >
        {moving ? shapes[l.shape] : 'Ⅱ'}
      </button>
    )
  }
  return (
    <div ref={head} className="fxTimeline">
      <div className="fxLine fxRuler">
        <span>레이어 · 아래가 앞</span>
        <div>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <small key={t}>{seconds(total * t)}s</small>
          ))}
        </div>
        <span>길이</span>
      </div>
      {layers.map((saved, i) => {
        const l = draft?.index === i ? draft.next : saved
        const color =
          visual(l.shape) || l.shape === 'flash'
            ? 'color-mix(in srgb,' + l.color + ' 65%, white)'
            : l.shape === 'sound'
              ? '#80e0bc'
              : '#baabff'
        return (
          <div
            className="fxLine"
            key={i}
            data-selected={i === index}
            data-muted={!l.enabled || (solo !== undefined && solo !== i)}
            style={{ '--fx-ink': color } as CSSProperties}
          >
            <div className="fxTrack">
              <button
                aria-pressed={l.enabled}
                aria-label={i + 1 + '번 적용'}
                title="게임과 미리보기에 적용"
                onClick={() => change(i, { ...l, enabled: !l.enabled })}
              >
                {l.enabled ? <Eye /> : <EyeOff />}
              </button>
              <button
                aria-pressed={solo === i}
                aria-label={i + 1 + '번 단독'}
                title="이 레이어만 미리보기"
                onClick={() => {
                  select(i)
                  isolate(solo === i ? undefined : i)
                }}
              >
                S
              </button>
              <button aria-pressed={index === i} title={l.name} onClick={() => select(i)}>
                {i + 1} · {l.name}
              </button>
            </div>
            <div className="fxRail" onClick={() => select(i)}>
              <div
                className="fxBlock"
                style={{
                  left: 'min(calc(100% - 26px),' + (100 * l.start) / total + '%)',
                  width: (100 * span(l)) / total + '%',
                }}
              >
                {handle(i, 'start')}
                {handle(i, 'life')}
              </div>
            </div>
            <span>{seconds(span(l))}s</span>
          </div>
        )
      })}
    </div>
  )
}
