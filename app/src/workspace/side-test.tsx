import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Square } from 'lucide-react'
import { cameraX, startRun, stepRun, type Point, type SideMap } from '../project/side-map.ts'
import { drawSideScene } from './side-art.ts'

// The rehearsal owns all input and run state. It never writes into the project or the LÖVE save directory.
export function SideTest({
  data,
  at,
  exit,
  stopRef,
}: {
  data: SideMap
  at?: Point
  exit: () => void
  stopRef: RefObject<(() => void) | undefined>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [input] = useState(() => ({ keys: new Set<string>(), jump: false, reset: false }))
  const [stats, setStats] = useState('')
  const count = data.markers.filter((m) => m.type === 'gem').length
  useLayoutEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    node.focus({ preventScroll: true })
    node.scrollIntoView({ block: 'nearest' })
    const clear = () => {
      input.keys.clear()
      input.jump = false
      runner.target = undefined
    }
    let runner = startRun(data, at)
    function press(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || !node.closest('.sideTest')?.contains(document.activeElement))
        return
      const key = e.key.toLowerCase()
      if (key === 'escape') return exit()
      if (key === 'enter' && runner.won) input.reset = true
      if (!['arrowleft', 'arrowright', 'arrowup', 'a', 'd', 'w', ' ', 'r'].includes(key)) return
      if (e.target instanceof HTMLButtonElement && key === ' ') return
      e.preventDefault()
      if (e.repeat) return
      input.keys.add(key)
      if (key === 'r') input.reset = true
      if (key === 'arrowup' || key === ' ' || key === 'w') input.jump = true
    }
    const release = (e: KeyboardEvent) => input.keys.delete(e.key.toLowerCase())
    function tap(e: PointerEvent) {
      node.focus({ preventScroll: true })
      if (runner.won) {
        input.reset = true
        return
      }
      const b = node.getBoundingClientRect()
      runner.target = cameraX(data, runner.x) + (640 * (e.clientX - b.left)) / b.width
      if (e.clientY - b.top < b.height / 2) input.jump = true
    }
    const down = (a: string, b: string) => Number(input.keys.has(a) || input.keys.has(b))
    let last = performance.now(),
      frame = 0,
      shown = ''
    function tick(now: number) {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      if (input.reset) {
        runner = startRun(data, at)
        clear()
        input.reset = false
      }
      const dir = down('arrowright', 'd') - down('arrowleft', 'a')
      stepRun(data, runner, dir, input.jump, dt)
      input.jump = false
      drawSideScene(ctx, data, {
        camera: cameraX(data, runner.x),
        runner,
        walking: !!dir || runner.target !== undefined,
        time: now / 1000,
        terrain: true,
        objects: true,
        background: true,
      })
      const text =
        (runner.won ? '도착! · ' : '') +
        '보석 ' +
        runner.collected.length +
        ' / ' +
        count +
        ' · 추락 ' +
        runner.falls +
        ' · 부활 ' +
        (runner.checkpoint || '시험 위치')
      if (text !== shown) {
        shown = text
        setStats(text)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    stopRef.current = exit
    node.addEventListener('pointerdown', tap)
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', clear)
    return () => {
      cancelAnimationFrame(frame)
      if (stopRef.current === exit) stopRef.current = undefined
      node.removeEventListener('pointerdown', tap)
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', clear)
    }
  }, [data, at, exit, stopRef, input])
  return (
    <section className="sideTest">
      <div className="artRow">
        <strong>{at ? '구간 시험' : '전체 시험'}</strong>
        <button
          className="push"
          onClick={() => {
            input.reset = true
            canvas.current?.focus()
          }}
        >
          <RotateCcw />
          다시 출발
        </button>
        <button className="playClip" onClick={exit}>
          <Square />
          편집으로 돌아가기
        </button>
      </div>
      <div className="sideStage">
        <canvas ref={canvas} tabIndex={0} width={640} height={360} aria-label="횡스크롤 시험 화면" />
        <output>{stats}</output>
      </div>
      <div className="artRow sidePad">
        {(['arrowleft', 'arrowright'] as const).map((key, i) => (
          <button
            key={key}
            aria-label={i ? '오른쪽 이동' : '왼쪽 이동'}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              input.keys.add(key)
            }}
            onLostPointerCapture={() => input.keys.delete(key)}
          >
            {i ? <ArrowRight /> : <ArrowLeft />}
          </button>
        ))}
        <button
          className="push"
          onPointerDown={() => (input.jump = true)}
          onClick={(e) => {
            if (!e.detail) input.jump = true
          }}
        >
          <ArrowUp />
          점프
        </button>
      </div>
      <p>← → 이동 · Space 점프 · R 다시 출발 · Esc 편집으로 돌아가기</p>
      <p>화면을 누르면 그곳으로 이동해요. 위쪽을 누르면 점프해요. 시험 기록은 저장되지 않아요.</p>
    </section>
  )
}
