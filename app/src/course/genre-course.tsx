import './course.css'
import { MaximizeButton } from '../workspace/layout.tsx'
import { LessonHelp } from './lesson-help.tsx'
import { lazy, useEffect, useMemo, useState } from 'react'
import { StepNavigation, useCourseNavigation } from './step-navigation.tsx'
import { ArrowRight, Check, FolderTree, List, Play, X } from 'lucide-react'
import type { Editors } from '../editor/code.ts'
import ReleasePanel from '../workspace/release-panel.tsx'
import { originalObservatoryLessons } from './master/constellation.ts'
import { masters, masterChecks } from './master/index.ts'
import {
  decode,
  masterIds,
  isMasterId,
  type MasterId,
  genreIds,
  type GenreId,
  type Entry,
} from '../project/model.ts'
import { substitute } from '../recipes/merge.ts'
import type { Request } from '../runtime/controller.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { introTest, simulateRounds, workshops } from './genre-workshop.ts'
import { exercise } from './exercise.ts'
import { RuleTrial } from './rule-trial.tsx'
import { genreFlowTest } from './genre-project.ts'
import { genreNumber, genres, genreIntro, genreTuning, genreLessons } from './genres.ts'
import { verify, type Verdict } from './verify.ts'

const CoursePreview = lazy(() => import('./course-preview.tsx').then((m) => ({ default: m.CoursePreview })))

export function GenreCourse({
  register,
  restart,
  nextCourse,
  copyMaster,
  session,
  editors,
  main,
  preview,
  visible,
  editable,
  open,
  run,
  showFiles,
  close,
}: {
  register: () => void
  restart: () => void
  nextCourse: (id: GenreId | MasterId | 'release' | 'tunnel' | 'swarm', reuse?: boolean) => void
  copyMaster: (id: MasterId) => void
  session: Session
  editors: Editors
  main?: Entry
  preview: Preview
  visible: boolean
  editable: boolean
  open: (file: Entry, line?: number, keepGuide?: boolean) => void
  run: () => void
  showFiles: () => void
  close: () => void
}) {
  const p = session.project
  const { id, completed } = (p.masterCourse ?? p.genreCourse)!
  const master = isMasterId(id) ? masters[id] : undefined
  const spec = isMasterId(id) ? { ...masters[id], goal: masters[id].pitch } : genres[id]
  const workshop = isMasterId(id)
    ? { intro: masters[id].play.join(' '), trial: masters[id].tuning }
    : workshops[id]
  const legacyStars = id === 'constellation' && !p.files.some((file) => file.path === 'guide.lua')
  const lessons = useMemo(
    () =>
      isMasterId(id)
        ? (legacyStars ? originalObservatoryLessons() : masters[id].lessons).map((step) => ({
            ...step,
            file: 'rules.lua',
            links: [],
          }))
        : genreLessons(id),
    [id, legacyStars],
  )
  const list = [genreIntro, ...lessons.map((step) => step.title)]
  const genreCount = list.length
  const nextId = isMasterId(id)
    ? masterIds[masterIds.indexOf(id) + 1]
    : (genreIds[genreNumber(id)] ?? masterIds[0])
  const catalog = p.files.find(
    (f) => f.path === p.assets.find((a) => a.outputPaths[0] === 'assets/catalog.lua')?.sourcePaths[0],
  )
  const [showDemo, setShowDemo] = useState(false)
  const rules = p.files.find((f) => f.path === 'rules.lua')
  const mainSource = main ? decode(main.data).replace(/\r\n?/g, '\n') : ''
  const rulesSource = rules ? decode(rules.data).replace(/\r\n?/g, '\n') : ''
  function location(i: number) {
    const lesson = lessons[i - 1]
    if (!lesson) return
    const line = rulesSource.split('\n').findIndex((text) => text.includes('function ' + lesson.fn + '(')) + 1
    return { entry: rules, line: line || undefined }
  }
  function showLesson(i: number, keepGuide = true) {
    const target = location(i)
    if (target?.entry) open(target.entry, target.line, keepGuide)
  }
  const navigation = useCourseNavigation(completed, showLesson)
  const { index, reviewing, outline, setOutline, goTo } = navigation
  const done = index >= genreCount
  const rule = lessons[index - 1]
  const intro = index === 0
  const last = index === genreCount - 1
  const titleAt = (i: number) => list[i]
  const target = location(index)
  const source = rulesSource
  const exerciseState = visible && rule && target?.entry && !reviewing ? exercise(source, rule) : undefined
  const controller = preview.controller
  const current = controller.current
  const runFailed = preview.logs
    .find((log) => log.run.runId === current?.runId)
    ?.rows.some((row) => row.kind === 'error')
  const running =
    controller.state === 'Running' &&
    (current?.snapshot === p || (done && current?.snapshot.files === p.files)) &&
    !runFailed
  const test = intro
    ? introTest
    : lessons
        .slice(0, index)
        .map((step) => 'do\n' + step.test + '\nend')
        .join('\n') +
      (last || done ? (isMasterId(id) ? masterChecks(id) : genreFlowTest + simulateRounds(id)) : '')
  const candidate = visible && editable && !reviewing && test && running && mainSource ? current : undefined
  const [checked, setChecked] = useState<{ run: Request; test: string; result: Verdict }>()
  useEffect(() => {
    if (!candidate) return
    return verify(mainSource, test, candidate.snapshot, (result) =>
      setChecked({ run: candidate, test, result }),
    )
  }, [candidate, mainSource, test])
  const verdict =
    candidate && checked?.run === candidate && checked.test === test ? checked.result : undefined
  const retry = exerciseState?.ready && verdict?.ok === false
  const edit = retry ? exercise(source, rule, true).edit : exerciseState?.edit
  function editLesson(apply: boolean) {
    const entry = target?.entry
    if (!edit || !entry || session.project !== p || editors.composing || !editable) return
    open(entry)
    if (!apply) {
      editors.get(entry).dispatch({ selection: { anchor: edit.from, head: edit.to }, scrollIntoView: true })
      return
    }
    editors.apply({
      before: source,
      after: substitute(source, [edit]),
      changes: [edit],
      id: entry.id,
      copy: edit.insert,
      revision: p.revision,
      cursor: edit.from + edit.insert.trimEnd().length,
    })
  }
  function save(next: number) {
    if (editors.composing || session.project !== p || !editable) return
    session.update({
      ...p,
      revision: p.revision + 1,
      ...(p.masterCourse
        ? { masterCourse: { ...p.masterCourse, completed: next } }
        : { genreCourse: { ...p.genreCourse!, completed: next } }),
    })
  }
  const next = !done && verdict?.ok
  const runStatus = runFailed
    ? '콘솔에서 실행 오류를 확인하세요.'
    : (verdict?.message ??
      (candidate
        ? '임시 LÖVE 실행기에서 코드를 확인하고 있어요…'
        : intro
          ? '연습판이 준비됐어요.'
          : '실행하면 방금 고친 규칙을 검사해요.'))
  return (
    <aside className="tree course" hidden={!visible} aria-label={spec.title + ' 수업'}>
      <div className="bar">
        <button onClick={() => setOutline(!outline)} aria-expanded={outline}>
          <List /> 수업 목록
        </button>
        <button className="push" onClick={showFiles}>
          <FolderTree /> 파일
        </button>
        <MaximizeButton mode="tree" name="수업" />
        <button aria-label="수업 닫기" onClick={close}>
          <X />
        </button>
      </div>
      <StepNavigation
        navigation={navigation}
        restart={editable ? restart : undefined}
        total={genreCount}
        title={(isMasterId(id) ? masterIds.indexOf(id) + 8 : genreNumber(id)) + '과정 · ' + spec.genre}
        titleAt={titleAt}
      />
      <div className="courseBody" key={String(index) + outline}>
        {outline ? (
          <>
            <h2>{spec.title}</h2>
            {list.map((title, i) => (
              <button
                key={title}
                className="courseRow"
                disabled={i > completed}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => goTo(i)}
              >
                <span>{i < completed ? <Check /> : i + 1}</span>
                {titleAt(i)}
              </button>
            ))}
            <button className="courseBack" onClick={() => setOutline(false)}>
              돌아가기
            </button>
          </>
        ) : (
          <>
            <h2>{done ? spec.title + ' · 과정 완료' : titleAt(index)}</h2>
            {done && (
              <button className="courseBack registerResult" onClick={register}>
                프로젝트로 등록 <ArrowRight />
              </button>
            )}
            <details className="labGuide" open={index === 0}>
              <summary>만들 게임과 완성 예제</summary>
              <p>{spec.goal}</p>
              <button className="courseBack" onClick={() => setShowDemo(true)}>
                <Play /> 완성 게임 플레이
              </button>
              {isMasterId(id) && (
                <button className="courseBack" disabled={!editable} onClick={() => copyMaster(id)}>
                  완성 예제를 새 프로젝트로 열기 <ArrowRight />
                </button>
              )}
            </details>
            {master && catalog && (
              <details className="courseWhy">
                <summary>규칙 표로 게임 조정하기</summary>
                <p>{master.tuning}</p>
                <button className="courseBack" onClick={() => open(catalog)}>
                  규칙 표 열기
                </button>
                <p>
                  수업 검사는 처음 제공한 수치를 기준으로 해요. 자유롭게 실험하려면 완성 예제를 새 프로젝트로
                  여세요.
                </p>
              </details>
            )}
            {intro && (
              <div className="labBrief">
                <h3>연습판에서 살펴볼 점</h3>
                <p>게임을 실행하고 Enter를 누르거나 화면을 터치해 시작하세요.</p>
                <p>{workshop.intro}</p>
                <p>
                  <strong>조작</strong>
                  {spec.controls}
                </p>
              </div>
            )}
            {rule && (
              <>
                <div className="labBrief">
                  <h3>이번에 바꾸는 이유</h3>
                  <p>{rule.why}</p>
                  <h3>이번 과제</h3>
                  <code>
                    {rule.file} · {rule.fn}()
                  </code>
                  <p>{rule.task}</p>
                  <p>
                    <strong>확인할 결과</strong> {rule.check}
                  </p>
                </div>
                {last && (
                  <p>
                    {master
                      ? '앞서 작성한 모든 규칙과 게임 진행, 저장과 재시작을 함께 검사해요.'
                      : '이번에는 앞서 작성한 코드와 여섯 라운드의 진행도 함께 확인해요.'}
                  </p>
                )}
                {exerciseState?.error && <p className="warning">{exerciseState.error}</p>}
                {target?.entry && (
                  <button className="courseBack" onClick={() => showLesson(index, false)}>
                    {rule.file} · {rule.fn} 열기
                  </button>
                )}
                {rule.links.length > 0 && (
                  <details className="courseWhy">
                    <summary>연결 코드 따라가기</summary>
                    {rule.links.map(({ label, file, match }) => {
                      const entry = p.files.find((f) => f.path === file)
                      if (!entry) return null
                      const line =
                        decode(entry.data)
                          .split('\n')
                          .findIndex(
                            (text) =>
                              text.trimStart().startsWith(match) ||
                              (!text.startsWith('function ') && text.includes(match)),
                          ) + 1
                      return line > 0 ? (
                        <button key={label} className="courseBack" onClick={() => open(entry, line)}>
                          {label} · {entry.path} {line}행
                        </button>
                      ) : null
                    })}
                  </details>
                )}
                {edit && editable && (
                  <button className="courseBack" onClick={() => editLesson(false)}>
                    바꿀 부분 선택
                  </button>
                )}
                <LessonHelp hint={rule.hint} code={rule.code}>
                  {edit && editable && (
                    <>
                      {retry && <p>직접 작성한 {rule.fn} 함수 내용을 위 예시로 바꿔요.</p>}
                      <button className="courseBack insertExample" onClick={() => editLesson(true)}>
                        코드에 넣기
                      </button>
                    </>
                  )}
                </LessonHelp>
              </>
            )}
            {done && (
              <>
                <div className="labBrief">
                  <h3>직접 만든 게임으로 더 해보기</h3>
                  <p>{isMasterId(id) ? masters[id].tuning : genreTuning[id]}</p>
                  <RuleTrial session={session} preview={preview} disabled={!editable || editors.composing} />
                  {rules && (
                    <button className="courseBack" onClick={() => open(rules)}>
                      rules.lua 열기
                    </button>
                  )}
                  <details className="courseWhy">
                    <summary>플레이로 확인할 상황</summary>
                    <ul>
                      {[...spec.play, workshop.trial].map((action) => (
                        <li key={action}>{action}</li>
                      ))}
                    </ul>
                  </details>
                </div>
                {nextId && (
                  <button className="primary" onClick={() => nextCourse(nextId)}>
                    다음 과정 · {isMasterId(nextId) ? masters[nextId].title : genres[nextId].title}{' '}
                    <ArrowRight />
                  </button>
                )}
                {!nextId && (
                  <button className="courseBack" onClick={() => nextCourse('tunnel')}>
                    3D 기본기 시작 <ArrowRight />
                  </button>
                )}
                {id === 'greenhouse' && (
                  <button className="courseBack" onClick={() => nextCourse('swarm')}>
                    2D 심화 · AI와 성능 최적화 <ArrowRight />
                  </button>
                )}
                <button className="courseBack" onClick={() => nextCourse('release', true)}>
                  이 게임의 복사본으로 졸업 프로젝트 시작 <ArrowRight />
                </button>
                <details className="labGuide">
                  <summary>출시 패키지 만들기 · 선택</summary>
                  <ReleasePanel session={session} preview={preview} compact />
                </details>
              </>
            )}
            {!reviewing && (
              <div className="courseCheck">
                {test && (
                  <p
                    role="status"
                    className={verdict?.ok ? 'passed' : verdict || runFailed ? 'warning' : undefined}
                  >
                    {runStatus}
                  </p>
                )}
                {next && index + 1 < genreCount && <p>다음 · {titleAt(index + 1)}</p>}
                {next && editable ? (
                  <button
                    className="primary"
                    onClick={() => {
                      save(completed + 1)
                      showLesson(index + 1)
                    }}
                  >
                    {last ? '과정 마치기' : '확인했어요 · 다음 단계'} <ArrowRight />
                  </button>
                ) : !candidate || !verdict?.ok ? (
                  <button className="courseBack" onClick={run}>
                    <Play /> 현재 게임 실행
                  </button>
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
      {showDemo && (
        <CoursePreview id={id} title={spec.title} play={spec.play} close={() => setShowDemo(false)} />
      )}
    </aside>
  )
}
