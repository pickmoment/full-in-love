import { useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  FilePlus2,
  FolderOpen,
  HardDrive,
  History,
  Rocket,
  Orbit,
  Palette,
  Trash2,
  Upload,
} from 'lucide-react'
import { flight as basics, expedition as lab, foundationProgress, sectionsOf } from './course/foundation.ts'
import { basicsTitle } from './course/basics.ts'
import { labTitle } from './course/lab.ts'
import { Session } from './storage/session.ts'
import { Conflict, read, recent, removeProject, write, type Head } from './storage/database.ts'
import { Roadmap, type CourseId } from './course/roadmap.tsx'
import { advancedProject } from './course/projects.ts'
import { genreProject } from './course/genre-project.ts'
import { assetTitle, assetProject, assetSteps } from './course/asset-practice.ts'
import { genreCount, genres } from './course/genres.ts'
import { isGenreId, target, template } from './project/model.ts'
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
  if (head.assetCourse !== undefined)
    return (
      assetTitle +
      ' · ' +
      (head.assetCourse >= assetSteps.length ? '완료' : head.assetCourse + 1 + '단계') +
      ' · '
    )
  if (head.genreCourse) {
    const { id, completed } = head.genreCourse
    return genres[id].title + ' · ' + (completed >= genreCount(id) ? '완료' : completed + 1 + '단계') + ' · '
  }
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
  const [section, setSection] = useState('프로젝트')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Head>()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    recent().then(setList, (e) => setError('최근 작업을 읽을 수 없습니다. ' + e))
  }, [])
  async function open(choice: 'walk' | 'blank' | CourseId | Head | File) {
    if (busy) return
    setBusy(true)
    try {
      if (typeof choice === 'string') {
        const fresh =
          choice === 'assets'
            ? await assetProject()
            : isGenreId(choice)
              ? await genreProject(choice)
              : choice === 'walk' ||
                  choice === 'blank' ||
                  choice === 'basics' ||
                  choice === 'lab' ||
                  choice === 'star' ||
                  choice === 'rain'
                ? await template(choice)
                : await advancedProject(choice)
        enter(new Session(fresh))
      } else if (choice instanceof File) {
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
  const assetHead = list.find((h) => h.assetCourse !== undefined && h.assetCourse < assetSteps.length)
  const assetDone = list.some((h) => h.assetCourse !== undefined && h.assetCourse >= assetSteps.length)
  const genreHead = list.find(
    (head) => head.genreCourse && head.genreCourse.completed < genreCount(head.genreCourse.id),
  )
  const intro = list.find(
    (head) => head.basicsCourse !== undefined && foundationProgress(head) < basics.length,
  )
  const labHead = list.find((head) => head.labCourse !== undefined && foundationProgress(head) < lab.length)
  const labDone = list.some((head) => head.labCourse !== undefined && foundationProgress(head) === lab.length)
  const introDone = list.some(
    (head) => head.basicsCourse !== undefined && foundationProgress(head) === basics.length,
  )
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
        <div className="homeNav">
          <h1>{section === '프로젝트' ? '프로젝트 열기' : section}</h1>
          <nav aria-label="작업실 메뉴">
            {['프로젝트', '학습 로드맵', '완성작'].map((label) => (
              <button key={label} aria-pressed={section === label} onClick={() => setSection(label)}>
                {label}
              </button>
            ))}
          </nav>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {section !== '프로젝트' ? (
          <Roadmap list={list} open={open} busy={busy} gallery={section === '완성작'} />
        ) : (
          <>
            <section className="basicsLaunch">
              <Rocket aria-hidden="true" />
              <div>
                <strong>
                  0과정 · 기본기 1부 · {basicsTitle} · {basics.length}단계
                </strong>
                <h2>
                  {intro
                    ? basics[foundationProgress(intro)].section +
                      ' · ' +
                      basics[foundationProgress(intro)].title
                    : '코딩이 처음이라면 여기서 시작해요'}
                </h2>
                <p>{sectionsOf(basics).join(' → ')}</p>
              </div>
              <button disabled={busy} onClick={() => open(intro ?? 'basics')}>
                {intro
                  ? '기본기 ' + (foundationProgress(intro) + 1) + '단계 이어하기'
                  : introDone
                    ? '기본기 다시 시작'
                    : '기본기 시작'}{' '}
                <ArrowRight />
              </button>
            </section>
            <section className="basicsLaunch labLaunch">
              <Orbit aria-hidden="true" />
              <div>
                <strong>
                  0과정 · 기본기 2부 · {labTitle} · {lab.length}단계
                </strong>
                <h2>
                  {labHead ? lab[foundationProgress(labHead)].title : '조건과 반복으로 탐사차를 움직여요'}
                </h2>
                <p>완성 게임에서 광석을 모아 본 뒤, 탐사차의 이동부터 최고점 저장까지 직접 만들어요.</p>
              </div>
              <button disabled={busy} onClick={() => open(labHead ?? 'lab')}>
                {labHead
                  ? '2부 ' + (foundationProgress(labHead) + 1) + '단계 이어하기'
                  : labDone
                    ? '기본기 2부 다시 시작'
                    : '기본기 2부 시작'}{' '}
                <ArrowRight />
              </button>
            </section>
            <section className="basicsLaunch labLaunch assetLaunch">
              <Palette aria-hidden="true" />
              <div>
                <strong>0과정 · 기본기 3부 · 에셋 편집 · {assetSteps.length}단계</strong>
                <h2>{assetHead ? assetSteps[assetHead.assetCourse!].title : assetTitle}</h2>
                <p>픽셀과 애니메이션, 효과음, 음악, 시각 효과를 채집 게임에 넣어요.</p>
              </div>
              <button disabled={busy} onClick={() => open(assetHead ?? 'assets')}>
                {assetHead
                  ? '3부 ' + (assetHead.assetCourse! + 1) + '단계 이어하기'
                  : assetDone
                    ? '기본기 3부 다시 시작'
                    : '기본기 3부 시작'}{' '}
                <ArrowRight />
              </button>
            </section>
            <section className="basicsLaunch labLaunch genreLaunch">
              <Rocket aria-hidden="true" />
              <div>
                <strong>장르별 게임 제작 · 1~7과정</strong>
                <h2>
                  {genreHead?.genreCourse
                    ? genres[genreHead.genreCourse.id].title
                    : '게임 한 편을 만들어 출시까지'}
                </h2>
                <p>
                  공의 반사각부터 퍼즐 힌트 추천, 리듬 판정과 추리 분기까지 장르별 게임 규칙을 Lua로 구현해요.
                </p>
              </div>
              <button
                disabled={busy}
                onClick={() => (genreHead ? void open(genreHead) : setSection('학습 로드맵'))}
              >
                {genreHead ? '장르 실습 이어하기' : '장르별 과정 보기'} <ArrowRight />
              </button>
            </section>
            <details className="legacyCourses" open={!!course || !!rain}>
              <summary>이전 연습 과정</summary>
              <div className="courseCards">
                <section className="courseLaunch">
                  <div className="starArt" aria-hidden="true">
                    <img src="./templates/star/assets/star.png" alt="" />
                  </div>
                  <div>
                    <strong>1과정 · 첫 게임 · {lessons.length}단계</strong>
                    <h2>클릭으로 별콩 잡기</h2>
                    <p>기본기의 입력과 판정으로 게임 한 판을 완성하고, 목표 점수와 재시작을 시험해요.</p>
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
                    <strong>2과정 · 에셋과 Lua · {rainLessons.length}단계</strong>
                    <h2>슬라임과 보석비</h2>
                    <p>보석과 슬라임을 그리고, 움직임과 획득음을 연결해 받았을 때와 놓쳤을 때를 구분해요.</p>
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
            </details>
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
          </>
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
          <h2 id="project-delete-title">프로젝트 삭제</h2>
          <p>
            <strong>{deleting.name}</strong>의 편집본, 저장 이력과 게임 기록을 이 브라우저에서 삭제합니다.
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
