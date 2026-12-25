import './asset-nav.css'
import { Feature } from '../feature.tsx'
import { Modal } from '../modal.tsx'
import {
  Studio,
  NewArt,
  EffectStudio,
  NewEffect,
  KitStudio,
  AssetLibrary,
  AssetLinks,
  NewKit,
  AtlasExport,
} from './editors.ts'
import { title as tabTitle, effectTitle } from './asset-titles.ts'
import type { Piece } from './side-tools.ts'
import type { KitCreation, KitHistory } from './kit-studio.tsx'
import { kitFor, kitNames, putKit, readKit, type KitKind } from '../project/kit.ts'
import { assetLinks } from '../project/asset-links.ts'
import { proposeKitUsage } from '../recipes/kit-usage.ts'
import { lazy, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  Download,
  FolderTree,
  ListTree,
  Play,
  Square,
  Undo2,
  Redo2,
  X,
  Ellipsis,
  Check,
  Code2,
  Gamepad2,
  BookOpen,
} from 'lucide-react'
import { startCompletion } from '@codemirror/autocomplete'
import { undo, redo } from '@codemirror/commands'
import {
  change,
  recoverPackageFile,
  decode,
  encode,
  extension,
  validateFile,
  checkUserPath,
  luaFiles,
  target,
  type Project,
  type Entry,
  type Bytes,
} from '../project/model.ts'
import { Outline } from './outline.tsx'
import { containingItem } from '../analysis/outline.ts'
import { callbacks, propose, references, type Callback } from '../analysis/lua.ts'
import { game } from '../build/game.ts'
import { markImport } from '../project/release.ts'
import { clearGameSaves, read, restartStep } from '../storage/database.ts'
import { Session } from '../storage/session.ts'
import { Editors, type Position } from '../editor/code.ts'
import { courseProject } from '../course/start.ts'
import { practiceEntry } from '../course/asset-hints.ts'
import { courseStatus, currentStep, type CourseId } from '../course/progress.ts'
import { MaximizeButton, useLayout, ViewMenu, WorkspaceGrid } from './layout.tsx'
import { Console, Game, Compare, usePreview, type Location } from './runtime.tsx'
import { Asset, EditorPanel, Help, Tree, Icon, useAnalysis } from './panels.tsx'
import type { Example } from './m2.tsx'
import { anim8, prepareRecipe, readStatic, type Recipe, type Variant } from '../recipes/catalog.ts'
import { readEdits } from '../recipes/merge.ts'
import type { Tools, Creation } from './studio.tsx'
import { artEntry, groupFor, putArt, scenePath } from '../project/art.ts'
import { effectGroupFor, isEffectAsset, putEffect, readEffect } from '../project/effects.ts'
import { retryGroup, supportsGeneration } from '../project/generation.ts'
import { proposeEffectUsage } from '../recipes/effect-usage.ts'
import type { EffectCreation, EffectHistory } from './effect-studio.tsx'

const ReleasePanel = lazy(() => import('./release-panel.tsx'))
const ExampleBar = lazy(() => import('./m2.tsx').then((m) => ({ default: m.ExampleBar })))
const Packages = lazy(() => import('./m2.tsx').then((m) => ({ default: m.Packages })))
const RecipeList = lazy(() => import('./m2.tsx').then((m) => ({ default: m.RecipeList })))
const UseRecipe = lazy(() => import('./m2.tsx').then((m) => ({ default: m.UseRecipe })))
const RegisterProject = lazy(() =>
  import('../course/register-project.tsx').then((m) => ({ default: m.RegisterProject })),
)
const MissionCourse = lazy(() =>
  import('../course/mission-course.tsx').then((m) => ({ default: m.MissionCourse })),
)
const FoundationCourse = lazy(() => import('../course/course.tsx').then((m) => ({ default: m.Course })))
const AssetCourse = lazy(() => import('../course/asset-course.tsx').then((m) => ({ default: m.AssetCourse })))
const GenreCourse = lazy(() => import('../course/genre-course.tsx').then((m) => ({ default: m.GenreCourse })))
type FileAction = {
  kind: 'new' | 'rename' | 'delete' | 'upload' | 'replace'
  file?: Entry
  data?: Bytes
  path: string
}
type DialogState =
  | 'library'
  | 'atlas'
  | { kind: 'links'; initial?: string }
  | KitCreation
  | 'export'
  | 'release'
  | 'recipes'
  | 'packages'
  | 'recipeExport'
  | 'recipeRun'
  | 'recipeUse'
  | { kind: 'recipeDiscard'; action: () => void }
  | { kind: 'recipeRetry'; recipe: Recipe; variant: Variant }
  | 'discard'
  | 'clearSaves'
  | 'restartStep'
  | 'register'
  | 'renameProject'
  | 'menu'
  | 'latest'
  | FileAction
  | Creation
  | EffectCreation
  | { kind: 'compare'; loc: Location }
  | { kind: 'insert'; id: string; asset?: Entry; callback: Callback }
type Format = 'backup.zip' | 'zip' | 'love'
const formatDate = (n: number) => new Date(n).toLocaleString('ko-KR', { hour12: false })
export function Workspace({
  session: s,
  switchTo,
}: {
  session: Session
  switchTo: (session?: Session) => void
}) {
  const p = s.project
  const [mapTarget, showMapTarget] = useState<{ entryId: string; piece: Piece }>()
  const [kitCache] = useState(() => new Map<string, KitHistory>())
  const [toolCache] = useState(() => new Map<string, Tools>())
  const [effectCache] = useState(() => new Map<string, EffectHistory>())
  const gesture = useRef<(() => void) | undefined>(undefined)
  const previewStop = useRef<(() => void) | undefined>(undefined)
  const [editors] = useState(() => new Editors(s))
  const main = p.files.find((f) => f.path === 'main.lua')
  const initial =
    practiceEntry(p) ||
    ((p.genreCourse || p.masterCourse) && p.files.find((f) => f.path === 'rules.lua')) ||
    (p.advancedCourse?.id === 'post' && p.files.find((f) => f.path === 'letter.lua')) ||
    main ||
    p.files.find((f) => f.owner !== 'source')
  const [tabs, setTabs] = useState<string[]>(initial ? [initial.id] : [])
  const [active, setActive] = useState<string | undefined>(initial?.id)
  const current = p.files.find((f) => f.id === active)
  const [example, setExample] = useState<Example>()
  const [exampleVisible, setExampleVisible] = useState(false)
  const [, refreshExample] = useReducer((n) => n + 1, 0)
  const exampleRef = useRef<Example | undefined>(undefined)
  const preparing = useRef<AbortController | undefined>(undefined)
  const exportRequest = useRef<AbortController | undefined>(undefined)
  const [loading, setLoading] = useState<string>()
  const [gameExport, setGameExport] = useState<{ format: 'zip' | 'love'; revision: number; error?: string }>()
  const visibleExample = exampleVisible ? example : undefined
  const document = visibleExample?.project ?? p
  const activeEditors = visibleExample?.editors ?? editors
  const editing = visibleExample ? document.files.find((f) => f.id === visibleExample.active) : current
  const activeKit = !visibleExample && editing && kitFor(p, editing.path)
  const isLua = editing && extension(editing.path) === 'lua'
  const [helpVisit, refreshHelp] = useReducer((n) => n + 1, 0)
  const [pos, setPos] = useState<Position>({ line: 1, column: 1 })
  const status = courseStatus(p)
  const hasCourse = !!status
  const Course = p.basicsCourse !== undefined || p.labCourse !== undefined ? FoundationCourse : MissionCourse
  const assetCourse = p.assetCourse !== undefined || !!p.assetLab
  const genreCourse = !!(p.genreCourse || p.masterCourse)
  const nameLabel = hasCourse ? '실습 이름' : '프로젝트 이름'
  const homeLabel = hasCourse ? '게임 제작 과정' : '프로젝트 목록'
  // The first performance sample would move the target during a learner's first click.
  const preview = usePreview(p.projectId, !hasCourse)
  const ctrl = preview.controller
  const learning = hasCourse && !status.done
  const [guide, setGuide] = useState(learning)
  const layout = useLayout(
    p.projectId,
    ctrl.metricsStatus === 'reported',
    learning,
    hasCourse && p.starCourse === undefined,
  )
  const { drawer, panel, setPanel, toggle, visible } = layout
  const [focus, setFocus] = useState(false)
  const [modal, setModal] = useState<DialogState>()
  const { maximized, setMaximized } = layout
  useEffect(() => {
    if (!maximized || modal) return
    function restoreArea(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.isComposing || e.repeat || e.defaultPrevented || gesture.current) return
      if (
        e.target instanceof Element &&
        e.target.closest('dialog, [popover], .sideTest, input, select, textarea')
      )
        return
      if (window.document.querySelector('dialog[open], :popover-open')) return
      setMaximized(undefined)
    }
    window.addEventListener('keydown', restoreArea)
    return () => window.removeEventListener('keydown', restoreArea)
  }, [maximized, modal, setMaximized])
  const [error, setError] = useState('')
  const [note, setNote] = useState(s.startedUnsaved)
  const [path, setPath] = useState('')
  const [busy, setBusy] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  const replacing = useRef<Entry | undefined>(undefined)
  const selection = useRef<number | undefined>(undefined)
  const { refs, analysis, pending: analyzing } = useAnalysis(document, isLua ? editing.id : undefined)
  const outlineOpen = !!isLua && layout.outline && visible.tree
  const scope =
    analysis?.outline && !analyzing ? containingItem(analysis.outline, pos.line, pos.column, true) : undefined
  useEffect(() => {
    if (!isLua && layout.outline) layout.showOutline(false)
  }, [isLua, layout.outline])
  function closeOutline() {
    if (maximized === 'tree') {
      setMaximized(undefined)
      return
    }
    layout.showOutline(false)
    if (isLua && editing) activeEditors.get(editing).focus()
  }
  function toggleOutline() {
    if (!isLua || activeEditors.composing) return
    if (outlineOpen) closeOutline()
    else layout.showOutline(true)
  }
  activeEditors.onOutline = toggleOutline
  const errors = preview.logs[0]?.rows.filter((row) => row.kind === 'error').length ?? 0
  const blocked = p.assets.filter(
    (asset) => asset.status === 'failed' || (asset.status === 'pending' && !supportsGeneration(asset)),
  )
  const missingPackages = p.packages.flatMap((pkg) =>
    Object.keys(pkg.files)
      .filter((path) => !p.files.some((f) => f.path === path))
      .map((path) => ({ pkg, path })),
  )
  const [mount, setMount] = useState(0)
  const [visit, setVisit] = useState(0)
  function show(value?: DialogState) {
    preparing.current?.abort()
    preparing.current = undefined
    setLoading(undefined)
    setError('')
    setModal(value)
    if (typeof value === 'object' && 'path' in value) setPath(value.path)
    if (value === 'renameProject') setPath(p.name)
  }
  function showTree(next: boolean) {
    if (outlineOpen) layout.showOutline(false, true)
    else if (guide === next || !visible.tree) toggle('tree')
    setGuide(next)
  }
  function openScene() {
    const old = s.project.files.find((f) => f.path === scenePath)
    if (old) return open(old)
    const next = putArt(s.project, { kind: 'scene', items: [] })
    s.update(next)
    open(next.files.find((f) => f.path === scenePath)!)
  }
  function open(f: Entry, line?: number, keepGuide = false) {
    const group = effectGroupFor(s.project, f.path) ?? groupFor(s.project, f.path)
    if (group) f = artEntry(s.project, group)
    if (f.id !== active || visibleExample) previewStop.current?.()
    if (f.id !== active) gesture.current?.()
    setTabs((old) => (old.includes(f.id) ? old : [...old, f.id]))
    setActive(f.id)
    setExampleVisible(false)
    selection.current = line
    setVisit((n) => n + 1)
    setPanel('code', keepGuide)
    show()
  }
  function close(id: string) {
    const rest = tabs.filter((t) => t !== id)
    setTabs(rest)
    if (active === id) {
      previewStop.current?.()
      gesture.current?.()
      setActive(rest.at(-1))
    }
  }
  function openPath(path: string) {
    const group = effectGroupFor(s.project, path)
    const f = group ? artEntry(s.project, group) : s.project.files.find((f) => f.path === path)
    if (f) open(f)
  }
  function openExampleFile(f: Entry, line?: number) {
    if (!example) return
    example.active = f.id
    setExampleVisible(true)
    selection.current = line
    setVisit((n) => n + 1)
    setPanel('code')
    show()
  }
  function openDocumentPath(path: string) {
    if (!visibleExample) return openPath(path)
    const f = visibleExample.project.files.find((f) => f.path === path)
    if (f) openExampleFile(f)
  }
  activeEditors.onPath = openDocumentPath
  activeEditors.onPosition = setPos
  activeEditors.onHelp = (key) => {
    setPos((previous) => ({ ...previous, api: key ?? '' }))
    refreshHelp()
    setPanel('help')
  }
  useLayoutEffect(() => {
    window.document.querySelector('.tabs .active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [visit, editing?.id, layout.preset, panel, maximized])
  useLayoutEffect(() => {
    if (editing && isLua && panel === 'code') activeEditors.jump(editing, selection.current)
    selection.current = undefined
  }, [visit, editing?.id, activeEditors, panel, mount])
  useEffect(
    () => () => {
      editors.destroy()
      exampleRef.current?.editors.destroy()
      preparing.current?.abort()
      exportRequest.current?.abort()
    },
    [editors],
  )
  function edit() {
    preview.screen?.blur()
    if (editing?.owner === 'source')
      requestAnimationFrame(() => window.document.querySelector<HTMLElement>('.studio')?.focus())
    setPanel('code')
    setVisit((n) => n + 1)
  }
  function runNow() {
    if (manipulating() || activeEditors.composing) return
    previewStop.current?.()
    show()
    setPanel('game')
    preview.request(visibleExample?.project ?? s.project)
  }
  function manipulating() {
    if (!gesture.current) return false
    setPanel('code')
    setError('현재 조작을 마치거나 Esc로 취소한 뒤 다시 시도하세요.')
    return true
  }
  function run() {
    if (busy || manipulating()) return
    if (activeEditors.composing) return
    if (ctrl.current && ctrl.current.projectId !== document.projectId) show('recipeRun')
    else runNow()
  }
  function jump(loc: Location) {
    const a = p.files.find((f) => f.id === loc.file.id)
    const b = example?.project.files.find((f) => f.id === loc.file.id)
    const f = a ?? b
    if (f && f.path === loc.file.path && decode(f.data) === decode(loc.file.data)) {
      if (a) {
        const kit = kitFor(p, a.path)
        if (kit) open(artEntry(p, kit))
        else open(a, loc.line)
      } else openExampleFile(f, loc.line)
    } else show({ kind: 'compare', loc })
  }
  function stopExample() {
    const id = exampleRef.current?.project.projectId
    if (id && (ctrl.current?.projectId === id || ctrl.pending?.projectId === id)) ctrl.stop()
  }
  function revealExample() {
    previewStop.current?.()
    gesture.current?.()
    show()
    setExampleVisible(true)
    setPanel('code')
    setVisit((n) => n + 1)
  }
  function unloadExample() {
    stopExample()
    exampleRef.current?.editors.destroy()
    exampleRef.current = undefined
    setExample(undefined)
    setExampleVisible(false)
    setPanel('code')
    setVisit((n) => n + 1)
    show()
  }
  function replaceExample(action: () => void) {
    if (example?.editors.composing) return
    if (example?.edited) show({ kind: 'recipeDiscard', action })
    else action()
  }
  async function loadExample(recipe: Recipe, variant: Variant, retry = false) {
    show(retry ? { kind: 'recipeRetry', recipe, variant } : 'recipes')
    const request = new AbortController()
    preparing.current = request
    setLoading(recipe.id)
    try {
      const [{ Example }, fresh] = await Promise.all([
        import('./m2.tsx'),
        prepareRecipe(recipe, variant, request.signal),
      ])
      if (preparing.current !== request) return
      stopExample()
      exampleRef.current?.editors.destroy()
      const next = new Example(recipe, variant, fresh, refreshExample)
      exampleRef.current = next
      setExample(next)
      revealExample()
    } catch (err) {
      if (preparing.current === request) setError(String(err))
    } finally {
      if (preparing.current === request) {
        preparing.current = undefined
        setLoading(undefined)
      }
    }
  }
  function resetExample() {
    if (example) replaceExample(() => void loadExample(example.recipe, example.variant, true))
  }
  function changeVariant(variant: Variant) {
    if (example && example.variant !== variant)
      replaceExample(() => void loadExample(example.recipe, variant, true))
  }
  function useExample() {
    if (example?.editors.composing) return
    stopExample()
    setExampleVisible(false)
    setPanel('code')
    show('recipeUse')
  }
  function goToValue() {
    if (!example) return
    const f = example.project.files.find((f) => f.path === 'main.lua')!
    try {
      const source = example.body()
      const item = readEdits(source, example.recipe.edits)[0]
      openExampleFile(f, source.slice(0, item.from).split('\n').length)
    } catch {
      openExampleFile(f)
      setError('수정할 값을 찾으려면 main.lua 구문과 심벌을 확인하세요.')
    }
  }
  function chooseFile(target?: Entry) {
    replacing.current = target
    upload.current!.click()
  }
  async function loadFile(input: HTMLInputElement) {
    const file = input.files?.[0],
      target = replacing.current
    input.value = ''
    if (!file) return
    try {
      const data = new Uint8Array(await file.arrayBuffer())
      await validateFile(target?.path ?? file.name, data)
      show({
        kind: target ? 'replace' : 'upload',
        file: target,
        path: target?.path ?? (file.name.endsWith('.lua') ? '' : 'assets/') + file.name,
        data,
      })
    } catch (e) {
      setError(String(e))
    }
  }
  async function mutate(op: FileAction, replace?: Entry) {
    const f = op.file ?? replace
    const snapshot = s.project
    try {
      const next = op.kind === 'delete' ? undefined : { path, data: op.data ?? f?.data ?? encode('') }
      if (next) {
        checkUserPath(path)
        if (op.kind === 'new' && extension(path) !== 'lua')
          throw Error('새 코드 파일은 .lua로 끝나야 합니다.')
        if (op.data) await validateFile(path, op.data)
      }
      if (s.project !== snapshot || (f && !snapshot.files.includes(f)))
        throw Error('파일이 변경되었습니다. 다시 선택하세요.')
      const changed =
        op.kind === 'upload' && op.data && missingPackages.some((item) => item.path === path)
          ? await recoverPackageFile(snapshot, path, op.data)
          : change(snapshot, f?.id ?? null, next)
      if (s.project !== snapshot) throw Error('프로젝트가 변경되었습니다. 다시 확인하세요.')
      if (f && (op.data || !next)) {
        editors.drop(f.id)
        setMount((n) => n + 1)
      }
      s.update(op.data ? markImport(changed, path) : changed)
      if (next) open(changed.files.find((item) => item.path === path)!)
      else {
        close(f!.id)
        show()
      }
    } catch (e) {
      setError(String(e))
    }
  }
  const [exported, setExported] = useState<Project>()
  async function download(format: Format, snapshot = s.project, dismiss = true) {
    if (manipulating() || activeEditors.composing) return
    const request = format === 'backup.zip' ? undefined : new AbortController()
    const progress = format === 'backup.zip' ? undefined : { format, revision: snapshot.revision }
    if (request && progress) {
      exportRequest.current?.abort()
      exportRequest.current = request
      setGameExport(progress)
      if (dismiss || modal === 'recipeExport') show()
    }
    try {
      const { backup, zip } = await import('../archive/backup.ts')
      if (request?.signal.aborted) return
      const data =
        format === 'backup.zip' ? await backup(snapshot) : zip(await game(snapshot, request?.signal))
      if (request?.signal.aborted) return
      const link = window.document.createElement('a')
      link.href = URL.createObjectURL(new Blob([data], { type: 'application/zip' }))
      link.download = snapshot.name.replace(/[\\/:*?"<>|]/g, '_') + '.' + format
      link.click()
      if (format === 'love' && snapshot.advancedCourse?.id === 'release') setExported(snapshot)
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      if (dismiss && !request) show()
      if (request && exportRequest.current === request) setGameExport(undefined)
    } catch (e) {
      if (!request) setError(String(e))
      else if (exportRequest.current === request && !request.signal.aborted)
        setGameExport({ ...progress!, error: String(e) })
    } finally {
      if (request && exportRequest.current === request) exportRequest.current = undefined
    }
  }
  function cancelExport() {
    exportRequest.current?.abort()
    exportRequest.current = undefined
    setGameExport(undefined)
  }
  async function startCourse(id: CourseId, reuse = false, complete = false) {
    if (busy || activeEditors.composing || manipulating()) return
    setBusy(true)
    try {
      const original = s.project
      const previous = id === 'survival' || (id === 'release' && reuse) ? original : undefined
      const fresh = await courseProject(id, previous, complete)
      if (original !== s.project) throw Error('작업이 변경됐어요. 다시 시작하세요.')
      await ctrl.stopAndWait()
      if ((await s.flush()) && !s.dirty) switchTo(new Session(fresh))
      else setError('현재 실습을 저장한 뒤 다시 시작하세요.')
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  function register() {
    if (busy || activeEditors.composing || manipulating()) return
    replaceExample(() => show('register'))
  }
  async function saveResult() {
    previewStop.current?.()
    await ctrl.stopAndWait()
    if (!(await s.flush()) || s.dirty || !s.head) throw s.error ?? Error('완성작을 먼저 저장하세요.')
    return s.head
  }
  function leave() {
    if (busy || activeEditors.composing) return
    previewStop.current?.()
    gesture.current?.()
    replaceExample(() => {
      if (exampleRef.current) unloadExample()
      void leaveProject()
    })
  }
  async function leaveProject() {
    setBusy(true)
    await ctrl.stopAndWait()
    const ok = await s.flush()
    setBusy(false)
    if (ok && !s.dirty) switchTo()
    else show('discard')
  }
  function askRestart() {
    if (busy || !learning || manipulating() || activeEditors.composing) return
    replaceExample(() => show('restartStep'))
  }
  async function confirmRestart() {
    if (busy || !learning) return
    setBusy(true)
    setError('')
    try {
      previewStop.current?.()
      await ctrl.stopAndWait()
      if (!(await s.flush()) || s.dirty || !s.head) throw s.error ?? Error('현재 편집본을 저장할 수 없어요.')
      if (currentStep(s.head) !== currentStep(p))
        throw Error('진도가 바뀌었어요. 현재 단계를 다시 확인하세요.')
      const { project, head } = await restartStep(s.head)
      // Remount editors and checks so undo, cached assets and pass results cannot leak across the reset.
      switchTo(new Session(project, head))
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }
  async function latest() {
    try {
      await ctrl.stopAndWait()
      const { project, head } = await read(p.projectId)
      switchTo(new Session(project, head))
    } catch (e) {
      setError(String(e) + ' · 백업 복원을 이용하세요.')
    }
  }
  function insert(asset?: Entry) {
    const f = asset ? (main ?? luaFiles(p).find((f) => f.owner === 'user')) : current
    if (!f || f.owner !== 'user') {
      setError('먼저 편집할 Lua 파일을 만드세요.')
      return
    }
    show({ kind: 'insert', id: f.id, asset, callback: 'load' })
  }
  function assetTitle(f: Entry) {
    const kit = kitFor(p, f.path)
    if (kit && f.owner === 'source')
      return (
        kitNames[kit.sourcePaths[0].split('/').at(-1)!.slice(0, -5) as KitKind] +
        ' · ' +
        kit.outputPaths[0].replace(/^assets\//, '')
      )
    const group = effectGroupFor(p, f.path)
    return group ? effectTitle(group) : tabTitle(p, f)
  }
  function dialog() {
    if (!modal) return null
    if (modal === 'library') return <AssetLibrary p={p} show={show} scene={openScene} />
    if (modal === 'atlas') return <AtlasExport p={p} />
    if (typeof modal === 'object' && modal.kind === 'links')
      return <AssetLinks p={p} open={open} initial={modal.initial} />
    if (typeof modal === 'object' && modal.kind === 'kit')
      return (
        <NewKit
          action={modal}
          project={p}
          back={() => show('library')}
          create={(doc) => {
            const next = putKit(s.project, doc)
            s.update(next)
            open(artEntry(next, kitFor(next, doc.path)!))
          }}
        />
      )
    if (modal === 'recipes')
      return (
        <RecipeList
          open={(r) => replaceExample(() => void loadExample(r, 'basic'))}
          loading={loading}
          error={error}
        />
      )
    if (modal === 'packages')
      return (
        <Packages
          project={p}
          latest={() => s.project}
          commit={(next) => s.update(next)}
          backup={() => void download('backup.zip', s.project, false)}
        />
      )
    if (modal === 'recipeUse' && example)
      return (
        <UseRecipe
          project={p}
          target={current}
          example={example}
          editors={editors}
          latest={() => s.project}
          apply={(entry) => open(s.project.files.find((f) => f.id === entry.id)!)}
          packages={() => show('packages')}
          returnToExample={revealExample}
          basic={() => changeVariant('basic')}
        />
      )
    if (modal === 'recipeExport' && example)
      return (
        <>
          <h2>예제 내보내기</h2>
          <p>
            {example.project.name} · v{example.project.revision} · LÖVE {target.loveVersion}
          </p>
          <p className="muted">
            예제의 게임 기록은 실행을 정지하면 사라지며 내보낸 파일에도 포함되지 않습니다.
          </p>
          {(['backup.zip', 'zip', 'love'] as const).map((format, i) => (
            <button
              key={format}
              className="choice"
              onClick={() => void download(format, example.project, false)}
            >
              {['편집용 백업 ZIP', '프로젝트 ZIP', '실행용 .love'][i]}
            </button>
          ))}
        </>
      )
    if (modal === 'recipeRun')
      return (
        <>
          <h2>{document.name} 실행</h2>
          <p>{ctrl.current?.snapshot.name}을 정지합니다. 진행 중인 게임 상태는 사라집니다.</p>
          <div className="actions">
            <button onClick={() => show()}>취소</button>
            <button className="primary" onClick={runNow}>
              정지 후 실행
            </button>
          </div>
        </>
      )
    if (typeof modal === 'object' && modal.kind === 'art')
      return (
        <NewArt
          action={modal}
          project={p}
          create={(d, convert) => {
            const updated = putArt(s.project, d, convert)
            s.update(updated)
            if (convert) setTabs((old) => old.filter((id) => id !== convert.id))
            open(artEntry(updated, groupFor(updated, d.path)!))
          }}
        />
      )
    if (typeof modal === 'object' && modal.kind === 'effect')
      return (
        <NewEffect
          action={modal}
          project={p}
          create={(doc) => {
            const updated = putEffect(s.project, doc)
            s.update(updated)
            open(artEntry(updated, effectGroupFor(updated, doc.path)!))
          }}
        />
      )
    if (modal === 'release') return <ReleasePanel session={s} preview={preview} />
    if (modal === 'export')
      return (
        <>
          <h2>내보내기</h2>
          <p>
            {p.name} · 현재 편집본 v{p.revision} · LÖVE {target.loveVersion}
          </p>
          <p className="muted">
            플레이 중 저장한 게임 기록은 이 브라우저에 남고 내보낸 파일에는 포함되지 않습니다.
          </p>
          <button className="choice" onClick={() => download('backup.zip')}>
            편집용 백업 ZIP<small>다른 브라우저에서 복원 · 원본, 패키지, 라이선스와 편집 정보</small>
          </button>
          <button className="choice" onClick={() => download('zip')}>
            프로젝트 ZIP<small>외부에서 편집 · Lua와 실행 리소스, 패키지, 라이선스</small>
          </button>
          <button className="choice" onClick={() => download('love')}>
            실행용 .love<small>LÖVE로 바로 실행 · 프로젝트 ZIP과 같은 게임 파일</small>
          </button>
          <button className="choice" onClick={() => show('release')}>
            출시 패키지<small>웹 게임과 .love · 상점 자료 · 이전 출시본 업데이트</small>
          </button>
        </>
      )
    if (modal === 'discard' || modal === 'latest')
      return (
        <>
          <h2>저장하지 못한 변경이 있습니다</h2>
          <p>현재 편집본을 백업하지 않고 이동하면 변경 사항을 잃습니다.</p>
          <div className="actions">
            <button onClick={() => show()}>계속 편집</button>
            <button onClick={() => download('backup.zip')}>현재 작업 백업</button>
            <button className="danger" onClick={() => (modal === 'latest' ? latest() : switchTo())}>
              {modal === 'latest' ? '변경 폐기 후 최신본 열기' : '변경 폐기 후 이동'}
            </button>
          </div>
        </>
      )
    if (modal === 'menu')
      return (
        <>
          <h2>{p.name}</h2>
          <button className="choice" onClick={leave}>
            <ArrowLeft />
            {homeLabel}
          </button>
          {status?.done && (
            <button className="choice" onClick={register}>
              프로젝트로 등록
            </button>
          )}
          <button className="choice" onClick={() => show('renameProject')}>
            {nameLabel} 변경
          </button>
          <button className="choice" disabled={!!ctrl.current || busy} onClick={() => show('clearSaves')}>
            게임 저장 데이터 초기화{ctrl.current ? ' · 정지 후 가능' : ''}
          </button>
          {current?.owner === 'user' && (
            <>
              <h3>{current.path}</h3>
              <button
                className="choice"
                onClick={() => show({ kind: 'rename', file: current, path: current.path })}
              >
                파일 이름 변경
              </button>
              <button className="choice" onClick={() => chooseFile(current)}>
                파일 교체
              </button>
              <button
                className="choice danger"
                onClick={() => show({ kind: 'delete', file: current, path: current.path })}
              >
                파일 삭제
              </button>
            </>
          )}
        </>
      )
    if (modal === 'restartStep' && status) {
      const resumed =
        s.head && currentStep(s.head) === currentStep(p) && (!s.head.stepStart || s.head.stepStart.resumed)
      return (
        <>
          <h2 id="restart-step-title">{status.completed + 1}단계를 처음부터 다시 할까요?</h2>
          <p>
            {resumed
              ? '이 실습은 단계 시작 기록이 없어 처음 다시 열거나 백업을 불러온 시점으로 돌아가요.'
              : '이번 단계에 들어왔을 때의 상태로 돌아가요.'}{' '}
            그 뒤에 수정한 코드와 에셋, 연습장 내용은 사라져요.
          </p>
          <p>이전 단계의 작업과 학습 진도, 게임 저장 기록은 그대로 남아요.</p>
          <div className="actions">
            <button autoFocus disabled={busy} onClick={() => show()}>
              취소
            </button>
            <button className="danger" disabled={busy} onClick={() => void confirmRestart()}>
              {busy ? '되돌리는 중…' : '처음부터 다시 하기'}
            </button>
          </div>
        </>
      )
    }
    if (modal === 'clearSaves')
      return (
        <>
          <h2>게임 저장 데이터 초기화</h2>
          <p>
            이 브라우저에서 현재 {hasCourse ? '실습' : '프로젝트'}의 모든 게임 기록과 설정을 삭제합니다.
            {hasCourse ? '코드와 에셋, 수업 진도는' : '코드와 에셋은'} 유지됩니다. 삭제한 기록은 복구할 수
            없습니다.
          </p>
          <div className="actions">
            <button autoFocus disabled={busy} onClick={() => show()}>
              취소
            </button>
            <button
              className="danger"
              disabled={busy || !!ctrl.current}
              onClick={async () => {
                setBusy(true)
                try {
                  await clearGameSaves(p.projectId)
                  ctrl.saveError = undefined
                  show()
                } catch (e) {
                  setError(String(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              게임 기록 삭제
            </button>
          </div>
        </>
      )
    if (modal === 'renameProject')
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (path.trim()) {
              s.update({ ...p, name: path.trim(), revision: p.revision + 1 })
              show()
            }
          }}
        >
          <h2>{nameLabel} 변경</h2>
          <input autoFocus aria-label={nameLabel} value={path} onChange={(e) => setPath(e.target.value)} />
          <button className="primary">변경</button>
        </form>
      )
    if (typeof modal === 'string') return null
    if (modal.kind === 'recipeDiscard')
      return (
        <>
          <h2>예제 편집을 보존할까요?</h2>
          <p>계속하면 {example?.project.name}의 수정이 사라집니다.</p>
          <div className="actions">
            <button
              onClick={() =>
                example?.copy().then(
                  () => setError('예제 Lua를 복사했습니다.'),
                  (e) => setError(String(e)),
                )
              }
            >
              편집한 Lua 복사
            </button>
            <button onClick={revealExample}>계속 편집</button>
            <button className="danger" onClick={modal.action}>
              변경 버리기
            </button>
          </div>
        </>
      )
    if (modal.kind === 'recipeRetry')
      return (
        <>
          <h2>{modal.recipe.title} · 파일 준비</h2>
          <button disabled={!!loading} onClick={() => void loadExample(modal.recipe, modal.variant, true)}>
            {loading ? '파일 확인 중…' : '다시 시도'}
          </button>
        </>
      )
    if (modal.kind === 'compare') {
      const f = p.files.find((item) => item.id === modal.loc.file.id)
      const g = example?.project.files.find((item) => item.id === modal.loc.file.id)
      return <Compare loc={modal.loc} current={f ?? g} open={f ? open : openExampleFile} />
    }
    if (modal.kind === 'insert') {
      const f = p.files.find((f) => f.id === modal.id)
      const asset = p.files.find((f) => f.id === modal.asset?.id)
      if (!f || (modal.asset && !asset)) return '파일을 다시 선택하세요.'
      const effect = asset && effectGroupFor(p, asset.path)
      if (effect && effect.status !== 'ready') return '효과 또는 오디오 출력이 준비되면 다시 선택하세요.'
      const kit = asset && kitFor(p, asset.path)
      const assetProposal = kit
        ? proposeKitUsage(p, f, readKit(p, kit))
        : effect && proposeEffectUsage(p, f, readEffect(p, asset!).kind, effect.outputPaths)
      const proposal = assetProposal || propose(p, f, modal.callback, asset)
      const locations: Record<string, string> = {
        declaration: '파일 상단',
        load: 'love.load',
        update: 'love.update',
        draw: 'love.draw',
        keypressed: 'love.keypressed',
        selection: kit ? '사용 예' : '이벤트 위치',
      }
      return (
        <>
          <h2>{asset ? 'Lua로 사용' : '콜백 삽입'}</h2>
          <p>
            {f.path} · v{p.revision}{' '}
            {effect ? ' · ' + effect.outputPaths.join(', ') : asset && ' · ' + asset.path}
          </p>
          {asset && luaFiles(p).filter((file) => file.owner === 'user').length > 1 && (
            <label>
              대상 파일
              <select value={f.id} onChange={(e) => show({ ...modal, id: e.target.value })}>
                {luaFiles(p)
                  .filter((file) => file.owner === 'user')
                  .map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.path}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {!asset && (
            <select
              aria-label="콜백"
              value={modal.callback}
              onChange={(e) => show({ ...modal, callback: e.target.value as Callback })}
            >
              {Object.keys(callbacks).map((k) => (
                <option key={k} value={k}>
                  love.{k}
                </option>
              ))}
            </select>
          )}
          {proposal.reason ? (
            <>
              <p>{proposal.reason}</p>
              {!assetProposal && <pre>{proposal.copy}</pre>}
            </>
          ) : (
            <div className="comparison">
              <div>
                <h3>현재 코드</h3>
                <pre>{proposal.before}</pre>
              </div>
              <div>
                <h3>변경 미리보기</h3>
                <pre>
                  {proposal.after!.split('\n').map((line, i) => (
                    <span key={i} className="line" data-mark={!proposal.before.split('\n').includes(line)}>
                      {line}
                    </span>
                  ))}
                </pre>
              </div>
            </div>
          )}
          {assetProposal?.fragments
            .filter((part) => proposal.reason || part.target === 'selection')
            .map((part, i) => (
              <section key={i} className="effectFragment">
                <h3>{locations[part.target] ?? part.target}</h3>
                <pre>{part.text}</pre>
                <button
                  onClick={() =>
                    void navigator.clipboard.writeText(part.text).catch((e) => setError(String(e)))
                  }
                >
                  {locations[part.target] ?? part.target} 코드 복사
                </button>
              </section>
            ))}
          <div className="actions">
            <button
              onClick={() =>
                navigator.clipboard.writeText(proposal.copy).then(
                  () => show(),
                  (e) => setError(String(e)),
                )
              }
            >
              코드 복사
            </button>
            {proposal.after && (
              <button
                className="primary"
                onClick={() => {
                  if (editors.apply(proposal)) open(f)
                  else setError('코드가 바뀌었습니다. 변경 내용을 다시 확인하세요.')
                }}
              >
                적용
              </button>
            )}
          </div>
        </>
      )
    }
    const title = {
      new: 'Lua 만들기',
      rename: '파일 이름 변경',
      delete: '파일 삭제',
      replace: '파일 교체',
      upload: '파일 추가',
    }[modal.kind]
    const conflict = p.files.find((f) => f.path === path && f.id !== modal.file?.id)
    const replacement = modal.kind === 'upload' ? conflict : undefined
    const affected = modal.file ?? replacement
    const impact = affected
      ? [
          ...references(p).filter((r) => r.target === affected.path || r.state === 'unknown'),
          ...assetLinks(p)
            .links.filter((l) => !l.line && l.target === affected.path)
            .map((l) => ({ path: l.from, line: '에셋', state: 'found', value: l.target })),
        ]
      : []
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void mutate(modal, replacement)
        }}
      >
        <h2>{title}</h2>
        {modal.kind === 'delete' || modal.kind === 'replace' ? (
          <p>{path}</p>
        ) : (
          <label>
            프로젝트 상대 경로
            <input autoFocus value={path} onChange={(e) => setPath(e.target.value)} />
          </label>
        )}
        {conflict && <p className="warning">같은 경로가 있습니다 · {conflict.path}</p>}
        {affected && (
          <>
            <p>확인된 사용 위치 · Lua 문자열은 그대로 유지됩니다.</p>
            <div className="impact">
              {impact.length
                ? impact.map((r, i) => (
                    <div key={i}>
                      {r.state === 'unknown' ? '미확인 · ' : ''}
                      {r.path}:{r.line} · {r.value}
                    </div>
                  ))
                : '확인된 참조 없음'}
            </div>
          </>
        )}
        <div className="actions">
          <button type="button" onClick={() => show()}>
            취소
          </button>
          <button
            disabled={!path || (!!conflict && !replacement)}
            className={modal.kind === 'delete' ? 'danger' : 'primary'}
          >
            {replacement ? '기존 파일 교체' : title}
          </button>
        </div>
      </form>
    )
  }
  return (
    <main
      className={'workspace view-' + panel + (drawer ? ' drawer' : '')}
      data-maximized={maximized}
      data-project={p.projectId}
      data-revision={p.revision}
      data-state={ctrl.state}
    >
      <header>
        <button className="brand" aria-label={homeLabel} onClick={leave}>
          <img src="./heart.svg" alt="" />
          <span>Full in Love</span>
        </button>
        <button className="project" onClick={() => show('menu')}>
          {hasCourse && <BookOpen className="green" aria-label="학습" />}
          <span>{p.name}</span>
          <ChevronDown />
        </button>
        <div className="save" title={s.head ? formatDate(s.head.savedAt) : '저장된 버전 없음'}>
          {ctrl.saving ? '게임 기록 저장 중 · ' : ''}
          {s.status} · {s.head ? new Date(s.head.savedAt).toTimeString().slice(0, 8) : '저장된 버전 없음'}
        </div>
        <span className={'push input ' + (focus ? 'green' : '')}>
          {focus ? (ctrl.current?.snapshot.name ?? '게임') + ' 입력 중' : '편집 중'}
        </span>
        {hasCourse && !layout.narrow && !visible.tree && (
          <button className="pink" onClick={() => showTree(true)}>
            수업 열기
          </button>
        )}
        <ViewMenu layout={layout} errors={errors} />
        <button id="run" className="primary" onClick={run}>
          <Play fill="currentColor" />
          {visibleExample ? '예제 실행' : ctrl.last ? '다시 실행' : '실행'}
        </button>
        <button id="stop" disabled={!ctrl.current} onClick={() => ctrl.stop()}>
          <Square fill="currentColor" />
          정지
        </button>
        <button
          className="export"
          aria-label="내보내기"
          onClick={() => {
            if (!manipulating()) show('export')
          }}
        >
          <Download />
          <span>내보내기</span>
        </button>
      </header>
      {gameExport && (
        <div className={'notice' + (gameExport.error ? ' error' : '')} role="status">
          <span>
            v{gameExport.revision} · {gameExport.format === 'zip' ? '프로젝트 ZIP' : '.love'} ·{' '}
            {gameExport.error ?? '게임 파일 준비 중'}
          </span>
          <button className="push" onClick={cancelExport}>
            {gameExport.error ? '닫기' : '내보내기 취소'}
          </button>
        </div>
      )}
      {ctrl.saveError && (
        <div className="notice error" role="alert">
          {ctrl.saveError}
        </div>
      )}
      {s.error ? (
        <div className="notice error">
          {s.conflict
            ? s.error.message
            : '저장 실패 · ' +
              (s.error.name === 'QuotaExceededError' ? '저장 공간이 부족합니다.' : s.error.message)}
          <button onClick={() => download('backup.zip')}>
            {s.conflict ? '현재 작업 백업' : '최신 작업 백업'}
          </button>
          {!s.deleted &&
            (s.conflict ? (
              <button onClick={() => show('latest')}>최신 저장본 열기</button>
            ) : (
              <button onClick={() => s.flush()}>저장 재시도</button>
            ))}
        </div>
      ) : (
        note &&
        s.head && (
          <div className="notice saved">
            <Check />
            <span>
              이 브라우저에 저장됨 · 브라우저 데이터를 삭제하면 작업이 사라집니다. 내보내기에서 백업하세요.
            </span>
            <button className="push" aria-label="안내 닫기" onClick={() => setNote(false)}>
              <X />
            </button>
          </div>
        )
      )}
      {blocked.map((a) => (
        <div className="notice warning" key={a.outputPaths[0]}>
          생성 필요 · {a.outputPaths.join(', ')} · {a.error ?? a.generatorVersion}
          {supportsGeneration(a) && (
            <>
              <button onClick={() => open(artEntry(p, a))}>원본 열기</button>
              <button onClick={() => s.update(retryGroup(s.project, a))}>다시 생성</button>
            </>
          )}
        </div>
      ))}
      {missingPackages.map(({ pkg, path }) => (
        <div key={path} className="notice warning">
          {pkg.name} {pkg.version} · {path} 누락 · 파일 추가에서 같은 버전의 파일과 경로를 지정하세요.
          {pkg.name === anim8.name &&
            pkg.version === anim8.version &&
            pkg.url === anim8.url &&
            anim8.files[path]?.sha256 === pkg.files[path] && (
              <button
                onClick={async () => {
                  const snapshot = s.project
                  try {
                    const next = await recoverPackageFile(snapshot, path, await readStatic(anim8.files[path]))
                    if (s.project !== snapshot) throw Error('프로젝트가 바뀌었습니다. 다시 시도하세요.')
                    s.update(next)
                  } catch (e) {
                    setError(String(e))
                  }
                }}
              >
                고정 파일 복구
              </button>
            )}
        </div>
      ))}
      {error && !modal && (
        <div className="notice error">
          {error}
          <button onClick={() => setError('')}>닫기</button>
        </div>
      )}
      <nav className="smallOnly">
        {hasCourse && (
          <button className="pink" onClick={() => showTree(true)}>
            수업
          </button>
        )}
        <button onClick={() => showTree(false)}>
          <FolderTree />
          파일
        </button>
        <button onClick={edit}>
          <Code2 />
          코드
        </button>
        <button className="mobile" onClick={() => setPanel('game')}>
          <Gamepad2 />
          게임
        </button>
        <button onClick={() => toggle('help')}>
          <BookOpen />
          도움말
        </button>
      </nav>
      <WorkspaceGrid layout={layout}>
        <input
          hidden
          type="file"
          ref={upload}
          accept=".lua,.png,.wav,.ogg,.ttf,.txt"
          onChange={(e) => loadFile(e.target)}
        />
        {hasCourse && (
          <Feature>
            {!assetCourse && !genreCourse && (
              <Course
                createMaterial={(m) => {
                  if (manipulating()) return
                  const { path, name, ...action } = m
                  show({ ...action, practicePath: path })
                }}
                register={register}
                restart={askRestart}
                nextCourse={(id, reuse) => replaceExample(() => void startCourse(id, reuse))}
                exported={exported === p}
                session={s}
                main={main}
                editors={editors}
                visible={visible.tree && !outlineOpen && guide}
                narrow={layout.narrow}
                showFiles={() => setGuide(false)}
                dismiss={() => toggle('tree')}
                open={open}
                preview={preview}
                run={run}
                example={!!visibleExample}
                exportGame={() => show('export')}
              />
            )}
            {assetCourse && (
              <AssetCourse
                showMapTarget={showMapTarget}
                session={s}
                preview={preview}
                visible={visible.tree && !outlineOpen && guide}
                editable={!visibleExample}
                open={open}
                run={run}
                showFiles={() => setGuide(false)}
                close={() => toggle('tree')}
                register={register}
                restart={askRestart}
                nextCourse={(id) => replaceExample(() => void startCourse(id))}
              />
            )}
            {genreCourse && (
              <GenreCourse
                register={register}
                restart={askRestart}
                nextCourse={(id, reuse) => replaceExample(() => void startCourse(id, reuse))}
                copyMaster={(id) => replaceExample(() => void startCourse(id, false, true))}
                session={s}
                editors={editors}
                main={main}
                preview={preview}
                visible={visible.tree && !outlineOpen && guide}
                editable={!visibleExample}
                open={open}
                run={run}
                showFiles={() => setGuide(false)}
                close={() => toggle('tree')}
              />
            )}
          </Feature>
        )}
        <Tree
          key={visibleExample ? 'example' : 'project'}
          p={document}
          backToCourse={hasCourse ? () => setGuide(true) : undefined}
          current={editing}
          open={visibleExample ? openExampleFile : (f) => open(f)}
          visible={visible.tree && !outlineOpen && !guide}
          dismiss={() => toggle('tree')}
          create={
            visibleExample ? undefined : () => show({ kind: 'new', path: main ? 'game/new.lua' : 'main.lua' })
          }
          upload={visibleExample ? undefined : () => chooseFile()}
          studio={
            !visibleExample && (
              <div className="assetNav">
                <button className="assetStart" onClick={() => show('library')}>
                  새 에셋 만들기
                </button>
                <button onClick={() => show({ kind: 'links' })}>사용처 확인</button>
                <button onClick={() => show({ kind: 'art', type: 'pixel' })}>+ 픽셀</button>
                <button onClick={() => show({ kind: 'art', type: 'animation' })}>+ 애니메이션</button>
                <button onClick={openScene}>장면 배치</button>
                <button onClick={() => show({ kind: 'effect', type: 'spark' })}>+ 효과</button>
                <button onClick={() => show({ kind: 'effect', type: 'sfx' })}>+ 효과음</button>
                <button onClick={() => show({ kind: 'effect', type: 'music' })}>+ 음악</button>
                {p.assets
                  .filter(supportsGeneration)
                  .sort((a, b) => Number(isEffectAsset(a)) - Number(isEffectAsset(b)))
                  .map((a) => (
                    <button className="assetLink" key={a.sourcePaths[0]} onClick={() => open(artEntry(p, a))}>
                      {assetTitle(artEntry(p, a))}
                    </button>
                  ))}
              </div>
            )
          }
          catalog={
            <div className="bar catalogNav">
              <button onClick={() => show('recipes')}>레시피</button>
              <button onClick={() => show('packages')}>패키지</button>
              {!!example && !visibleExample && <button onClick={revealExample}>예제로 돌아가기</button>}
            </div>
          }
        />
        {outlineOpen && editing && (
          <Outline
            key={editing.id}
            path={editing.path}
            analysis={analysis}
            pending={analyzing}
            position={pos}
            close={closeOutline}
            go={(line, column) => {
              if (activeEditors.composing || analyzing) return
              if (maximized === 'tree') setMaximized(undefined)
              if (layout.narrow) layout.showOutline(false)
              activeEditors.navigate(editing, line, column)
            }}
          />
        )}
        {layout.left}
        <section className="editing" hidden={!layout.editing}>
          <div className="editorHeading">
            {visibleExample ? (
              <Feature>
                <ExampleBar
                  example={visibleExample}
                  change={changeVariant}
                  close={() => replaceExample(unloadExample)}
                  reset={resetExample}
                  use={useExample}
                  exportExample={() => show('recipeExport')}
                  jump={goToValue}
                  help={(key) => {
                    setPos({ ...pos, api: key })
                    setPanel('help')
                  }}
                />
              </Feature>
            ) : (
              <div className="tabs">
                {tabs
                  .map((id) => p.files.find((f) => f.id === id))
                  .map(
                    (f) =>
                      f && (
                        <div key={f.id} className={f.id === active ? 'active' : ''}>
                          <button onClick={() => open(f)}>
                            <Icon path={f.path} />
                            {assetTitle(f)}
                          </button>
                          <button aria-label={assetTitle(f) + ' 닫기'} onClick={() => close(f.id)}>
                            <X />
                          </button>
                        </div>
                      ),
                  )}
              </div>
            )}
            <MaximizeButton mode="asset" />
          </div>
          {editing?.owner !== 'source' && (
            <div className="bar tools">
              {activeKit && <button onClick={() => open(artEntry(p, activeKit))}>편집 원본 열기</button>}
              {editing && isLua && editing.owner === 'user' && (
                <>
                  <button aria-label="실행 취소" onClick={() => undo(activeEditors.get(editing))}>
                    <Undo2 />
                  </button>
                  <button aria-label="다시 적용" onClick={() => redo(activeEditors.get(editing))}>
                    <Redo2 />
                  </button>
                  {!visibleExample && (
                    <button onClick={() => insert()}>
                      <Code2 />
                      콜백 삽입
                    </button>
                  )}
                </>
              )}
              {isLua && (
                <button
                  className="outlineToggle"
                  aria-pressed={outlineOpen}
                  title="코드 구조 (Ctrl/⌘+Shift+O)"
                  onClick={toggleOutline}
                >
                  <ListTree />
                  코드 구조
                </button>
              )}
              {scope && (
                <span className="outlineScope" title={scope.label}>
                  {scope.label}
                </span>
              )}
              {!visibleExample && current && (
                <button className="push" aria-label="파일 관리" onClick={() => show('menu')}>
                  <Ellipsis />
                </button>
              )}
            </div>
          )}
          {editing ? (
            editing.owner === 'source' ? (
              <Feature key={editing.id}>
                {activeKit ? (
                  <KitStudio
                    mapTarget={mapTarget?.entryId === editing.id ? mapTarget.piece : undefined}
                    key={editing.id}
                    s={s}
                    f={editing}
                    open={open}
                    cache={kitCache}
                    insert={insert}
                    copy={show}
                    stopRef={previewStop}
                    links={() => show({ kind: 'links', initial: activeKit.outputPaths[0] })}
                  />
                ) : effectGroupFor(p, editing.path) ? (
                  <EffectStudio
                    key={editing.id}
                    s={s}
                    f={editing}
                    cache={effectCache}
                    gesture={gesture}
                    previewStop={previewStop}
                    insert={insert}
                    copy={show}
                    retry={(a) => s.update(retryGroup(s.project, a))}
                    manipulating={manipulating}
                  />
                ) : (
                  <Studio
                    key={editing.id}
                    s={s}
                    f={editing}
                    cache={toolCache}
                    gesture={gesture}
                    display={ctrl.display}
                    insert={insert}
                    copy={show}
                    open={open}
                  />
                )}
              </Feature>
            ) : isLua ? (
              <EditorPanel key={editing.id + '-' + mount} editors={activeEditors} f={editing} />
            ) : (
              <Asset
                key={editing.id}
                f={editing}
                actions={
                  !visibleExample &&
                  extension(editing.path) === 'png' && (
                    <>
                      <button onClick={() => show({ kind: 'art', type: 'pixel', from: editing })}>
                        픽셀 복사본 만들기
                      </button>
                      <button onClick={() => show({ kind: 'art', type: 'animation', from: editing })}>
                        애니메이션 만들기
                      </button>
                      {editing.owner === 'user' && (
                        <button
                          onClick={() => show({ kind: 'art', type: 'pixel', from: editing, convert: true })}
                        >
                          기존 파일을 픽셀 원본으로 전환
                        </button>
                      )}
                    </>
                  )
                }
                insert={visibleExample ? undefined : () => insert(editing)}
              />
            )
          ) : (
            <div className="asset">파일 목록에서 열 파일을 선택하세요.</div>
          )}
          <div className="foot">
            {isLua && (
              <span>
                Lua · {pos.line}행 {pos.column}열
              </span>
            )}
            {isLua && editing && (
              <>
                {editing.owner === 'user' && (
                  <button
                    title="자동완성 (Ctrl+Space)"
                    onClick={() => {
                      const view = activeEditors.get(editing)
                      view.focus()
                      startCompletion(view)
                    }}
                  >
                    자동완성
                  </button>
                )}
                <button
                  title="커서 위치의 구문과 함수 도움말 (F1)"
                  onClick={() => activeEditors.onHelp(pos.api)}
                >
                  코드 도움말 · F1
                </button>
              </>
            )}
            <span className="push">
              {visibleExample && editing?.path + ' · '}v{document.revision}
            </span>
          </div>
        </section>
        {layout.right}
        <div className="side" hidden={!visible.game && !visible.help} data-focus={layout.preset === 'game'}>
          <Game
            preview={preview}
            p={document}
            focus={setFocus}
            edit={maximized === 'game' ? () => setMaximized(undefined) : edit}
            run={run}
            visible={visible.game}
            height={layout.gameHeight}
            dismiss={() => toggle('game')}
          />
          {layout.top}
          <Help
            key={helpVisit}
            visible={visible.help}
            dismiss={() => toggle('help')}
            selected={pos.api}
            refs={refs.filter((r) => r.path === editing?.path && r.state === 'found')}
            open={openDocumentPath}
            example={visibleExample?.project}
          />
        </div>
        {layout.bottom}
        <Console
          preview={preview}
          p={document}
          refs={refs}
          jump={jump}
          visible={visible.console}
          dismiss={() => toggle('console')}
        />
      </WorkspaceGrid>
      {modal === 'register' ? (
        <Feature>
          <RegisterProject title={p.name} source={saveResult} enter={switchTo} close={() => show()} />
        </Feature>
      ) : (
        modal && (
          <Modal
            labelledBy={modal === 'restartStep' ? 'restart-step-title' : undefined}
            close={() => {
              if (modal !== 'restartStep' || !busy) show()
            }}
            wide={
              modal === 'library' ||
              modal === 'atlas' ||
              modal === 'release' ||
              modal === 'recipes' ||
              modal === 'recipeUse' ||
              (typeof modal === 'object' && ['compare', 'insert', 'links'].includes(modal.kind))
            }
          >
            <Feature>{dialog()}</Feature>
            {error && modal !== 'recipes' && <p className="error">{error}</p>}
          </Modal>
        )
      )}
    </main>
  )
}
