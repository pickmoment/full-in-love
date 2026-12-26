import { lazy, useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, FolderOpen, HardDrive, Sigma, ChartSpline, FlaskConical, Download } from 'lucide-react'
import type { Session } from './storage/session.ts'
import { Conflict, read, recent, removeProject, write, type Head } from './storage/database.ts'
import type { LearningTab } from './course/roadmap.tsx'
import { courseStatus, splitLibrary, type CourseId } from './course/records.ts'
import { target } from './runtime/integrity.ts'
import { Feature } from './feature.tsx'
import { Modal } from './modal.tsx'
import { GameWorkshop } from './learn/make-game.tsx'
import './style.css'
import { Start } from './home/start.tsx'
import './home/home.css'

const Workspace = lazy(() => import('./workspace/workspace.tsx').then((m) => ({ default: m.Workspace })))
const Roadmap = lazy(() => import('./course/roadmap.tsx').then((m) => ({ default: m.Roadmap })))
const MiddleMath = lazy(() => import('./math/middle/math-middle.tsx'))
const HighMath = lazy(() => import('./math/high/math-high.tsx'))
const Science = lazy(() => import('./science/science.tsx'))
const RegisterProject = lazy(() =>
  import('./course/register-project.tsx').then((m) => ({ default: m.RegisterProject })),
)

const subjects = { 중등수학: '#math', 고등수학: '#math-high', 고등과학: '#science' }
type HomeSection = '프로젝트' | keyof typeof subjects | LearningTab
type Choice = 'workshop' | 'walk' | 'blank' | CourseId
async function openProject(choice: Choice | Head | File) {
  if (typeof choice === 'string') return { project: await newProject(choice), head: undefined }
  if (!(choice instanceof File)) return read(choice.projectId)
  const { restore } = await import('./archive/backup.ts')
  const project = await restore(new Uint8Array(await choice.arrayBuffer()))
  return { project, head: await write(project, undefined, 'backup') }
}
async function newProject(choice: Choice) {
  const { template, loadTemplate } = await import('./project/model.ts')
  if (choice === 'workshop') return (await import('./project/workshop.ts')).workshop(loadTemplate)
  if (choice === 'walk' || choice === 'blank') return template(choice)
  return (await import('./course/start.ts')).courseProject(choice)
}

type InstallPrompt = Event & { prompt(): Promise<unknown> }

// Keep the one-use Chrome prompt available while the workspace replaces Home.
function useInstallPrompt() {
  const [pending, setPending] = useState<InstallPrompt>()
  useEffect(() => {
    if (matchMedia('(display-mode: standalone)').matches) return
    const clear = () => setPending(undefined)
    const ready = (event: Event) => {
      event.preventDefault()
      setPending(event as InstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', clear)
    return () => {
      window.removeEventListener('beforeinstallprompt', ready)
      window.removeEventListener('appinstalled', clear)
    }
  }, [])
  if (!pending) return
  return async () => {
    setPending(undefined)
    await pending.prompt()
  }
}

function Home({
  enter,
  initial,
  install,
}: {
  enter: (s: Session) => void
  initial: HomeSection
  install?: () => Promise<void>
}) {
  const [list, setList] = useState<Head[]>([])
  const [section, setSection] = useState<HomeSection>(initial)
  const subjectHash = section in subjects ? subjects[section as keyof typeof subjects] : ''
  useEffect(() => {
    window.scrollTo(0, 0)
    if (subjectHash || Object.values(subjects).includes(location.hash))
      history.replaceState(history.state, '', location.pathname + location.search + subjectHash)
  }, [section, subjectHash])
  const [registering, setRegistering] = useState<Head>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Head>()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    recent().then(setList, (e) => setError('최근 작업을 읽을 수 없습니다. ' + e))
  }, [])
  async function open(choice: Choice | Head | File) {
    if (busy) return
    setBusy(true)
    try {
      const [{ Session }, { project, head }] = await Promise.all([
        import('./storage/session.ts'),
        openProject(choice),
      ])
      enter(new Session(project, head))
    } catch (e) {
      setError(String(e) + ' · 백업 복원에서 편집용 백업을 열 수 있습니다.')
      if (typeof choice !== 'string' && !(choice instanceof File)) void recent().then(setList, () => {})
      setBusy(false)
    }
  }
  const { projects, records } = splitLibrary(list)
  const deletingCourse = deleting && courseStatus(deleting)
  const deleteLabel = deletingCourse ? (deletingCourse.done ? '완성작' : '학습 기록') : '프로젝트'
  async function confirmDelete() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      await removeProject(deleting)
      setList((previous) => previous.filter((head) => head.projectId !== deleting.projectId))
    } catch (e) {
      if (e instanceof Conflict) {
        setError(e.message)
        await recent().then(setList, () => {})
      } else {
        setError(deleteLabel + ' 삭제 실패 · ' + e)
      }
    } finally {
      setDeleting(undefined)
      setBusy(false)
    }
  }
  return (
    <main className="home">
      <header className="landingHeader">
        <div className="landingBar">
          <button className="brand" aria-label="Full in Love 홈" onClick={() => setSection('프로젝트')}>
            <img src="./heart.svg" alt="" />
            Full in Love
          </button>
          <nav aria-label="작업실 메뉴">
            <button aria-pressed={section === '프로젝트'} onClick={() => setSection('프로젝트')}>
              <FolderOpen /> 프로젝트
            </button>
            <button
              aria-pressed={section !== '프로젝트' && !subjectHash}
              onClick={() => setSection('전체 과정')}
            >
              <BookOpen /> 게임 제작 과정
            </button>
            <button aria-pressed={section === '중등수학'} onClick={() => setSection('중등수학')}>
              <Sigma /> 중등수학
            </button>
            <button aria-pressed={section === '고등수학'} onClick={() => setSection('고등수학')}>
              <ChartSpline /> 고등수학
            </button>
            <button aria-pressed={section === '고등과학'} onClick={() => setSection('고등과학')}>
              <FlaskConical /> 고등과학
            </button>
          </nav>
          <div className="landingTools">
            <span className="push">
              <HardDrive />이 브라우저에 저장
            </span>
            {install && (
              <button
                className="installApp"
                onClick={() =>
                  install().catch(() =>
                    setError('설치 창을 열지 못했습니다. 브라우저 메뉴에서 앱 설치를 선택하세요.'),
                  )
                }
              >
                <Download /> 앱 설치
              </button>
            )}
          </div>
        </div>
      </header>
      <div className={section === '프로젝트' ? 'welcome landing' : 'welcome'}>
        {section !== '프로젝트' && <h1>{subjectHash ? section : '게임 제작 과정'}</h1>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <GameWorkshop.Provider
          value={async (design) => {
            const [{ Session }, { gameProject }] = await Promise.all([
              import('./storage/session.ts'),
              import('./learn/game-project.ts'),
            ])
            const p = await gameProject(design)
            enter(new Session(p, await write(p)))
          }}
        >
          {section === '고등과학' ? (
            <Feature>
              <Science />
            </Feature>
          ) : section === '고등수학' ? (
            <Feature>
              <HighMath />
            </Feature>
          ) : section === '중등수학' ? (
            <Feature>
              <MiddleMath />
            </Feature>
          ) : section !== '프로젝트' ? (
            <Feature>
              <Roadmap
                records={records}
                open={open}
                busy={busy}
                tab={section}
                select={setSection}
                register={setRegistering}
                remove={setDeleting}
                restore={() => input.current!.click()}
              />
            </Feature>
          ) : (
            <Start
              projects={projects}
              ongoing={records.find((r) => !r.done)}
              busy={busy}
              open={open}
              select={setSection}
              remove={setDeleting}
              restore={() => input.current!.click()}
            />
          )}
        </GameWorkshop.Provider>
        <input
          ref={input}
          type="file"
          hidden
          accept=".zip,.love"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void open(file)
            e.target.value = ''
          }}
        />
        {registering && (
          <Feature>
            <RegisterProject
              title={registering.name}
              source={async () => registering}
              enter={enter}
              close={() => setRegistering(undefined)}
            />
          </Feature>
        )}
        <footer>
          Full in Love <span>·</span> LÖVE {target.loveVersion} <span>·</span> Lua
        </footer>
      </div>
      {deleting && (
        <Modal
          labelledBy="project-delete-title"
          close={() => {
            if (!busy) setDeleting(undefined)
          }}
        >
          <h2 id="project-delete-title">{deleteLabel} 삭제</h2>
          <p>
            <strong>{deleting.name}</strong>의 {deletingCourse && '학습 진도와 '}편집본, 저장 이력, 게임
            기록을 이 브라우저에서 삭제합니다.
            {deletingCourse?.done && ' 등록한 프로젝트는 그대로 남습니다.'}
          </p>
          <div className="actions">
            <button autoFocus disabled={busy} onClick={() => setDeleting(undefined)}>
              취소
            </button>
            <button className="danger" disabled={busy} onClick={() => void confirmDelete()}>
              {busy ? '삭제 중…' : '삭제'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}
function App() {
  const install = useInstallPrompt()
  const [home, setHome] = useState<HomeSection>(
    () =>
      (Object.keys(subjects) as (keyof typeof subjects)[]).find((key) => subjects[key] === location.hash) ??
      '프로젝트',
  )
  const [session, setSession] = useState<Session>()
  const [generation, bump] = useReducer((n) => n + 1, 0)
  const [, render] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    if (!session) return
    session.notify = render
    const warn = (e: BeforeUnloadEvent) => {
      if (session.dirty) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    void session.flush()
    return () => {
      session.dispose()
      window.removeEventListener('beforeunload', warn)
    }
  }, [session])
  const enter = (next?: Session) => {
    if (!next && session) {
      const status = courseStatus(session.project)
      setHome(status ? (status.done ? '완성작' : '진행 중') : '프로젝트')
    }
    setSession(next)
    bump()
  }
  return session ? (
    <Feature>
      <Workspace key={generation} session={session} switchTo={enter} />
    </Feature>
  ) : (
    <Home enter={enter} initial={home} install={install} />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
