import { useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, FilePlus2, FolderOpen, HardDrive, History, BookOpen, Trash2, Upload } from 'lucide-react'
import { Session } from './storage/session.ts'
import { Conflict, read, recent, removeProject, write, type Head } from './storage/database.ts'
import { Roadmap, type LearningTab } from './course/roadmap.tsx'
import { courseStatus, splitLibrary, type CourseId } from './course/progress.ts'
import { RegisterProject } from './course/register-project.tsx'
import { advancedProject } from './course/projects.ts'
import { genreProject } from './course/genre-project.ts'
import { assetProject } from './course/asset-practice.ts'
import { masterProject } from './course/master/project.ts'
import { isMasterId } from './project/model.ts'
import { workshop } from './project/workshop.ts'
import { isGenreId, target, template, loadTemplate } from './project/model.ts'
import { restore } from './archive/backup.ts'
import { Workspace } from './workspace/workspace.tsx'
import { Modal } from './workspace/panels.tsx'
import './style.css'
import './course/course.css'

type HomeSection = '프로젝트' | LearningTab
async function newProject(choice: 'workshop' | 'walk' | 'blank' | CourseId) {
  if (choice === 'workshop') return workshop(loadTemplate)
  if (choice === 'assets') return assetProject()
  if (isMasterId(choice)) return masterProject(choice)
  if (isGenreId(choice)) return genreProject(choice)
  if (
    choice === 'walk' ||
    choice === 'blank' ||
    choice === 'basics' ||
    choice === 'lab' ||
    choice === 'star' ||
    choice === 'rain'
  )
    return template(choice)
  return advancedProject(choice)
}

function Home({ enter, initial }: { enter: (s: Session) => void; initial: HomeSection }) {
  const [list, setList] = useState<Head[]>([])
  const [section, setSection] = useState<HomeSection>(initial)
  const [registering, setRegistering] = useState<Head>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Head>()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    recent().then(setList, (e) => setError('최근 작업을 읽을 수 없습니다. ' + e))
  }, [])
  async function open(choice: 'workshop' | 'walk' | 'blank' | CourseId | Head | File) {
    if (busy) return
    setBusy(true)
    try {
      if (typeof choice === 'string') {
        const fresh = await newProject(choice)
        enter(new Session(fresh))
      } else if (choice instanceof File) {
        const p = await restore(new Uint8Array(await choice.arrayBuffer()))
        const head = await write(p, undefined, 'backup')
        enter(new Session(p, head))
      } else {
        const { project, head } = await read(choice.projectId)
        enter(new Session(project, head))
      }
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
      <header>
        <div className="brand">
          <img src="./heart.svg" alt="" />
          Full in Love
        </div>
        <span className="push">
          <HardDrive />이 브라우저에 저장
        </span>
      </header>
      <div className="welcome">
        <div className="homeNav">
          <h1>{section === '프로젝트' ? '프로젝트 열기' : '학습 로드맵'}</h1>
          <nav aria-label="작업실 메뉴">
            <button aria-pressed={section === '프로젝트'} onClick={() => setSection('프로젝트')}>
              <FolderOpen /> 프로젝트
            </button>
            <button aria-pressed={section !== '프로젝트'} onClick={() => setSection('전체 과정')}>
              <BookOpen /> 학습 로드맵
            </button>
          </nav>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {section !== '프로젝트' ? (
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
        ) : (
          <div className="homeGrid">
            <section className="launch">
              <div className="landscape">
                <span>횡스크롤 예제</span>
              </div>
              <div className="intro">
                <h2>별을 모으는 산책</h2>
                <p>별을 모으며 숲과 강을 뛰어넘어 달빛 산장까지 가 보세요.</p>
                <button className="primary" disabled={busy} onClick={() => open('walk')}>
                  별을 모으는 산책 열기
                  <ArrowRight />
                </button>
              </div>
            </section>
            <section className="recents">
              <h2>
                <History />
                최근 프로젝트
              </h2>
              <div className="recentList">
                {projects.length ? (
                  projects.map((head) => (
                    <div key={head.projectId} className="recentItem">
                      <button className="recentOpen" disabled={busy} onClick={() => open(head)}>
                        <FolderOpen />
                        <span>
                          {head.name}
                          <small>
                            {new Date(head.savedAt).toLocaleString('ko-KR')} · v{head.revision}
                          </small>
                        </span>
                      </button>
                      <button
                        className="recentDelete"
                        title="프로젝트 삭제"
                        aria-label={head.name + ' 삭제'}
                        disabled={busy}
                        onClick={() => setDeleting(head)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="empty">
                    <FolderOpen />
                    저장한 프로젝트가 여기에 표시됩니다.
                  </div>
                )}
              </div>
              <button className="choice" disabled={busy} onClick={() => open('workshop')}>
                <BookOpen />
                <span>
                  달빛 섬의 보석 열기<small>월드와 에셋 연결 예제</small>
                </span>
                <ArrowRight className="push" />
              </button>
              <button className="choice" disabled={busy} onClick={() => open('blank')}>
                <FilePlus2 />빈 프로젝트
                <ArrowRight className="push" />
              </button>
              <button className="choice" disabled={busy} onClick={() => input.current!.click()}>
                <Upload />
                백업 복원
                <ArrowRight className="push" />
              </button>
            </section>
          </div>
        )}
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
          <RegisterProject
            title={registering.name}
            source={async () => registering}
            enter={enter}
            close={() => setRegistering(undefined)}
          />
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
  const [home, setHome] = useState<HomeSection>('프로젝트')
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
    <Workspace key={generation} session={session} switchTo={enter} />
  ) : (
    <Home enter={enter} initial={home} />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
