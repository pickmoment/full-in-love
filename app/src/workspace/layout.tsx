import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Maximize2, Minimize2, PanelsTopLeft, RotateCcw } from 'lucide-react'

const names = { tree: '파일·에셋 탐색기', game: '게임 미리보기', help: 'API 도움말', console: '콘솔' }
type Pane = keyof typeof names
type View = 'code' | 'game' | 'help'
type Focus = 'asset' | 'game'
type Area = Pane | 'asset'
type Size = 'left' | 'right' | 'bottom' | 'top'
type Preferences = Record<Pane, boolean> & Partial<Record<Size, number>>
const initial: Preferences = { tree: true, game: true, help: true, console: true }

function read(key: string, course: boolean, artCourse: boolean) {
  const prefs: Preferences = course
    ? { ...initial, help: false, console: !artCourse, left: 318 }
    : { ...initial }
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    for (const name of Object.keys(names) as Pane[])
      if (typeof saved[name] === 'boolean') prefs[name] = saved[name]
    for (const size of ['left', 'right', 'bottom', 'top'] as const)
      if (Number.isFinite(saved[size])) prefs[size] = saved[size]
  } catch {
    // Private browsing may disable storage. Keep changes for this session.
  }
  return prefs
}

const grip = 6
const clamp = (n: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, n)))

export function useLayout(projectId: string, hasMetrics: boolean, course = false, artCourse = false) {
  const key = 'full-in-love:layout:1:' + projectId
  const [prefs, setPrefs] = useState(() => read(key, course, artCourse))
  const [preset, setFocus] = useState<Focus>()
  const [maximized, setMaximized] = useState<Area>()
  const [panel, select] = useState<View>('code')
  const [outline, setOutline] = useState(false)
  const [drawer, setDrawer] = useState(course && innerWidth <= 1120)
  const grid = useRef<HTMLDivElement>(null)
  const [{ width, height }, setBounds] = useState({ width: innerWidth, height: innerHeight - 60 })
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setBounds({ width, height })
    })
    observer.observe(grid.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
    } catch {
      // Layout storage is optional and independent of project data.
    }
  }, [key, prefs])

  // Temporary views never overwrite the desktop arrangement.
  const narrow = width <= 1120
  const mobile = width <= 800
  const visible = maximized
    ? {
        tree: maximized === 'tree',
        game: maximized === 'game',
        help: maximized === 'help',
        console: maximized === 'console',
      }
    : {
        tree: narrow ? drawer : !preset && (prefs.tree || outline),
        game: preset ? preset === 'game' : mobile ? panel === 'game' : prefs.game,
        help: !preset && (mobile ? panel === 'help' : prefs.help),
        console: !preset && prefs.console,
      }
  const editing = maximized
    ? maximized === 'asset'
    : preset
      ? preset === 'asset'
      : !mobile || panel === 'code'
  const side = visible.game || visible.help
  const split = visible.game && visible.help
  const hasLeft = visible.tree && !narrow && !maximized
  const hasRight = side && !mobile && editing
  const available = width - 360 - grip * (Number(hasLeft) + Number(hasRight))
  const defaultLeft = narrow ? 0 : clamp(width * 0.16, 201, 265)
  const left = hasLeft
    ? clamp(prefs.left ?? (outline ? 276 : defaultLeft), 201, available - (hasRight ? 340 : 0))
    : 0
  const right = hasRight
    ? clamp(prefs.right ?? (width - defaultLeft) / (narrow ? 2.15 : 2.3), 340, available - left)
    : 0
  const maxBottom = Math.max(Math.floor(height * 0.3), height - 210 - grip)
  const bottom =
    visible.console && !maximized
      ? clamp(prefs.bottom ?? (mobile ? 145 : clamp(innerHeight * 0.2, 140, 260)), 98, maxBottom)
      : 0
  const maxTop = Math.max(Math.floor(height * 0.6), height - 120 - grip)
  // Reserve space for the toolbar and statistics around the default 16:9 canvas.
  const gameControls = 163 + (hasMetrics ? (right >= 594 ? 40 : 80) : 0)
  const top = clamp(prefs.top ?? (right * 9) / 16 + gameControls, 275, maxTop)
  const style = maximized
    ? { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr)' }
    : {
        gridTemplateColumns: `${left}px ${hasLeft ? grip : 0}px minmax(0, 1fr) ${hasRight ? grip : 0}px ${right}px`,
        gridTemplateRows: `minmax(0, 1fr) ${bottom ? grip : 0}px ${bottom}px`,
      }
  function toggleFocus(mode: Focus) {
    setDrawer(false)
    setFocus(preset === mode ? undefined : mode)
  }
  function toggleMaximize(mode: Area) {
    setMaximized((current) => (current === mode ? undefined : mode))
  }
  function setPanel(next: View, keepDrawer = false) {
    if (maximized !== (next === 'code' ? 'asset' : next)) setMaximized(undefined)
    select(next)
    if (!keepDrawer) setDrawer(false)
    if (narrow) setOutline(false)
    if (next === 'code') {
      if (preset === 'game') setFocus(undefined)
    } else if (!visible[next]) {
      setFocus(undefined)
      if (!mobile && !prefs[next]) setPrefs((old) => ({ ...old, [next]: true }))
    }
  }
  function showOutline(next: boolean, keepDrawer = false) {
    setOutline(next)
    if (next || maximized === 'tree') setMaximized(undefined)
    if (next) setFocus(undefined)
    if (narrow) setDrawer(next || keepDrawer)
  }
  function toggle(name: Pane) {
    if (maximized) {
      setMaximized(undefined)
      return
    }
    if (name === 'tree' && outline) {
      showOutline(false)
      if (!narrow && !preset) setPrefs((old) => ({ ...old, tree: false }))
      return
    }
    if (narrow && name === 'tree') setDrawer(!drawer)
    else if (mobile && (name === 'game' || name === 'help')) setPanel(visible[name] ? 'code' : name)
    else if (preset) setFocus(undefined)
    else setPrefs((old) => ({ ...old, [name]: !old[name] }))
  }
  function restore() {
    setOutline(false)
    setFocus(undefined)
    setMaximized(undefined)
    setDrawer(false)
    setPrefs(initial)
    select('code')
  }
  function divider(size: Size, name: string, value: number, min: number, max: number) {
    return (
      <Divider
        size={size}
        name={name}
        value={value}
        min={Math.min(min, max)}
        max={max}
        resize={(next) => setPrefs((old) => ({ ...old, [size]: next }))}
      />
    )
  }
  return {
    grid,
    style,
    visible,
    editing,
    drawer,
    outline,
    showOutline,
    narrow,
    panel,
    setPanel,
    toggle,
    restore,
    mobile,
    preset,
    toggleFocus,
    maximized,
    toggleMaximize,
    setMaximized,
    gameHeight: split ? top : undefined,
    left: hasLeft && divider('left', '탐색기 너비', left, 201, available - right),
    right: hasRight && divider('right', '게임·도움말 너비', right, 340, available - left),
    bottom: bottom > 0 && divider('bottom', '콘솔 높이', bottom, 98, maxBottom),
    top: split && divider('top', '게임 높이', top, 275, maxTop),
  }
}

function Divider({
  size,
  name,
  min,
  max,
  value,
  resize,
}: {
  size: Size
  name: string
  min: number
  max: number
  value: number
  resize: (value: number) => void
}) {
  const vertical = size === 'left' || size === 'right'
  const direction = size === 'right' || size === 'bottom' ? -1 : 1
  const start = useRef({ at: 0, value: 0 })
  const change = (n: number) => resize(clamp(n, min, max))
  return (
    <div
      className={'divider divider-' + size}
      role="separator"
      tabIndex={0}
      aria-label={name}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value + 'px'}
      title={name + ' 조절 · 드래그 또는 방향키'}
      onKeyDown={(e) => {
        const previous = vertical ? 'ArrowLeft' : 'ArrowUp'
        const next = vertical ? 'ArrowRight' : 'ArrowDown'
        if (e.key === 'Home') change(min)
        else if (e.key === 'End') change(max)
        else if (e.key === previous || e.key === next)
          change(value + (e.key === next ? 1 : -1) * direction * (e.shiftKey ? 1 : 10))
        else return
        e.preventDefault()
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { at: vertical ? e.clientX : e.clientY, value }
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        change(start.current.value + direction * ((vertical ? e.clientX : e.clientY) - start.current.at))
      }}
    />
  )
}

type Layout = ReturnType<typeof useLayout>
const MaximizeContext = createContext<Pick<Layout, 'maximized' | 'toggleMaximize'> | null>(null)

export function WorkspaceGrid({ layout, children }: { layout: Layout; children: ReactNode }) {
  return (
    <MaximizeContext value={layout}>
      <div className="grid" ref={layout.grid} style={layout.style}>
        {children}
      </div>
    </MaximizeContext>
  )
}

const labels = { asset: '편집기', game: '게임', tree: '탐색기', help: '도움말', console: '콘솔' }

export function MaximizeButton({ mode, name, push }: { mode: Area; name?: string; push?: boolean }) {
  const layout = useContext(MaximizeContext)
  if (!layout) return null
  const maximized = layout.maximized === mode
  const label = (name ?? labels[mode]) + (maximized ? ' 복원' : ' 최대화')
  return (
    <button
      className={push ? 'maximize push' : 'maximize'}
      data-maximized={maximized}
      aria-label={label}
      title={maximized ? '이전 배치로 복원 (Esc)' : label}
      onClick={() => layout.toggleMaximize(mode)}
    >
      {maximized ? <Minimize2 /> : <Maximize2 />}
    </button>
  )
}

export function ViewMenu({ layout, errors }: { layout: ReturnType<typeof useLayout>; errors: number }) {
  const { visible, toggle, preset, toggleFocus, mobile, restore } = layout
  return (
    <>
      <button className="viewButton" popoverTarget="layoutMenu" aria-label="보기">
        <PanelsTopLeft />
        보기
        {errors > 0 && (
          <span className="error" title="콘솔 오류">
            {errors}
          </span>
        )}
      </button>
      <div popover="auto" id="layoutMenu">
        {(Object.keys(names) as Pane[]).map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={visible[name]}
              disabled={!!preset}
              onChange={() => toggle(name)}
            />
            {names[name]}
            {name === 'console' && errors > 0 && <span className="error push">오류 {errors}</span>}
          </label>
        ))}
        {(!mobile || preset) && (
          <>
            <hr />
            {(['asset', 'game'] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={preset === mode}
                popoverTarget="layoutMenu"
                popoverTargetAction="hide"
                onClick={() => toggleFocus(mode)}
              >
                {mode === 'asset' ? '에셋 집중' : '게임 집중'}
                {preset === mode && ' 해제'}
              </button>
            ))}
          </>
        )}
        <hr />
        <button onClick={restore} popoverTarget="layoutMenu" popoverTargetAction="hide">
          <RotateCcw />
          기본 배치로 복원
        </button>
      </div>
    </>
  )
}
