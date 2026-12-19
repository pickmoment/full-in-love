import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, ChevronDown, FolderTree, Lightbulb, List, Play, X } from 'lucide-react'
import { advanced } from './advanced.ts'
import { flight, expedition } from './foundation.ts'
import { drills } from './drills.ts'
import { verify, type Verdict } from './verify.ts'
import { probe, recordReview } from './checks.ts'
import { GameLoop, Notebook } from './notebook.tsx'
import { Trace } from './trace.tsx'
import { basicsPractice } from './basics-practice.ts'
import { exercise } from './exercise.ts'
import { advancedIds, decode, scenePath, type AdvancedId, type Entry } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Editors } from '../editor/code.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { Modal } from '../workspace/panels.tsx'
import { substitute } from '../recipes/merge.ts'
import { practice } from './practice.ts'
import { courseInfo, materials, type Material } from './rain-lessons.ts'
import { materialState, rainPractice, type Result } from './rain.ts'
import rainStarter from '../../templates/rain/main.lua?raw'
import starter from '../../templates/star/main.lua?raw'

type Props = {
  course: NonNullable<ReturnType<typeof courseInfo>>
  createMaterial: (key: Material) => void
  nextCourse: (id: 'lab' | 'star' | 'rain' | AdvancedId) => void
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

function reference(index: number, rain: boolean) {
  let source = rain ? rainStarter : starter
  for (let i = 1; i <= index; i++) {
    // Loading the sound and triggering it are separate edits in one lesson.
    for (let part = 0; part < 2; part++) {
      const { edit } = rain ? rainPractice(source, i) : practice(source, i)
      if (!edit) break
      source = substitute(source, [edit])
    }
  }
  return source
}

export function Course({
  course,
  createMaterial,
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
}: Props) {
  const [review, setReview] = useState<number>()
  const [outline, setOutline] = useState(false)
  const [compare, setCompare] = useState(false)
  const { completed, lessons, title, key } = course
  const rain = key === 'rainCourse'
  const intro = key === 'basicsCourse'
  const lab = key === 'labCourse'
  const sections = intro ? flight : lab ? expedition : undefined
  const id = course.key === 'advancedCourse' ? course.id : undefined
  const nextId = id ? advancedIds[advancedIds.indexOf(id) + 1] : undefined
  const last = completed === lessons.length - 1
  const release = id === 'release'
  const index = review ?? completed
  const lesson = lessons[index]
  const step = sections?.[index]
  const original = step?.original
  const drill = step?.drill
  const noteKey = 'step' + index
  const [independent, setIndependent] = useState(false)
  const p = session.project
  const path = id === 'post' ? 'letter.lua' : 'main.lua'
  const main = id === 'post' ? p.files.find((f) => f.path === path) : entry
  const resource = lesson?.resource && p.files.find((f) => f.path === lesson.resource)
  const source = useMemo(() => (main ? decode(main.data).replace(/\r\n?/g, '\n') : ''), [main])
  const asset = lesson?.asset
  const plan: Result = useMemo(() => {
    if (asset || drill || !visible) return { ready: false }
    if (!lesson) {
      // Older projects could finish the course with a shadowed ship coordinate.
      const replay = intro && basicsPractice(source, flight.at(-1)!.original!)
      return replay && replay.shadowedX ? replay : { ready: false }
    }
    if (release && review === undefined) {
      if (index === 0 && (p.name === title || !main?.version))
        return { ready: false, tip: '프로젝트 이름과 main.lua의 제목을 바꿔 보세요.' }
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
    title,
    main,
    last,
    exported,
    review,
  ])
  const { ready, edit, error } = plan
  const state = useMemo(() => (asset && visible ? materialState(p, asset) : undefined), [p, asset, visible])
  const code = plan.snippet ?? lesson?.code
  const showCode = key === 'starCourse' && index < 5 && !independent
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
  const reviewing = review !== undefined
  const test =
    step && !drill ? probe(step) : id === 'survival' && lesson?.fn === 'record' ? recordReview : undefined
  const checkRun = running && !failed && ready && !reviewing && test ? ctrl.current : undefined
  const [checked, setChecked] = useState<{ run: typeof checkRun; result: Verdict }>()
  useEffect(() => {
    if (!checkRun || !test) return
    return verify(source, test, checkRun.snapshot, (result) => setChecked({ run: checkRun, result }))
  }, [checkRun, test, source])
  const verdict = checkRun && checked?.run === checkRun ? checked.result : undefined
  const solved = editable && (state ? state.ready : running && ready && !failed && (!test || verdict?.ok))
  function saveProgress(completed: number, practiceNotes = p.practiceNotes) {
    if (session.project !== p || editors.composing) return
    const progress = id ? { advancedCourse: { id, completed } } : { [key]: completed }
    session.update({
      ...p,
      ...progress,
      ...(sections ? { foundationVersion: 2 as const, practiceNotes } : {}),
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
        <button aria-label="수업 닫기" onClick={dismiss}>
          <X />
        </button>
      </div>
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
                  onClick={() => {
                    setReview(i === completed ? undefined : i)
                    setOutline(false)
                  }}
                >
                  <span>{i < completed ? <Check /> : i + 1}</span>
                  {item.title}
                  {sections?.[i].drill && <small>연습</small>}
                </button>
              </div>
            ))}
            <button
              className="courseBack"
              onClick={() => {
                setReview(undefined)
                setOutline(false)
              }}
            >
              돌아가기
            </button>
          </>
        ) : !lesson ? (
          <>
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
                      별도 프로젝트로 남아요.
                    </p>
                    <button className="primary" onClick={() => nextCourse('lab')}>
                      기본기 2부 시작 <ArrowRight />
                    </button>
                  </>
                )}
                <h3>1과정 · 별콩 잡기</h3>
                <p>
                  우주선에서 익힌 입력으로 별을 잡아요. 2부를 마쳤다면 ‘예시 없이 도전’을 켜서 직접 풀어
                  보세요.
                </p>
                <button className={intro ? 'courseBack' : 'primary'} onClick={() => nextCourse('star')}>
                  1과정 · 별콩 잡기 시작 <ArrowRight />
                </button>
                <button className="courseBack" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
              </>
            ) : id ? (
              <>
                <strong>
                  {advancedIds.indexOf(id) + 3}과정 · {lessons.length}단계 완료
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
                    <h3>다음 과정 · {advanced[nextId].topic}</h3>
                    <p>지금 게임을 저장한 뒤 새 프로젝트에서 시작해요.</p>
                    <button className="courseBack" onClick={() => nextCourse(nextId)}>
                      {advanced[nextId].title} 시작 <ArrowRight />
                    </button>
                  </>
                )}
                <h3>혼자 도전하기</h3>
                <p>{advanced[id].challenge}</p>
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
                  그림과 애니메이션, 효과음을 새 프로젝트에 복사해 목숨과 폭탄, 콤보를 만들어요. 보석비는
                  그대로 남아요.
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
                <p>새 프로젝트에서 보석을 그리고 슬라임 애니메이션과 획득 소리를 만들어 보세요.</p>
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
            <div className="courseCount">
              {reviewing ? '복습' : lab ? '기본기 2부' : intro ? '기본기' : title} · {index + 1} /{' '}
              {lessons.length}단계
            </div>
            <div className="courseTrack" aria-hidden="true">
              {lessons.map((l, i) => (
                <i key={l.title} className={i < completed ? 'done' : i === index ? 'now' : ''} />
              ))}
            </div>
            {step && (
              <strong>
                {step.chapter + 1}장 · {step.section}
              </strong>
            )}
            <h2>{lesson.title}</h2>
            <p>{lesson.concept}</p>
            <details className="courseWhy">
              <summary>{lesson.why[0]}</summary>
              <ol>
                {lesson.why.slice(1).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </details>
            {intro && original === 4 && <Trace kind="boost" />}
            {intro && original === 5 && <Trace kind="speed" />}
            {lab && lesson.fn === 'sector' && <Trace kind="sector" />}
            {lab && (lesson.fn === 'blocks' || lesson.fn === 'pings') && <Trace kind="distance" />}
            {drill === drills.lifecycle && <GameLoop />}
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
                />
                {reviewing && (
                  <button className="courseBack" onClick={() => setReview(undefined)}>
                    현재 진도로 돌아가기
                  </button>
                )}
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
                <h3>직접 해보기</h3>
                <p>{independent ? (lesson.challengeTask ?? lesson.task) : lesson.task}</p>
                {lesson.fn && (
                  <pre>
                    {path} · {lesson.fn}()
                  </pre>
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
                          else createMaterial(asset)
                        }}
                      >
                        {state.conflict
                          ? '파일 열기'
                          : materials[asset].name + (state.entry ? ' 편집하기' : ' 만들기')}
                      </button>
                    )}
                    {narrow && <p>편집 후 위쪽 수업을 눌러 돌아오세요.</p>}
                    {!reviewing && <p>다음 단계에서 Lua로 연결하면 게임에 반영돼요.</p>}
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
                {code && showCode && <pre>{code}</pre>}
                {!reviewing && editable && edit && (
                  <button className="courseBack" onClick={() => focus(false)}>
                    {edit.from === edit.to ? '입력할 줄 만들기' : '바꿀 부분 선택'}
                  </button>
                )}
                {!independent && (
                  <details className="courseHint">
                    <summary>
                      <Lightbulb />
                      {code ? '힌트와 예시 코드 보기' : '힌트 보기'}
                    </summary>
                    <p>{lesson.hint}</p>
                    {code && !showCode && <pre>{code}</pre>}
                    {!reviewing && editable && edit && code && (
                      <button className="courseBack insertExample" onClick={() => focus(true)}>
                        코드에 넣기
                      </button>
                    )}
                    {!asset && !id && !sections && (
                      <button onClick={() => setCompare(true)}>전체 예시와 비교</button>
                    )}
                  </details>
                )}
                <div className="courseCheck">
                  <strong>{asset ? '에셋 확인하기' : '실행해서 확인하기'}</strong>
                  <p>{lesson.check}</p>
                  {reviewing ? (
                    <button className="courseBack" onClick={() => setReview(undefined)}>
                      현재 진도로 돌아가기
                    </button>
                  ) : !editable ? (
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
                      ) : asset || (checkRun && !verdict) ? null : (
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
              <pre>{reference(index, rain)}</pre>
            </div>
          </div>
        </Modal>
      )}
    </aside>
  )
}
