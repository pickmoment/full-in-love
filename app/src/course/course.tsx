import './course.css'
import { MaximizeButton } from '../workspace/layout.tsx'
import { LessonHelp } from './lesson-help.tsx'
import { lazy, useEffect, useMemo, useState } from 'react'
import { StepNavigation, useCourseNavigation } from './step-navigation.tsx'
import { ArrowRight, Check, ChevronDown, FolderTree, List, Play, X } from 'lucide-react'
import { courseAssetPath } from './asset-hints.ts'
import { flight, expedition } from './foundation.ts'
import { drills } from './drills.ts'
import { verify, type Verdict } from './verify.ts'
import { probe } from './checks.ts'
import { GameLoop, Notebook } from './notebook.tsx'
import { Trace } from './trace.tsx'
import { basicsPractice } from './basics-practice.ts'
import { CoursePreview, practiceReference } from './course-preview.tsx'
import { exercise } from './exercise.ts'
import {
  advancedIds,
  isAcademyId,
  decode,
  scenePath,
  type PracticeId,
  type GenreId,
  type Entry,
} from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Editors } from '../editor/code.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { Modal } from '../modal.tsx'
import { substitute } from '../recipes/merge.ts'
import { practice } from './practice.ts'
import { materials, type Material } from './rain-content.ts'
import { foundationInfo } from './foundation-info.ts'
import type { missionPlan } from './mission-course.tsx'
import { courses } from './records.ts'
import { materialState, rainPractice, type Result } from './rain.ts'
import rainStarter from '../../templates/rain/main.lua?raw'
import starter from '../../templates/star/main.lua?raw'

const EngineGuide = lazy(() => import('./academy/engine-guide.tsx').then((m) => ({ default: m.EngineGuide })))
const GraduationGuide = lazy(() =>
  import('./academy/engine-guide.tsx').then((m) => ({ default: m.GraduationGuide })),
)
const Projection = lazy(() => import('./academy/projection.tsx').then((m) => ({ default: m.Projection })))

export type CourseProps = {
  createMaterial: (material: (typeof materials)[Material]) => void
  register: () => void
  restart: () => void
  nextCourse: (id: 'assets' | 'lab' | 'star' | 'rain' | PracticeId | GenreId, reuse?: boolean) => void
  exported: boolean
  session: Session
  main?: Entry
  editors: Editors
  visible: boolean
  narrow: boolean
  showFiles: () => void
  dismiss: () => void
  open: (f: Entry) => void
  preview: Preview
  run: () => void
  example: boolean
  exportGame: () => void
}

const labPlay = [
  '달 표면을 눌러 노란 깃발을 옮겨 보세요. 탐사차가 따라와 깃발 아래에서 멈춰요.',
  '오른쪽 방향키나 화면 오른쪽 아래 화살표를 눌러 초록 광석을 모아 보세요.',
  '광석을 모두 모으면 30점이에요. 완료 화면을 누르면 새 판이 시작돼요.',
]

export function Course({
  createMaterial,
  register,
  restart,
  nextCourse,
  exported,
  session,
  main: entry,
  editors,
  visible,
  narrow,
  showFiles,
  dismiss,
  open,
  preview,
  run,
  example,
  exportGame,
  planForMission: extra,
}: CourseProps & { planForMission?: ReturnType<typeof missionPlan> }) {
  const course = extra?.course ?? foundationInfo(session.project)!
  const [compare, setCompare] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const { completed, lessons, title, key } = course
  const rain = key === 'rainCourse'
  const intro = key === 'basicsCourse'
  const lab = key === 'labCourse'
  const sections = intro ? flight : lab ? expedition : undefined
  const id = course.key === 'advancedCourse' ? course.id : undefined
  const missionId = id ?? (rain ? 'rain' : key === 'starCourse' ? 'star' : undefined)
  const mission = extra?.mission
  const playback = lab ? labPlay : mission ? mission.play : undefined
  const previewId = lab ? 'lab' : missionId === 'release' || missionId === 'solo' ? undefined : missionId
  const hasBrief = lab || !!mission
  const legacyIndex = id ? advancedIds.findIndex((item) => item === id) : -1
  const nextId = extra?.next ?? (legacyIndex >= 0 ? advancedIds[legacyIndex + 1] : undefined)
  const labId = id && isAcademyId(id) ? id : undefined
  const prompts = extra?.prompts
  const last = completed === lessons.length - 1
  const release = id === 'release'
  const navigation = useCourseNavigation(completed)
  const { index, reviewing, outline, setOutline, goTo } = navigation
  const lesson = lessons[index]
  const step = sections?.[index]
  const original = step?.original
  const drill = step?.drill
  const noteKey = 'step' + index
  const [independent, setIndependent] = useState(false)
  const p = session.project
  const path = id === 'post' ? 'letter.lua' : 'main.lua'
  const main = id === 'post' ? p.files.find((f) => f.path === path) : entry
  const resourcePath = lesson?.resource && courseAssetPath(p, lesson.resource)
  const resource = resourcePath && p.files.find((f) => f.path === resourcePath)
  const source = useMemo(() => (main ? decode(main.data).replace(/\r\n?/g, '\n') : ''), [main])
  const asset = lesson?.asset
  const plan: Result = useMemo(() => {
    if (asset || drill || !visible) return { ready: false }
    if (!lesson) {
      // Older projects could finish the course with a shadowed ship coordinate.
      const replay = intro && basicsPractice(source, flight.at(-1)!.original!)
      return replay && replay.shadowedX ? replay : { ready: false }
    }
    if (id === 'solo' && !reviewing) {
      if (!main?.version)
        return { ready: false, tip: 'main.lua에서 인사말을 내 게임의 안내로 바꾸고 실행하세요.' }
      if (
        index >= 2 &&
        !p.files.some(
          (f) => f.owner === 'user' && f.path.endsWith('.lua') && !['main.lua', 'conf.lua'].includes(f.path),
        )
      )
        return { ready: false, tip: '파일에서 판정 규칙을 담을 Lua 파일을 하나 만드세요.' }
    }
    if (release && !reviewing) {
      if (index === 0 && (p.name === title || !main?.version))
        return { ready: false, tip: '실습 이름을 바꾸고 main.lua에 한 판의 규칙을 적어 보세요.' }
      if (last && !exported) return { ready: false, tip: '최종 편집본을 실행용 .love로 내보내세요.' }
    }
    if (id || lab) return exercise(source, lesson)
    if (intro) return basicsPractice(source, original!)
    return rain ? rainPractice(source, index) : practice(source, index)
  }, [
    intro,
    lab,
    rain,
    source,
    index,
    asset,
    lesson,
    drill,
    original,
    visible,
    id,
    release,
    p.name,
    p.files,
    title,
    main,
    last,
    exported,
    reviewing,
  ])
  const { ready, edit, error } = plan
  const state = useMemo(() => (asset && visible ? materialState(p, asset) : undefined), [p, asset, visible])
  const code = plan.snippet ?? lesson?.code
  const ctrl = preview.controller
  const running = ctrl.state === 'Running' && ctrl.current?.snapshot === p
  const failed =
    preview.logs[0]?.run.projectId === p.projectId &&
    preview.logs[0]?.run.revision === p.revision &&
    preview.logs[0]?.rows.some((row) => row.kind === 'error')
  const editable = main?.owner === 'user' && !example
  function focus(apply: boolean) {
    if (!main || editors.composing || session.project !== p) return
    open(main)
    if (!edit || !editable) return
    if (!apply && edit.from !== edit.to) {
      editors.get(main).dispatch({ selection: { anchor: edit.from, head: edit.to }, scrollIntoView: true })
      return
    }
    // Leave the cursor on its own line for manual typing, preserving nearby statements.
    const leading = edit.insert.match(/^\s*/)?.[0] ?? ''
    const trailing = edit.insert.match(/\s*$/)?.[0] ?? ''
    const change = apply ? edit : { ...edit, insert: leading + trailing }
    editors.apply({
      before: source,
      after: substitute(source, [change]),
      changes: [change],
      id: main.id,
      copy: change.insert,
      revision: p.revision,
      cursor: edit.from + (apply ? edit.insert.trimEnd().length : leading.length),
    })
  }
  const test = step && !drill ? probe(step) : extra?.checks?.[index]
  const canCheck = ready || (!error && visible && (missionId === 'star' || missionId === 'rain'))
  const checkRun = running && !failed && canCheck && !reviewing && test ? ctrl.current : undefined
  const mainCode = id === 'post' && entry ? decode(entry.data) : source
  const [checked, setChecked] = useState<{ run: typeof checkRun; result: Verdict }>()
  useEffect(() => {
    if (!checkRun || !test) return
    return verify(mainCode, test, checkRun.snapshot, (result) => setChecked({ run: checkRun, result }))
  }, [checkRun, test, mainCode])
  const verdict = checkRun && checked?.run === checkRun ? checked.result : undefined
  const [checkedRelease, setCheckedRelease] = useState<{ run: typeof ctrl.current; items: string[] }>()
  const checklist = extra?.checklist?.[index]
  const checkedItems = checkedRelease?.run === ctrl.current ? (checkedRelease?.items ?? []) : []
  const confirmRelease = checklist && running && ready && !failed && !reviewing && editable
  const solved =
    editable &&
    (state ? state.ready : running && !failed && (test ? verdict?.ok : ready)) &&
    (!checklist || checklist.every((item) => checkedItems.includes(item)))
  function saveProgress(completed: number, practiceNotes = p.practiceNotes) {
    if (session.project !== p || editors.composing) return
    const progress = id ? { advancedCourse: { id, completed } } : { [key]: completed }
    session.update({
      ...p,
      ...progress,
      ...(sections ? { foundationVersion: 2 as const } : {}),
      ...(practiceNotes ? { practiceNotes } : {}),
      revision: p.revision + 1,
    })
  }
  function advance() {
    if (!solved || session.project !== p || editors.composing) return
    if (!state && (ctrl.state !== 'Running' || ctrl.current?.snapshot !== p)) return
    saveProgress(completed + 1)
    if (state && main && !narrow) open(main)
  }
  function feedback() {
    if (state) return state.message
    if (error) return error
    if (failed) return '보기에서 콘솔을 열고 오류 줄을 눌러 고친 뒤 다시 실행하세요.'
    if (checkRun) return verdict?.message ?? '다른 입력에서도 예상대로 동작하는지 확인하고 있어요…'
    if (plan.tip) return plan.tip
    if (!ready) {
      if (edit && !running) return '코드를 바꾼 뒤 다시 실행하세요.'
      return lesson.feedback
    }
    if (running)
      return id
        ? '실행한 결과가 위 조건과 맞는지 직접 확인해 주세요.'
        : '화면에서 결과를 확인한 뒤 넘어가세요.'
    return narrow ? '실행한 뒤 수업을 다시 열어 주세요.' : '실행 버튼으로 결과를 확인하세요.'
  }
  const brief = hasBrief && lesson && (
    <div className="labBrief">
      {step?.context && <p>{step.context}</p>}
      {(lab || labId) && index === 0 && !reviewing && editable && !ready && !ctrl.current && !ctrl.last && (
        <button className="courseBack" onClick={run}>
          <Play /> 실습 시작 화면 실행
        </button>
      )}
      <h3>이번 과제</h3>
      {lesson.fn && (
        <code>
          {path} · {extra?.lab?.lessons[index].signature ?? lesson.fn + '()'}
        </code>
      )}
      <p>{independent ? (lesson.challengeTask ?? lesson.task) : lesson.task}</p>
      <p>
        <strong>확인할 결과</strong> {lesson.check}
      </p>
    </div>
  )
  const explanation = lesson && (
    <>
      {!hasBrief && <p>{lesson.concept}</p>}
      <details className="courseWhy">
        <summary>{lesson.why[0]}</summary>
        {hasBrief && <p>{lesson.concept}</p>}
        <ol>
          {lesson.why.slice(1).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      {intro && original === 4 && <Trace kind="boost" />}
      {intro && original === 5 && <Trace kind="speed" />}
      {lab && lesson.fn === 'sector' && <Trace kind="sector" />}
      {lab && lesson.fn === 'pings' && <Trace kind="distance" />}
      {drill === drills.lifecycle && <GameLoop />}
    </>
  )
  return (
    <aside
      className="tree course"
      hidden={!visible}
      aria-label={
        lab
          ? '기본기 2부 수업'
          : intro
            ? '기본기 수업'
            : id
              ? title + ' 수업'
              : rain
                ? '보석비 수업'
                : '첫 게임 수업'
      }
    >
      <div className="bar">
        <button onClick={() => setOutline(!outline)} aria-expanded={outline}>
          <List />
          수업 목록
          <ChevronDown />
        </button>
        <button className="push" onClick={showFiles}>
          <FolderTree />
          파일
        </button>
        <MaximizeButton mode="tree" name="수업" />
        <button aria-label="수업 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
      <StepNavigation
        navigation={navigation}
        restart={!example ? restart : undefined}
        total={lessons.length}
        title={lab ? '기본기 2부' : intro ? '기본기' : title}
        titleAt={(i) => lessons[i].title}
      />
      <div className="courseBody" key={String(index) + outline}>
        {outline ? (
          <>
            <h2>{title}</h2>
            <p>
              완료한 수업을 다시 읽어도 내 코드는 그대로예요.
              {sections && ' 각 장 마지막의 선택 도전은 예시 없이 직접 풀 수 있어요.'}
            </p>
            {lessons.map((item, i) => (
              <div key={item.title}>
                {sections && sections[i].chapter !== sections[i - 1]?.chapter && (
                  <h3>
                    {sections[i].chapter + 1}장 · {sections[i].section}
                  </h3>
                )}
                <button
                  className="courseRow"
                  disabled={i > completed}
                  aria-current={i === index ? 'step' : undefined}
                  onClick={() => goTo(i)}
                >
                  <span>{i < completed ? <Check /> : i + 1}</span>
                  {item.title}
                  {sections?.[i].drill && <small>연습</small>}
                </button>
              </div>
            ))}
            <button className="courseBack" onClick={() => setOutline(false)}>
              돌아가기
            </button>
          </>
        ) : !lesson ? (
          <>
            <button className="courseBack registerResult" onClick={register}>
              프로젝트로 등록 <ArrowRight />
            </button>
            {intro || lab ? (
              <>
                <strong>
                  0과정 · 기본기 {lab ? '2부' : '1부'} {lessons.length}단계 완료
                </strong>
                <h2>{lab ? '달 기지 탐사 완료!' : '달까지 첫 비행 성공!'}</h2>
                <p>
                  {lab
                    ? '조건과 반복으로 차를 움직이고, 광석을 수집하고, 파일에 최고점을 남겼어요.'
                    : '입력으로 엔진을 켜고, 시간에 따라 위치를 바꾸고, 남은 거리를 화면에 그렸어요.'}
                </p>
                {error && (
                  <details className="courseHint" open>
                    <summary>재출발이 안 될 때 · 힌트와 예시 코드 보기</summary>
                    <p className="warning">{error}</p>
                    {code && <pre>{code}</pre>}
                    {editable && edit && (
                      <button className="courseBack insertExample" onClick={() => focus(true)}>
                        코드에 넣기
                      </button>
                    )}
                  </details>
                )}
                {intro && (
                  <>
                    <h3>기본기 2부 · 달 기지 탐사</h3>
                    <p>
                      탐사차를 움직이며 조건문과 반복문을 비교하고, 테이블에 담은 광석을 모아 보세요. 우주선은
                      완성작에 남아요.
                    </p>
                    <button className="primary" onClick={() => nextCourse('lab')}>
                      기본기 2부 시작 <ArrowRight />
                    </button>
                  </>
                )}
                {lab && (
                  <>
                    <h3>기본기 3부 · 에셋 편집</h3>
                    <p>달 기지 표본 채집 게임에 움직이는 그림과 소리, 획득 효과를 넣어 보세요.</p>
                    <button className="primary" onClick={() => nextCourse('assets')}>
                      기본기 3부 시작 <ArrowRight />
                    </button>
                  </>
                )}
                <h3>1과정 · 성층권 반사대</h3>
                <p>기본기의 이동과 충돌 판정으로 아케이드 게임 세 라운드를 완성하고 배포 파일을 만들어요.</p>
                <button className="courseBack" onClick={() => nextCourse('breaker')}>
                  1과정 · 성층권 반사대 시작 <ArrowRight />
                </button>
                <details>
                  <summary>이전 연습 과정</summary>
                  <button className="courseBack" onClick={() => nextCourse('star')}>
                    1과정 · 별콩 잡기 시작 <ArrowRight />
                  </button>
                </details>
                <button className="courseBack" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
              </>
            ) : id ? (
              <>
                <strong>
                  {id === 'release'
                    ? '졸업 프로젝트'
                    : legacyIndex >= 0
                      ? legacyIndex + 3 + '과정'
                      : courses[id].topic}{' '}
                  · {lessons.length}단계 완료
                </strong>
                <h2>{title} 완료!</h2>
                <p>
                  {id === 'release'
                    ? '완성작을 시작 화면에서 다시 열 수 있어요. 지금 편집용 백업을 받으면 완료 진도도 보관돼요.'
                    : '수업 목록에서 이전 규칙을 다시 살펴보거나 완성한 게임을 저장하세요.'}
                </p>
                <button className="primary" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
                {nextId && (
                  <>
                    <h3>다음 과정 · {courses[nextId].topic}</h3>
                    <p>{courses[nextId].goal}</p>
                    <button className="courseBack" onClick={() => nextCourse(nextId)}>
                      {courses[nextId].title} 시작 <ArrowRight />
                    </button>
                    {nextId === 'release' && (
                      <button className="courseBack" onClick={() => nextCourse('release', true)}>
                        수련장 복사본으로 내 게임 만들기 <ArrowRight />
                      </button>
                    )}
                  </>
                )}
                {id === 'orbit' && (
                  <button className="courseBack" onClick={() => nextCourse('solo')}>
                    {courses.solo.title} 시작 <ArrowRight />
                  </button>
                )}
                {id === 'solo' && (
                  <>
                    <h3>다음 실습 선택</h3>
                    <button className="courseBack" onClick={() => nextCourse('swarm')}>
                      2D 심화 · AI와 성능 최적화 <ArrowRight />
                    </button>
                    <button className="courseBack" onClick={() => nextCourse('tunnel')}>
                      3D 기본기 시작 <ArrowRight />
                    </button>
                  </>
                )}
                {(id === 'solo' || id === 'swarm') && (
                  <button className="courseBack" onClick={() => nextCourse('breaker')}>
                    1과정 · 성층권 반사대 시작 <ArrowRight />
                  </button>
                )}
                {labId && labId !== 'transfer' && (
                  <button className="courseBack" onClick={() => nextCourse('release', true)}>
                    이 게임의 복사본으로 졸업 프로젝트 시작 <ArrowRight />
                  </button>
                )}
                {id === 'vault' && (
                  <button className="courseBack" onClick={() => nextCourse('release')}>
                    빈 프로젝트로 졸업 작품 만들기 <ArrowRight />
                  </button>
                )}
                {id === 'transfer' && <EngineGuide id="transfer" />}
                {prompts && p.practiceNotes && (
                  <details className="courseWhy">
                    <summary>제작 기록 모아 보기</summary>
                    {prompts.map(
                      (prompt, i) =>
                        p.practiceNotes?.['step' + i] && (
                          <div key={prompt}>
                            <h3>{prompt}</h3>
                            <p style={{ whiteSpace: 'pre-wrap' }}>{p.practiceNotes['step' + i]}</p>
                          </div>
                        ),
                    )}
                  </details>
                )}
                <h3>혼자 도전하기</h3>
                <p>{extra?.challenge}</p>
                <button className="courseBack" onClick={showFiles}>
                  파일과 에셋 열기
                </button>
              </>
            ) : rain ? (
              <>
                <strong>응용 과정 완료</strong>
                <h2>보석비를 완성했어요!</h2>
                <p>직접 만든 그림과 애니메이션, 득점 소리를 하나의 게임으로 연결했어요.</p>
                <button className="primary" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
                <p>다시 편집하려면 원본이 담긴 편집용 백업 ZIP을, 플레이하려면 실행용 .love를 받으세요.</p>
                <h3>3과정 · 슬라임의 생존기</h3>
                <p>
                  그림과 애니메이션, 효과음을 새 실습에 복사해 목숨과 폭탄, 콤보를 만들어요. 보석비는 그대로
                  남아요.
                </p>
                <button className="courseBack" onClick={() => nextCourse('survival')}>
                  슬라임의 생존기 시작 <ArrowRight />
                </button>
                <h3>다음 도전 · 놓치면 어떻게 될까요?</h3>
                <p>
                  목숨을 세 개로 정하고 보석을 놓칠 때마다 하나씩 줄이세요. 0이 되면 어떻게 새 판을 시작할지
                  정해 보세요.
                </p>
                <details>
                  <summary>힌트 보기</summary>
                  <p>
                    score 옆에 lives 변수를 두고, 받기 조건에 else를 추가하세요. 게임 종료와 다시 시작
                    조건에도 lives를 확인하고, 새 판에서는 3으로 돌려놓으세요.
                  </p>
                </details>
                <button className="courseBack" onClick={showFiles}>
                  파일과 에셋 열기
                </button>
              </>
            ) : (
              <>
                <img className="courseStar" src="./templates/star/assets/star.png" alt="" />
                <strong>{lessons.length}단계 완료</strong>
                <h2>첫 게임을 완성했어요!</h2>
                <p>위치를 정하고, 클릭을 판별하고, 점수에 따라 게임을 끝내고 다시 시작했어요.</p>
                <button className="primary" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
                <h3>응용 과정 · 보석비</h3>
                <p>다음 실습에서 보석을 그리고 슬라임 애니메이션과 획득 소리를 만들어 보세요.</p>
                <button className="courseBack" onClick={() => nextCourse('rain')}>
                  에셋 과정 시작 <ArrowRight />
                </button>
                <h3>혼자 도전하기</h3>
                <p>이번엔 빈 프로젝트에서 움직이는 공을 멈추는 게임을 만들어 보세요.</p>
                <a href="./next-game.html" target="_blank" rel="noopener">
                  딱 멈춰! 만들기 · 새 탭 <ArrowRight />
                </a>
                <h3>별콩 잡기를 더 바꿔 보려면</h3>
                <p>빈 곳을 누르면 1점을 잃는 규칙을 만들어 보세요. 먼저 0점일 때는 어떻게 할지 정하세요.</p>
                <details>
                  <summary>힌트 보기</summary>
                  <p>
                    sky.hit 조건을 닫는 end 앞에 else를 넣고 실패한 경우를 적어요. math.max(0, score - 1)은 둘
                    중 큰 수를 골라 음수를 막아요.
                  </p>
                </details>
                <p>
                  그림을 바꾸려면 파일에서 assets/star.png를 열고 ‘기존 파일을 픽셀 원본으로 전환’을
                  선택하세요.
                </p>
                <button className="courseBack" onClick={showFiles}>
                  파일과 에셋 열기
                </button>
              </>
            )}
          </>
        ) : (
          <>
            {(mission || lab) && (
              <details className="labGuide" open={index === 0}>
                <summary>
                  {lab
                    ? index === 0
                      ? '완성 게임 먼저 해보기'
                      : '완성 게임과 조작법 보기'
                    : prompts
                      ? '완성할 게임'
                      : '과정 목표와 완성 게임'}
                </summary>
                {mission ? (
                  <>
                    <p>{mission.goal}</p>
                    <p>{mission.reuse}</p>
                  </>
                ) : (
                  <p>
                    달 표면을 눌러 깃발을 꽂으면 탐사차가 따라와요. 초록 광석에 닿으면 10점을 얻고, 세 개를
                    모두 모으면 탐사가 끝나요.
                  </p>
                )}
                {playback && (
                  <button className="courseBack" onClick={() => setShowPreview(true)}>
                    <Play /> 완성 게임 플레이
                  </button>
                )}
              </details>
            )}
            {step && (
              <strong>
                {step.chapter + 1}장 · {step.section}
              </strong>
            )}
            {id === 'orbit' && <strong>기본기 4부 · {index + 1}장</strong>}
            <h2>{lesson.title}</h2>
            {!drill && brief}
            {(!lab || !drill) && explanation}
            {(labId === 'tunnel' || labId === 'gallery') && <Projection />}
            {labId && <EngineGuide id={labId} />}
            {release && <GraduationGuide index={index} />}
            {prompts && (
              <div className="notebook">
                <label>
                  제작 기록 · 선택
                  <textarea
                    rows={3}
                    maxLength={8192}
                    placeholder="여기에 설계와 테스트 결과를 적으세요."
                    readOnly={!editable || reviewing}
                    value={p.practiceNotes?.[noteKey] ?? ''}
                    onChange={(e) =>
                      saveProgress(completed, { ...p.practiceNotes, [noteKey]: e.target.value })
                    }
                  />
                </label>
                <small>
                  {prompts[index]} · 학습 기록과 편집용 백업에 저장돼요. 수정 뒤에는 다시 실행하세요.
                </small>
              </div>
            )}
            {drill ? (
              <>
                <Notebook
                  item={drill}
                  initial={p.practiceNotes?.[noteKey]}
                  text={reviewing || !editable ? undefined : (p.practiceNotes?.[noteKey] ?? drill.starter)}
                  save={
                    reviewing || !editable
                      ? undefined
                      : (value) => saveProgress(completed, { ...p.practiceNotes, [noteKey]: value })
                  }
                  next={reviewing || !editable ? undefined : () => saveProgress(completed + 1)}
                  intro={
                    lab ? (
                      <>
                        {brief}
                        {explanation}
                      </>
                    ) : undefined
                  }
                />
              </>
            ) : (
              <>
                {key === 'starCourse' && !reviewing && (
                  <button
                    className="courseBack"
                    aria-pressed={independent}
                    onClick={() => setIndependent(!independent)}
                  >
                    {independent ? '예시 코드 다시 보기' : '기본기 복습 · 예시 없이 도전'}
                  </button>
                )}
                {!hasBrief && (
                  <>
                    <h3>직접 해보기</h3>
                    <p>{independent ? (lesson.challengeTask ?? lesson.task) : lesson.task}</p>
                    {lesson.fn && (
                      <pre>
                        {path} · {lesson.fn}()
                      </pre>
                    )}
                  </>
                )}
                {asset && state && (
                  <>
                    <pre>{materials[asset].path}</pre>
                    {(!reviewing || state.entry) && editable && (
                      <button
                        className="courseBack"
                        onClick={() => {
                          if (state.entry) open(state.entry)
                          else if (state.conflict) showFiles()
                          else createMaterial(materials[asset])
                        }}
                      >
                        {state.conflict
                          ? '파일 열기'
                          : materials[asset].name + (state.entry ? ' 편집하기' : ' 만들기')}
                      </button>
                    )}
                    {narrow && <p>편집 후 위쪽 수업을 눌러 돌아오세요.</p>}
                    {!reviewing && <p>{materials[asset].next}</p>}
                  </>
                )}
                {resource && !example && (
                  <button className="courseBack" onClick={() => open(resource)}>
                    {resource.path === scenePath
                      ? '장면 배치 열기'
                      : resource.path.endsWith('.png')
                        ? '반짝임 편집하기'
                        : '음악 편집하기'}
                  </button>
                )}
                {release && last && !reviewing && (
                  <button className="courseBack" onClick={exportGame}>
                    최종본 내보내기
                  </button>
                )}
                {(rain || id || sections) && !asset && !reviewing && editable && (
                  <button className="courseBack" onClick={() => open(main)}>
                    {path} 열기
                  </button>
                )}
                {!reviewing && editable && edit && (
                  <button className="courseBack" onClick={() => focus(false)}>
                    {edit.from === edit.to ? '입력할 줄 만들기' : '바꿀 부분 선택'}
                  </button>
                )}
                {!independent && (
                  <LessonHelp hint={lesson.hint} code={code}>
                    {!reviewing && editable && edit && code && (
                      <button className="courseBack insertExample" onClick={() => focus(true)}>
                        코드에 넣기
                      </button>
                    )}
                    {!asset && !id && !sections && (
                      <button onClick={() => setCompare(true)}>전체 예시와 비교</button>
                    )}
                  </LessonHelp>
                )}
                <div className="courseCheck">
                  <strong>{asset ? '에셋 확인하기' : '실행해서 확인하기'}</strong>
                  {!hasBrief && <p>{lesson.check}</p>}
                  {reviewing ? null : !editable ? (
                    <button className="courseBack" onClick={() => (main ? open(main) : showFiles())}>
                      {main ? '내 ' + path + ' 열기' : '파일에서 ' + path + ' 만들기'}
                    </button>
                  ) : (
                    <>
                      <div
                        role="status"
                        className={
                          error || failed || verdict?.ok === false
                            ? 'warning'
                            : verdict?.ok
                              ? 'passed'
                              : 'muted'
                        }
                      >
                        {feedback()}
                      </div>
                      {confirmRelease && (
                        <fieldset className="releaseChecks">
                          <legend>이번 실행에서 확인한 항목</legend>
                          {checklist.map((item) => (
                            <label key={item}>
                              <input
                                type="checkbox"
                                checked={checkedItems.includes(item)}
                                onChange={(event) =>
                                  setCheckedRelease({
                                    run: ctrl.current,
                                    items: event.target.checked
                                      ? [...checkedItems, item]
                                      : checkedItems.filter((checked) => checked !== item),
                                  })
                                }
                              />
                              {item}
                            </label>
                          ))}
                        </fieldset>
                      )}
                      {solved ? (
                        <button className="primary" onClick={advance}>
                          <Check />
                          {index + 1 === lessons.length
                            ? lab
                              ? '2부 마치기'
                              : intro
                                ? '기본기 마치기'
                                : id
                                  ? '과정 마치기'
                                  : rain
                                    ? '보석비 완성'
                                    : '첫 게임 완성'
                            : '확인했어요 · 다음 단계'}
                        </button>
                      ) : asset || confirmRelease || (checkRun && !verdict) ? null : (
                        <button className="primary" onClick={run}>
                          <Play />
                          {ctrl.last ? '다시 실행하기' : '실행하기'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
            {step?.challenge && (
              <details className="chapterChallenge">
                <summary>{step.chapter + 1}장 혼자 도전하기 · 선택</summary>
                <Notebook item={step.challenge} />
              </details>
            )}
          </>
        )}
      </div>
      {showPreview && previewId && playback && (
        <CoursePreview id={previewId} title={title} play={playback} close={() => setShowPreview(false)} />
      )}
      {compare && (
        <Modal wide close={() => setCompare(false)}>
          <h2>{index + 1}단계 · main.lua</h2>
          <p>예시와 다른 부분을 찾아보세요. 내 코드는 바뀌지 않아요.</p>
          <div className="comparison">
            <div>
              <h3>내 코드</h3>
              <pre>{source}</pre>
            </div>
            <div>
              <h3>{index === lessons.length - 1 ? '도전 직전 예시' : '이 단계의 예시'}</h3>
              <pre>{practiceReference(rain ? rainStarter : starter, index, rain)}</pre>
            </div>
          </div>
        </Modal>
      )}
    </aside>
  )
}
