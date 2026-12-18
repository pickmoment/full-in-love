import { useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, FilePlus2, FolderOpen, HardDrive, History, Trash2, Upload } from 'lucide-react'
import { Session } from './storage/session.ts'
import { Conflict, read, recent, removeProject, write, type Head } from './storage/database.ts'
import { target, template } from './project/model.ts'
import { restore } from './archive/backup.ts'
import { Workspace } from './workspace/workspace.tsx'
import { Modal } from './workspace/panels.tsx'
import { rainLessons, courseInfo } from './course/rain-lessons.ts'
import { artPresets, artPresetFrames } from './project/asset-presets.ts'
import { Picture } from './workspace/paint.tsx'
import { lessons } from './course/lessons.ts'
import './style.css'
import './course/course.css'

const gem = artPresetFrames(artPresets.pixel.find((item) => item.id === 'gem')!)[0]
function courseLabel(head: Head) {
  const info = courseInfo(head)
  if (!info) return ''
  return (
    info.title +
    ' · ' +
    (info.completed === info.lessons.length ? '과정 완료' : info.completed + 1 + '단계') +
    ' · '
  )
}
function Home({ enter }: { enter: (s: Session) => void }) {
  const [list, setList] = useState<Head[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Head>()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    recent().then(setList, (e) => setError('최근 작업을 읽을 수 없습니다. ' + e))
  }, [])
  async function open(choice: 'walk' | 'blank' | 'star' | 'rain' | Head | File) {
    if (busy) return
    setBusy(true)
    try {
      if (typeof choice === 'string') enter(new Session(await template(choice)))
      else if (choice instanceof File) {
        const p = await restore(new Uint8Array(await choice.arrayBuffer()))
        const head = await write(p)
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
  const course = list.find((head) => head.starCourse !== undefined && head.starCourse < lessons.length)
  const rain = list.find((head) => head.rainCourse !== undefined && head.rainCourse < rainLessons.length)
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
        setError('프로젝트를 삭제할 수 없습니다. ' + e)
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
        <h1>프로젝트 열기</h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="courseCards">
          <section className="courseLaunch">
            <div className="starArt" aria-hidden="true">
              <img src="./templates/star/assets/star.png" alt="" />
            </div>
            <div>
              <strong>처음 배우는 Lua · {lessons.length}단계</strong>
              <h2>내 첫 게임, 별콩 잡기</h2>
              <p>숫자 하나부터 바꿔 보세요. 별을 누르면 점수가 오르는 게임을 함께 만들어요.</p>
            </div>
            <div className="courseStart">
              <button className="primary" disabled={busy} onClick={() => open(course ?? 'star')}>
                {course ? course.starCourse! + 1 + '단계 이어하기' : '첫 게임 만들기'} <ArrowRight />
              </button>
              {course && (
                <button disabled={busy} onClick={() => open('star')}>
                  새 실습 시작
                </button>
              )}
            </div>
          </section>
          <section className="courseLaunch rainLaunch">
            <div className="starArt" aria-hidden="true">
              <Picture bytes={gem} />
            </div>
            <div>
              <strong>응용 · 에셋과 Lua · {rainLessons.length}단계</strong>
              <h2>슬라임과 보석비</h2>
              <p>그림, 애니메이션, 소리를 만들고 보석을 받는 게임에 연결해요.</p>
            </div>
            <div className="courseStart">
              <button className="primary" disabled={busy} onClick={() => open(rain ?? 'rain')}>
                {rain ? '보석비 ' + (rain.rainCourse! + 1) + '단계 이어하기' : '에셋 과정 시작'}{' '}
                <ArrowRight />
              </button>
              {rain && (
                <button disabled={busy} onClick={() => open('rain')}>
                  새 보석비 실습
                </button>
              )}
            </div>
          </section>
        </div>
        <div className="homeGrid">
          <section className="launch">
            <div className="landscape">
              <img alt="" src="./templates/walk/assets/hero.png" />
              <span>예제 프로젝트</span>
            </div>
            <div className="intro">
              <h2>별을 모으는 산책</h2>
              <p>걷기 그림을 바꾸고 별을 모아 숲으로 떠나 보세요.</p>
              <button className="primary" disabled={busy} onClick={() => open('walk')}>
                별을 모으는 산책 열기
                <ArrowRight />
              </button>
            </div>
          </section>
          <section className="recents">
            <h2>
              <History />
              최근 작업
            </h2>
            <div className="recentList">
              {list.length ? (
                list.map((head) => (
                  <div key={head.projectId} className="recentItem">
                    <button className="recentOpen" disabled={busy} onClick={() => open(head)}>
                      <FolderOpen />
                      <span>
                        {head.name}
                        <small>
                          {courseLabel(head)}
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
            <button className="choice" disabled={busy} onClick={() => open('blank')}>
              <FilePlus2 />빈 프로젝트
              <ArrowRight className="push" />
            </button>
            <button className="choice" disabled={busy} onClick={() => input.current!.click()}>
              <Upload />
              백업 복원
              <ArrowRight className="push" />
            </button>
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
          </section>
        </div>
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
          <h2 id="project-delete-title">프로젝트 삭제</h2>
          <p>
            <strong>{deleting.name}</strong>의 편집본과 저장 이력을 이 브라우저에서 삭제합니다.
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
    setSession(next)
    bump()
  }
  return session ? <Workspace key={generation} session={session} switchTo={enter} /> : <Home enter={enter} />
}
createRoot(document.getElementById('root')!).render(<App />)
