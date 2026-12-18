import { useEffect, useMemo, useReducer, useRef, useState, type MutableRefObject } from 'react'
import { Redo2, Undo2, Code2 } from 'lucide-react'
import { frame, groupFor, putArt, readArt, scenePath, strip, type Art, type Strip } from '../project/art.ts'
import { artPresetFrames, artPresets, availableAssetPath } from '../project/asset-presets.ts'
import { blank, png, raster } from '../project/png.ts'
import type { Entry, Project } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Display } from '../runtime/viewport.ts'
import { Paint, Picture, type DrawingTool } from './paint.tsx'
import { Stage } from './stage.tsx'
import './studio.css'

type Step = { doc: Art; selection: string }
export class Tools {
  undo: Step[] = []
  redo: Step[] = []
  selection = ''
  zoom = 8
  color = [255, 112, 153, 255]
  recentColors: number[][] = []
  tool: DrawingTool = 'pencil'
  brushSize = 1
  filledShape = false
  onion = false
}
export type Controls = {
  tools: Tools
  refresh: () => void
  commit: (d: Art, selection?: string) => boolean
  gesture: MutableRefObject<(() => void) | undefined>
  error: (message: string) => void
}
export function title(p: Project, f: Entry) {
  if (f.path === scenePath) return '장면 배치'
  const group = p.assets.find((a) => a.sourcePaths[0] === f.path)
  if (group)
    return (
      (group.outputPaths.length === 2 ? '애니메이션 · ' : '픽셀 · ') +
      group.outputPaths[0].replace(/^assets\//, '')
    )
  return f.path
}

export type Creation = {
  preset?: string
  practicePath?: string
  kind: 'art'
  type: Strip['kind']
  from?: Entry
  convert?: boolean
  source?: Strip
}
export function NewArt({
  action,
  project,
  create,
}: {
  action: Creation
  project: Project
  create: (d: Strip, convert?: Entry) => void
}) {
  const { from, type, convert, source } = action
  const isNew = !from && !source
  const presets = artPresets[type]
  const [presetId, setPreset] = useState(action.preset ?? '')
  const [customPath, setPath] = useState<string>()
  const [importPath, setImportPath] = useState<string>()
  const [size, setSize] = useState([32, 32])
  const [bytes, setBytes] = useState(from?.data)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const label = type === 'pixel' ? '픽셀' : '애니메이션'
  const suffix = type === 'animation' ? '_frames.lua' : undefined
  const selected = presets.find((preset) => preset.id === presetId)
  const pictures = useMemo(() => (selected ? artPresetFrames(selected) : []), [selected])
  const originalPath = source?.path ?? from?.path
  const seedPath = originalPath
    ? originalPath.slice(0, -4) + (source || type === 'pixel' ? '_copy.png' : '_walk.png')
    : (importPath ?? 'assets/' + (selected?.id ?? (type === 'pixel' ? 'pixel' : 'walk')) + '.png')
  const path =
    action.practicePath ??
    (convert ? from!.path : (customPath ?? availableAssetPath(project, seedPath, suffix)))
  async function load(file: File) {
    setBusy(true)
    setInvalid(false)
    try {
      const data = new Uint8Array(await file.arrayBuffer()),
        image = raster(data)
      setPreset('')
      setBytes(data)
      setSize([image.width, image.height])
      setImportPath('assets/' + file.name.slice(0, -4) + '.png')
      setError('')
    } catch (e) {
      setInvalid(true)
      setError(file.name + ' · ' + e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        try {
          if (source) {
            create({
              ...source,
              id: crypto.randomUUID(),
              path,
              frames: source.frames.map((f) => frame(f.bytes.slice())),
            })
            return
          }
          const doc = strip(type, path, pictures[0] ?? bytes ?? png(blank(size[0], size[1])))
          if (selected) {
            doc.fps = selected.fps ?? doc.fps
            doc.frames.push(...pictures.slice(1).map(frame))
          }
          create(doc, convert ? from : undefined)
        } catch (e) {
          setError(String(e))
        }
      }}
    >
      <h2>{convert ? '기존 파일을 픽셀 원본으로 전환' : source ? label + ' 복제' : label + ' 만들기'}</h2>
      {convert ? (
        <p>{from!.path}의 경로와 ID를 유지합니다. 앞으로 이 파일은 편집 원본에서 자동 생성됩니다.</p>
      ) : (
        <>
          {originalPath && <p>{originalPath}에서 복사</p>}
          {isNew && (
            <>
              <label className="presetPicker">
                프리셋
                <select
                  aria-label="프리셋"
                  value={presetId}
                  disabled={busy}
                  onChange={(e) => {
                    setPreset(e.target.value)
                    setBytes(undefined)
                    setImportPath(undefined)
                    setInvalid(false)
                    setError('')
                  }}
                >
                  <option value="">빈 {type === 'pixel' ? '그림' : '애니메이션'}</option>
                  {presets.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </select>
              </label>
              {selected && (
                <div
                  className="artPresetPreview"
                  role="img"
                  aria-label={selected.name + ' · ' + pictures.length + '프레임'}
                >
                  {pictures.map((picture, index) => (
                    <div key={index} className="checker">
                      <Picture bytes={picture} />
                    </div>
                  ))}
                </div>
              )}
              <label>
                PNG 열기
                <input
                  type="file"
                  accept="image/png"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void load(f)
                    e.target.value = ''
                  }}
                />
              </label>
              {!selected && (
                <div className="dimensions">
                  {['너비', '높이'].map((name, i) => (
                    <label key={i}>
                      {name} (px)
                      <input
                        type="number"
                        min="1"
                        required
                        disabled={!!bytes}
                        value={size[i] || ''}
                        onChange={(e) => setSize(size.map((n, j) => (i === j ? Number(e.target.value) : n)))}
                      />
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          {action.practicePath && (
            <p>수업에서 이 경로로 그림을 불러와요. 다른 프리셋을 골라도 경로는 유지돼요.</p>
          )}
          <label>
            출력 경로
            <input
              required
              readOnly={!!action.practicePath}
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
          </label>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button disabled={busy || invalid} className="primary">
          {convert ? '전환 확인' : source ? '복사본 만들기' : label + ' 만들기'}
        </button>
      </div>
    </form>
  )
}

export function Studio({
  s,
  f,
  cache,
  gesture,
  display,
  insert,
  copy,
  open,
}: {
  s: Session
  f: Entry
  cache: Map<string, Tools>
  gesture: Controls['gesture']
  display: Display
  insert: (f: Entry) => void
  copy: (a: Creation) => void
  open: (f: Entry) => void
}) {
  const p = s.project
  const [tools] = useState(() => {
    if (!cache.has(f.id)) {
      const initial = new Tools()
      if (f.path !== scenePath) {
        const art = readArt(p, f)
        if (art.kind !== 'scene' && Math.max(art.w, art.h) <= 16) initial.zoom = 0
      }
      cache.set(f.id, initial)
    }
    return cache.get(f.id)!
  })
  const [, refresh] = useReducer((n) => n + 1, 0)
  const [error, setError] = useState('')
  const sourceGroup = p.assets.find((a) => a.sourcePaths[0] === f.path)
  const doc = useMemo(() => readArt(p, f), [f, sourceGroup])
  const output = doc.kind === 'scene' ? undefined : p.files.find((file) => file.path === doc.path)
  const ready = output && groupFor(p, output.path)?.status === 'ready'
  const root = useRef<HTMLDivElement>(null)
  function apply(next: Art, selection = tools.selection, direction?: 'undo' | 'redo') {
    if (gesture.current || next === doc) return false
    try {
      if (!s.project.files.includes(f)) throw Error('원본이 바뀌었습니다. 다시 시도하세요.')
      const updated = putArt(s.project, next)
      if (updated === s.project) return false
      const history = direction === 'undo' ? tools.redo : tools.undo
      history.push({ doc, selection: tools.selection })
      if (history.length > 80) history.shift()
      if (direction) tools[direction].pop()
      else tools.redo = []
      tools.selection = selection
      setError('')
      s.update(updated)
      return true
    } catch (e) {
      setError(String(e))
      return false
    }
  }
  function travel(direction: 'undo' | 'redo') {
    const step = tools[direction].at(-1)
    if (step) apply(step.doc, step.selection, direction)
  }
  useEffect(() => {
    root.current?.focus()
    const cancel = () => gesture.current?.()
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) cancel()
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
      gesture.current = undefined
    }
  }, [gesture])
  const controls = { tools, refresh, commit: apply, gesture, error: setError }
  return (
    <div
      className="studio"
      ref={root}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.target instanceof HTMLInputElement) return
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          travel(e.shiftKey ? 'redo' : 'undo')
        }
      }}
    >
      <div className="artRow artHeader">
        <button aria-label="실행 취소" disabled={!tools.undo.length} onClick={() => travel('undo')}>
          <Undo2 />
        </button>
        <button aria-label="다시 적용" disabled={!tools.redo.length} onClick={() => travel('redo')}>
          <Redo2 />
        </button>
        <strong>{doc.kind === 'scene' ? '장면 · 640×360' : doc.w + '×' + doc.h + ' px'}</strong>
        {doc.kind !== 'scene' && (
          <>
            <button className="push" disabled={!ready} onClick={() => insert(output!)}>
              <Code2 />
              Lua로 사용
            </button>
            {doc.kind === 'pixel' && (
              <button
                disabled={!ready}
                onClick={() => copy({ kind: 'art', type: 'animation', from: output })}
              >
                애니메이션 만들기
              </button>
            )}
            <button onClick={() => copy({ kind: 'art', type: doc.kind, source: doc })}>복사본 만들기</button>
          </>
        )}
        {doc.kind === 'scene' && p.files.some((f) => f.path === 'game/dialogue.lua') && (
          <button className="push" onClick={() => open(p.files.find((f) => f.path === 'game/dialogue.lua')!)}>
            대사·조건 열기
          </button>
        )}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {doc.kind === 'scene' ? (
        <Stage {...controls} doc={doc} p={p} display={display} />
      ) : (
        <Paint {...controls} doc={doc} />
      )}
    </div>
  )
}
