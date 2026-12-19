import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Code2,
  ExternalLink,
  FilePlus2,
  FileText,
  Folder,
  Image,
  Music,
  Search,
  Upload,
  X,
} from 'lucide-react'
import { decode, extension, luaFiles, type Entry, type Project } from '../project/model.ts'
import { matches, task, type Analysis, type Task, type Reference } from '../analysis/lua.ts'
import { api } from '../editor/api.ts'
import type { Editors } from '../editor/code.ts'
export function useAnalysis(p: Project) {
  const [results, setResults] = useState<Record<string, Analysis & Omit<Task, 'source' | 'paths'>>>({})
  const [worker] = useState(
    () => new Worker(new URL('../analysis/analyze.worker.ts', import.meta.url), { type: 'module' }),
  )
  const latest = useRef(p)
  latest.current = p
  useEffect(() => {
    worker.onmessage = ({ data }) => {
      if (matches(latest.current, data)) setResults((old) => ({ ...old, [data.fileId]: data }))
    }
    return () => worker.terminate()
  }, [worker])
  useEffect(() => {
    if (p.assets.some((a) => a.status === 'pending' && a.outputIds)) return
    for (const f of luaFiles(p))
      if (!results[f.id] || !matches(p, results[f.id])) worker.postMessage(task(p, f))
  }, [p, worker])
  return Object.values(results)
    .filter((r) => matches(p, r))
    .flatMap((r) => r.refs)
}
export function Modal({
  children,
  close,
  wide = false,
  labelledBy,
}: {
  children: ReactNode
  close: () => void
  wide?: boolean
  labelledBy?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-labelledby={labelledBy}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <button className="close" aria-label="닫기" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}
export function Icon({ path }: { path: string }) {
  switch (extension(path)) {
    case 'lua':
      return <Code2 className="blue" />
    case 'png':
      return <Image className="green" />
    case 'wav':
      return <Music className="pink" />
    default:
      return <FileText />
  }
}
type TreeProps = {
  p: Project
  backToCourse?: () => void
  current?: Entry
  open: (f: Entry) => void
  create?: () => void
  upload?: () => void
  catalog?: ReactNode
  studio?: ReactNode
  visible: boolean
  dismiss: () => void
}
export function Tree({
  p,
  backToCourse,
  current,
  open,
  create,
  upload,
  dismiss,
  catalog,
  studio,
  visible: shown,
}: TreeProps) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [assets, setAssets] = useState(false)
  const visible = p.files.filter(
    (f) => f.owner !== 'source' && (!assets || ['png', 'ttf', 'wav'].includes(extension(f.path))),
  )
  const folders = Array.from(
    new Set(visible.filter((f) => f.path.includes('/')).map((f) => f.path.split('/')[0])),
  ).sort()
  function entry(f: Entry) {
    return (
      <button
        className={'file ' + (current?.id === f.id ? 'selected' : '')}
        key={f.id}
        title={f.path}
        onClick={() => open(f)}
      >
        <Icon path={f.path} />
        <span>{f.path}</span>
      </button>
    )
  }
  return (
    <aside className="tree" hidden={!shown}>
      {backToCourse && (
        <button className="backToCourse" onClick={backToCourse}>
          <ArrowLeft aria-hidden="true" />
          수업으로 돌아가기
        </button>
      )}
      <div className="bar">
        <button className={!assets ? 'selected' : ''} onClick={() => setAssets(false)}>
          파일
        </button>
        <button className={assets ? 'selected' : ''} onClick={() => setAssets(true)}>
          에셋
        </button>
        {create && (
          <button className="push" title="Lua 만들기" aria-label="Lua 만들기" onClick={create}>
            <FilePlus2 />
          </button>
        )}
        {upload && (
          <button title="파일 추가" aria-label="파일 추가" onClick={upload}>
            <Upload />
          </button>
        )}
        <button aria-label="탐색기 닫기" title="탐색기 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
      {catalog}
      {assets && studio}
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="파일 검색"
          placeholder="파일 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="listing">
        {query || assets ? (
          visible.filter((f) => f.path.toLowerCase().includes(query.toLowerCase())).map(entry)
        ) : (
          <>
            {visible.filter((f) => !f.path.includes('/')).map(entry)}
            {folders.map((dir) => (
              <div key={dir}>
                <button
                  className="folder"
                  aria-expanded={expanded.has(dir)}
                  onClick={() => {
                    const next = new Set(expanded)
                    if (next.has(dir)) next.delete(dir)
                    else next.add(dir)
                    setExpanded(next)
                  }}
                >
                  <ChevronRight />
                  <Folder />
                  {dir}
                </button>
                {expanded.has(dir) && visible.filter((f) => f.path.startsWith(dir + '/')).map(entry)}
              </div>
            ))}
          </>
        )}
      </div>
      <div className="foot">{visible.length}개 파일</div>
    </aside>
  )
}
export function EditorPanel({ f, editors }: { f: Entry; editors: Editors }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => editors.attach(f, ref.current!), [f.id, editors])
  return <div className="code" ref={ref} />
}
export function Asset({ f, insert, actions }: { f: Entry; insert?: () => void; actions?: ReactNode }) {
  const [url, setUrl] = useState('')
  const [info, setInfo] = useState('')
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const link = URL.createObjectURL(new Blob([f.data]))
    setUrl(link)
    return () => URL.revokeObjectURL(link)
  }, [f.data])
  const type = extension(f.path)
  return (
    <div className="asset">
      {type === 'png' && url && (
        <img
          className="checker"
          alt={f.path}
          src={url}
          onLoad={(e) => {
            const img = e.currentTarget
            const canvas = document.createElement('canvas')
            canvas.width = img.naturalWidth
            canvas.height = img.naturalHeight
            const ctx = canvas.getContext('2d')!
            ctx.drawImage(img, 0, 0)
            const alpha = ctx
              .getImageData(0, 0, canvas.width, canvas.height)
              .data.some((n, i) => i % 4 === 3 && n < 255)
            setInfo(canvas.width + ' × ' + canvas.height + ' · 투명도 ' + (alpha ? '있음' : '없음'))
          }}
        />
      )}
      {type === 'wav' && url && (
        <>
          <audio ref={audio} controls src={url} />
          <button
            onClick={() => {
              audio.current!.pause()
              audio.current!.currentTime = 0
            }}
          >
            미리 듣기 정지
          </button>
        </>
      )}
      {['txt', 'json'].includes(type) && <pre>{decode(f.data)}</pre>}
      <h3>{f.path}</h3>
      <p>
        {info} {f.data.byteLength.toLocaleString()} B
      </p>
      {actions}
      {insert && ['png', 'wav', 'ttf'].includes(type) && f.owner !== 'source' && (
        <button className="primary" onClick={insert}>
          <Code2 />
          Lua로 사용
        </button>
      )}
    </div>
  )
}
const apiOptions = Object.keys(api)
  .sort()
  .map((k) => <option key={k}>{k}</option>)
export function Help({
  visible,
  dismiss,
  selected,
  refs,
  open,
  example,
}: {
  visible: boolean
  dismiss: () => void
  selected?: string
  refs: Reference[]
  open: (path: string) => void
  example?: Project
}) {
  const [key, setKey] = useState('love.update')
  useEffect(() => {
    if (selected) setKey(selected)
  }, [selected])
  const entry = api[key]
  const resource = example?.files.find((f) => f.path === entry.asset)
  return (
    <section className="help" hidden={!visible}>
      <div className="bar">
        <BookOpen />
        API 도움말
        <select aria-label="API 도움말" className="push" value={key} onChange={(e) => setKey(e.target.value)}>
          {apiOptions}
        </select>
        <button aria-label="도움말 닫기" title="도움말 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
      <div className="helpBody">
        <code>
          {key}
          {!entry.module && '(' + entry.args + ')'}
        </code>
        <p>
          {entry.text} {!entry.module && <span className="muted">반환값 · {entry.result}</span>}
        </p>
        {entry.example && <pre>{entry.example}</pre>}
        {entry.signatures && entry.signatures.length > 1 && (
          <details>
            <summary>다른 호출 형태</summary>
            {entry.signatures.map((signature) => (
              <p key={signature}>
                <code>
                  {key}
                  {signature}
                </code>
              </p>
            ))}
          </details>
        )}
        {entry.module && (
          <div className="links">
            {Object.keys(api)
              .filter((name) => name.startsWith(key + '.'))
              .map((name) => (
                <button key={name} onClick={() => setKey(name)}>
                  {name.slice(key.length + 1)}
                </button>
              ))}
          </div>
        )}
        <div className="links">
          <a
            href={entry.url ?? 'https://love2d.org/wiki/' + (key === 'love.conf' ? 'Config_Files' : key)}
            target="_blank"
            rel="noreferrer"
          >
            공식 문서 <ExternalLink />
          </a>
          {resource && <button onClick={() => open(resource.path)}>예제 파일 · {resource.path}</button>}
          {!example && entry.asset && (
            <a
              download
              href={
                entry.asset === 'assets/ko.ttf'
                  ? './templates/story/assets/ko.ttf'
                  : './templates/walk/' + entry.asset
              }
            >
              예제 파일 · {entry.asset}
            </a>
          )}
          {!example && entry.asset?.endsWith('.ttf') && (
            <a download href="./templates/story/licenses/NotoSansKR.txt">
              Noto Sans KR 라이선스
            </a>
          )}
        </div>
        {!!refs.length && (
          <div className="links">
            참조{' '}
            {refs.map((r) => (
              <button key={r.from} onClick={() => open(r.target!)}>
                {r.target}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
