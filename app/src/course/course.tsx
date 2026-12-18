import { useMemo, useState } from 'react'
import { ArrowRight, Check, ChevronDown, FolderTree, Lightbulb, List, Play, X } from 'lucide-react'
import { decode, type Entry } from '../project/model.ts'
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
  nextCourse: () => void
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
  session,
  main,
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
  const index = review ?? completed
  const lesson = lessons[index]
  const p = session.project
  const source = useMemo(() => (main ? decode(main.data).replace(/\r\n?/g, '\n') : ''), [main])
  const asset = lesson?.asset
  const plan: Result = useMemo(() => {
    if (asset || !lesson || !visible) return { ready: false }
    return rain ? rainPractice(source, index) : practice(source, index)
  }, [rain, source, index, asset, lesson, visible])
  const { ready, edit, error } = plan
  const state = useMemo(() => (asset && visible ? materialState(p, asset) : undefined), [p, asset, visible])
  const code = plan.snippet ?? lesson?.code
  const showCode = !rain && index < 5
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
  const solved = editable && (state ? state.ready : running && ready && !failed)
  function advance() {
    if (!solved || session.project !== p || editors.composing) return
    if (!state && (ctrl.state !== 'Running' || ctrl.current?.snapshot !== p)) return
    session.update({ ...p, [key]: completed + 1, revision: p.revision + 1 })
    if (state && main && !narrow) open(main)
  }
  function feedback() {
    if (state) return state.message
    if (error) return error
    if (failed) return '보기에서 콘솔을 열고 오류 줄을 눌러 고친 뒤 다시 실행하세요.'
    if (plan.tip) return plan.tip
    if (!ready) {
      if (edit && !running) return '코드를 바꾼 뒤 다시 실행하세요.'
      return lesson.feedback
    }
    if (running) return '화면에서 결과를 확인한 뒤 넘어가세요.'
    return narrow ? '실행한 뒤 수업을 다시 열어 주세요.' : '실행 버튼으로 결과를 확인하세요.'
  }
  return (
    <aside className="tree course" hidden={!visible} aria-label={rain ? '보석비 수업' : '첫 게임 수업'}>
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
            <p>완료한 수업을 다시 읽어도 내 코드는 그대로예요.</p>
            {lessons.map((item, i) => (
              <button
                key={item.title}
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
              </button>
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
            {rain ? (
              <>
                <strong>응용 과정 완료</strong>
                <h2>보석비를 완성했어요!</h2>
                <p>직접 만든 그림과 애니메이션, 득점 소리를 하나의 게임으로 연결했어요.</p>
                <button className="primary" onClick={exportGame}>
                  내 게임 내보내기 <ArrowRight />
                </button>
                <p>다시 편집하려면 원본이 담긴 편집용 백업 ZIP을, 플레이하려면 실행용 .love를 받으세요.</p>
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
                <button className="courseBack" onClick={nextCourse}>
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
              {reviewing ? '복습' : title} · {index + 1} / {lessons.length}단계
            </div>
            <div className="courseTrack" aria-hidden="true">
              {lessons.map((l, i) => (
                <i key={l.title} className={i < completed ? 'done' : i === index ? 'now' : ''} />
              ))}
            </div>
            <h2>{lesson.title}</h2>
            <p>{lesson.concept}</p>
            <h3>직접 해보기</h3>
            <p>{lesson.task}</p>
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
            {rain && !asset && !reviewing && editable && (
              <button className="courseBack" onClick={() => open(main)}>
                main.lua 열기
              </button>
            )}
            {code && showCode && <pre>{code}</pre>}
            {!reviewing && editable && edit && (
              <button className="courseBack" onClick={() => focus(false)}>
                {edit.from === edit.to ? '입력할 줄 만들기' : '바꿀 부분 선택'}
              </button>
            )}
            <details>
              <summary>
                <Lightbulb />
                힌트 보기
              </summary>
              <p>{lesson.hint}</p>
              {code && !showCode && <pre>{code}</pre>}
              {!reviewing && editable && edit && (
                <button className="courseBack" onClick={() => focus(true)}>
                  예시 코드 적용
                </button>
              )}
              {!asset && <button onClick={() => setCompare(true)}>전체 예시와 비교</button>}
            </details>
            <div className="courseCheck">
              <strong>{asset ? '에셋 확인하기' : '실행해서 확인하기'}</strong>
              <p>{lesson.check}</p>
              {reviewing ? (
                <button className="courseBack" onClick={() => setReview(undefined)}>
                  현재 진도로 돌아가기
                </button>
              ) : !editable ? (
                <button className="courseBack" onClick={() => (main ? open(main) : showFiles())}>
                  {main ? '내 main.lua 열기' : '파일에서 main.lua 만들기'}
                </button>
              ) : (
                <>
                  <div role="status" className={error || failed ? 'warning' : 'muted'}>
                    {feedback()}
                  </div>
                  {solved ? (
                    <button className="primary" onClick={advance}>
                      <Check />
                      {index + 1 === lessons.length
                        ? rain
                          ? '보석비 완성'
                          : '첫 게임 완성'
                        : '확인했어요 · 다음 단계'}
                    </button>
                  ) : asset ? null : (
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
