import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, FolderTree, Lightbulb, List, Play, X } from 'lucide-react'
import type { Editors } from '../editor/code.ts'
import { validRelease } from '../project/manifest.ts'
import { decode, type Bytes, type Entry, type ReleaseInfo } from '../project/model.ts'
import { substitute } from '../recipes/merge.ts'
import type { Request } from '../runtime/controller.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { CoursePreview } from './course-preview.tsx'
import { assetStatus } from './asset-practice.ts'
import { introTest, simulateRounds, workshops } from './genre-workshop.ts'
import { exercise } from './exercise.ts'
import { draftFor, genreAssetPaths, genreFlowTest, genreMusicReady, genreRelease } from './genre-project.ts'
import {
  genreCount,
  genreAssetStart,
  genreNumber,
  genres,
  genreSteps,
  genreTuning,
  genreRules,
} from './genres.ts'
import { verify, type Verdict } from './verify.ts'

const assetTasks = [
  '야간 프리셋을 적용해 윤곽과 밝은 면을 비교하세요. 직접 그릴 때는 이미지를 픽셀로 변환한 뒤 비율을 유지해 가로·세로 크기를 맞춰 보세요.',
  '주인공과 다른 밝기나 색을 고르세요. 적용한 게임을 실행해 작은 크기에서도 두 그림이 구분되는지 보세요.',
  '추천 8프레임을 재생하세요. FPS를 낮추면 한 자세가 더 오래 보여요. 전체 크기를 바꿀 때에는 중심이 흔들리지 않는지 살펴보세요.',
  '세 레이어 중 첫 소리만 듣고 나머지를 하나씩 켜 보세요. 길이와 시작 지연을 바꾸면 조작 직후의 소리와 뒤에 남는 소리를 나눌 수 있어요.',
  '추천 효과를 먼저 보고 적용하세요. S로 첫 레이어만 보고 전체와 비교하세요. 주변을 가리면 크기나 수명을 줄이세요.',
  '두 번째 효과를 적용하고 한 레이어의 시작을 0.05초 늦춰 순서를 비교하세요. 반복을 끄고 두 상황이 소리 없이도 구분되는지 확인하세요.',
  '추천 편곡을 들어 보세요. 트랙을 하나만 듣고 마디를 선택해 음표를 확인한 뒤, 전체 재생으로 효과음과 반복 구간의 연결을 확인하세요.',
]
const assetCalls = [
  'ui.sprite(',
  'ui.prop(',
  'ui.motion(',
  'effect:play()',
  'ui.impact(',
  'ui.reward(',
  'active:play()',
]
const testItems = [
  '키보드와 화면 터치로 시작하고 핵심 조작을 시험했어요.',
  '기본 3판과 도전 3판을 플레이하고 일시정지와 이어하기를 확인했어요.',
  '음소거 상태에서도 목표와 성공·실패를 화면으로 구분했어요.',
]

export function GenreCourse({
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
  session: Session
  editors: Editors
  main?: Entry
  preview: Preview
  visible: boolean
  editable: boolean
  open: (file: Entry, line?: number) => void
  run: () => void
  showFiles: () => void
  close: () => void
}) {
  const p = session.project
  const { id, completed } = p.genreCourse!
  const spec = genres[id]
  const workshop = workshops[id]
  const lessons = genreRules(id)
  const list = genreSteps
  const items = [...testItems, workshop.trial, workshop.checkEffects]
  const [review, setReview] = useState<number>()
  const [outline, setOutline] = useState(false)
  const [showDemo, setShowDemo] = useState(false)
  const [release, setRelease] = useState(() => draftFor(p, id))
  const [web, setWeb] = useState(true)
  const [rights, setRights] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const index = review ?? completed
  const done = index >= genreCount
  const ruleIndex = index - 1
  const rule = lessons[ruleIndex]
  const intro = index === 0
  const qaStep = index === genreCount - 2
  const publishing = index >= genreCount - 1
  const assetStep = !intro && !rule && !qaStep && !publishing
  const assetIndex = index - genreAssetStart
  const titleAt = (i: number) => lessons[i - 1]?.title ?? list[i]
  const rules = p.files.find((f) => f.path === 'rules.lua')
  const source = rules ? decode(rules.data).replace(/\r\n?/g, '\n') : ''
  const mainSource = main ? decode(main.data) : ''
  const linkedFile = assetIndex === 3 || assetIndex === 6 ? main : rules
  const linkedLine = assetStep
    ? (linkedFile === main ? mainSource : source)
        .split('\n')
        .findIndex((line) => line.includes(assetCalls[assetIndex])) + 1
    : 0
  const exerciseState = visible && rule && rules && review === undefined ? exercise(source, rule) : undefined
  const edit = exerciseState?.edit
  const assets = useMemo(
    () =>
      genreAssetPaths.map((path, i) => ({
        ...assetStatus(p, path),
        label: genreSteps[genreAssetStart + i],
      })),
    [p],
  )
  const controller = preview.controller
  const current = controller.current
  const runFailed = preview.logs
    .find((log) => log.run.runId === current?.runId)
    ?.rows.some((row) => row.kind === 'error')
  const running =
    controller.state === 'Running' &&
    (current?.snapshot === p || (publishing && current?.snapshot.files === p.files)) &&
    !runFailed
  const assetsReady = assets.every((asset) => asset.ready) && genreMusicReady(p)
  const test = intro
    ? introTest
    : assetStep
      ? ''
      : lessons
          .slice(0, rule ? ruleIndex + 1 : lessons.length)
          .map((step) => 'do\n' + step.test + '\nend')
          .join('\n') + (rule ? '' : genreFlowTest + simulateRounds(id))
  const candidate =
    visible && editable && review === undefined && test && running && mainSource ? current : undefined
  const [checked, setChecked] = useState<{ run: Request; test: string; result: Verdict }>()
  useEffect(() => {
    if (!candidate) return
    return verify(mainSource, test, candidate.snapshot, (result) =>
      setChecked({ run: candidate, test, result }),
    )
  }, [candidate, mainSource, test])
  const verdict =
    candidate && checked?.run === candidate && checked.test === test ? checked.result : undefined
  const [qa, setQA] = useState<{ run: Request; checks: string[] }>()
  const checkedQA = qa && qa.run === candidate ? qa.checks : []
  const [shots, setShots] = useState<{ files: typeof p.files; images: { bytes: Bytes; url: string }[] }>()
  const images = shots?.files === p.files ? shots.images : []
  function capture() {
    const source = preview.screen?.querySelector('canvas')
    if (!source || !running || images.length >= 3) return
    try {
      const surface = document.createElement('canvas')
      surface.width = 1280
      surface.height = 720
      const ctx = surface.getContext('2d')!
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(source, 0, 0, surface.width, surface.height)
      const url = surface.toDataURL('image/png')
      const raw = atob(url.split(',')[1])
      setShots({
        files: p.files,
        images: [...images, { url, bytes: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }],
      })
      setError('')
    } catch {
      setError('게임 화면을 캡처하지 못했어요. 다시 실행해 주세요.')
    }
  }
  function editRule(apply: boolean, edit = exerciseState?.edit) {
    if (!edit || !rules || session.project !== p || editors.composing || !editable) return
    open(rules)
    if (!apply) {
      editors.get(rules).dispatch({ selection: { anchor: edit.from, head: edit.to }, scrollIntoView: true })
      return
    }
    editors.apply({
      before: source,
      after: substitute(source, [edit]),
      changes: [edit],
      id: rules.id,
      copy: edit.insert,
      revision: p.revision,
      cursor: edit.from + edit.insert.trimEnd().length,
    })
  }
  function save(next: number, details?: ReleaseInfo) {
    if (editors.composing || session.project !== p || !editable) return
    session.update({
      ...p,
      revision: p.revision + 1,
      genreCourse: { ...p.genreCourse!, completed: next, ...(details ? { release: details } : {}) },
    })
  }
  async function exportRelease() {
    if (!verdict?.ok || !assetsReady || !rights || !validRelease(release) || busy || session.project !== p)
      return
    const details: ReleaseInfo = {
      title: release.title.trim(),
      creator: release.creator.trim(),
      version: release.version.trim(),
      description: release.description.trim(),
      credits: release.credits.trim(),
    }
    setBusy(true)
    setError('')
    try {
      const result = await genreRelease(
        p,
        details,
        web,
        images.map((image) => image.bytes),
      )
      if (session.project !== p) throw Error('편집본이 바뀌었어요. 다시 실행하고 최신 버전을 내려받으세요.')
      const url = URL.createObjectURL(new Blob([result.bytes], { type: 'application/zip' }))
      const link = document.createElement('a')
      link.href = url
      link.download = result.filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      save(genreCount, details)
    } catch (cause) {
      setError(String(cause))
    } finally {
      setBusy(false)
    }
  }
  const next =
    ((intro || rule) && verdict?.ok) ||
    (assetStep && assets[assetIndex]?.ready) ||
    (qaStep && assetsReady && verdict?.ok && checkedQA.length === items.length)
  const runStatus = runFailed
    ? '콘솔에서 실행 오류를 확인하세요.'
    : (verdict?.message ??
      (candidate
        ? '임시 LÖVE 실행기에서 규칙을 확인하고 있어요…'
        : '게임을 실행해 현재 편집본을 검사하세요.'))
  return (
    <aside className="tree course" hidden={!visible} aria-label={spec.title + ' 수업'}>
      <div className="bar">
        <button onClick={() => setOutline(!outline)} aria-expanded={outline}>
          <List /> 수업 목록
        </button>
        <button className="push" onClick={showFiles}>
          <FolderTree /> 파일
        </button>
        <button aria-label="수업 닫기" onClick={close}>
          <X />
        </button>
      </div>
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
                onClick={() => {
                  const entry = assets[i - genreAssetStart]?.entry
                  if (entry) open(entry)
                  setReview(i === completed ? undefined : i)
                  setOutline(false)
                }}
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
            <div className="courseCount">
              {genreNumber(id)}과정 · {spec.genre} · {done ? '완료' : `${index + 1} / ${genreCount}`}
            </div>
            <div className="courseTrack" aria-hidden>
              {list.map((t, i) => (
                <i key={t} className={i < completed ? 'done' : i === index ? 'now' : ''} />
              ))}
            </div>
            <h2>{done ? spec.title + ' · 출시 패키지 완성' : titleAt(index)}</h2>
            <details className="labGuide" open={index === 0}>
              <summary>만들 게임과 완성 예제</summary>
              <p>{spec.goal}</p>
              <button className="courseBack" onClick={() => setShowDemo(true)}>
                <Play /> 완성 게임 플레이
              </button>
            </details>
            {intro && (
              <div className="labBrief">
                <h3>먼저 연습판을 실행하세요</h3>
                <p>{workshop.intro}</p>
                <p>
                  <strong>조작</strong>
                  {spec.controls}
                </p>
                <p>현재 게임 실행 → Enter 또는 화면 터치로 시작하세요. P로 멈추고 다시 눌러 이어 가세요.</p>
                <p>
                  이제 규칙 네 가지를 고친 뒤 그림 두 장, 애니메이션, 효과음, 시각 효과 두 개와 음악을 차례로
                  적용해요. 마지막에는 기본 3판과 도전 3판을 시험하고 출시 파일을 만들어요.
                </p>
              </div>
            )}
            {rule && (
              <>
                <div className="labBrief">
                  <h3>이번에 바꾸는 이유</h3>
                  <p>{workshop.why[ruleIndex]}</p>
                  <h3>이번 과제</h3>
                  <code>rules.lua · {rule.fn}()</code>
                  <p>{rule.task}</p>
                  <p>
                    <strong>확인할 결과</strong> {rule.check}
                  </p>
                </div>
                {exerciseState?.error && <p className="warning">{exerciseState.error}</p>}
                {edit && editable && (
                  <button className="primary" onClick={() => editRule(true)}>
                    규칙 프리셋 적용
                  </button>
                )}
                {rules && (
                  <button className="courseBack" onClick={() => open(rules)}>
                    rules.lua 열기
                  </button>
                )}
                {edit && editable && (
                  <button className="courseBack" onClick={() => editRule(false)}>
                    바꿀 부분 선택
                  </button>
                )}
                <details className="courseHint">
                  <summary>
                    <Lightbulb /> 힌트와 예시 코드 보기
                  </summary>
                  <pre>{rule.code}</pre>
                  {editable &&
                    !edit &&
                    exerciseState?.ready &&
                    verdict &&
                    !verdict.ok &&
                    exercise(source, rule, true).edit && (
                      <button
                        className="courseBack"
                        onClick={() => editRule(true, exercise(source, rule, true).edit)}
                      >
                        이 함수만 프리셋으로 다시 쓰기
                      </button>
                    )}
                  {edit && editable && (
                    <button className="courseBack insertExample" onClick={() => editRule(true)}>
                      코드에 넣기
                    </button>
                  )}
                </details>
              </>
            )}
            {assetStep && (
              <>
                <div className="labBrief">
                  <h3>{workshop.assets[assetIndex]}</h3>
                  <p>
                    {id === 'pulse' && assetIndex === 2
                      ? '8프레임을 적용하세요. 게임에서는 한 박에 모든 프레임이 한 번 재생돼요. 음악 BPM을 바꾸면 표시등과 노트가 함께 빨라지거나 느려져요.'
                      : assetTasks[assetIndex]}
                  </p>
                  {id === 'coast' && assetIndex === 6 && (
                    <p>도입부는 한 번만 나오고 그 뒤부터 반복돼요. 처음부터 듣기와 반복 듣기를 비교하세요.</p>
                  )}
                  <p>
                    추천 <strong>프리셋 적용</strong>만으로도 진행할 수 있어요. 직접 편집할 때는 파일 경로를
                    유지하세요.
                  </p>
                </div>
                {assets.map(({ entry, ready, label, path, message }, i) =>
                  i !== assetIndex ? null : (
                    <div key={path} className="labBrief">
                      <code>{path}</code>
                      <button className="courseBack" disabled={!entry} onClick={() => entry && open(entry)}>
                        {ready && <Check />}
                        {label} 편집
                      </button>
                      <p role="status" className={ready ? 'passed' : ''}>
                        {message}
                      </p>
                    </div>
                  ),
                )}
                {id === 'pulse' && assetIndex === 6 && (
                  <p>음악의 반복 범위를 0~4박으로 유지하면 BPM에 맞춰 노트가 움직여요.</p>
                )}
                {linkedFile && linkedLine > 0 && (
                  <button className="courseBack" onClick={() => open(linkedFile, linkedLine)}>
                    연결 코드 보기 · {linkedFile.path} {linkedLine}행
                  </button>
                )}
                <button className="courseBack" onClick={run}>
                  <Play />
                  적용한 게임 실행
                </button>
              </>
            )}
            {(qaStep || publishing) &&
              !assetsReady &&
              assets.map((a, i) =>
                a.ready ? null : (
                  <button
                    className="courseBack"
                    key={a.path}
                    onClick={() => {
                      if (a.entry) open(a.entry)
                      setReview(i + genreAssetStart)
                    }}
                  >
                    {a.label} · {a.message}
                  </button>
                ),
              )}
            {(qaStep || publishing) && review === undefined && (
              <div className="releaseShots">
                <h3>상점용 플레이 화면 · {images.length} / 3</h3>
                <p>
                  게임에서 원하는 장면을 띄우고 촬영하세요. 이번 작업 중에만 보관하며 코드를 고치거나 에셋이
                  바뀌면 비워져요.
                </p>
                <div>
                  {images.map(({ url }, i) => (
                    <button
                      key={i}
                      title="이 화면 제외"
                      aria-label={'화면 ' + (i + 1) + ' 제외'}
                      onClick={() => setShots({ files: p.files, images: images.filter((_, j) => j !== i) })}
                    >
                      <img src={url} alt="" />
                      <X />
                    </button>
                  ))}
                </div>
                <button disabled={!running || images.length >= 3} className="courseBack" onClick={capture}>
                  현재 화면을 ZIP에 추가
                </button>
                {error && qaStep && <p role="alert">{error}</p>}
              </div>
            )}
            {qaStep && (
              <div className="labBrief">
                <details className="courseWhy">
                  <summary>라운드에 내 콘텐츠 넣기</summary>
                  <p>{genreTuning[id]}</p>
                  {rules && (
                    <button className="courseBack" onClick={() => open(rules)}>
                      rules.lua 열기
                    </button>
                  )}
                </details>
                <h3>플레이할 상황</h3>
                <ol>
                  {spec.play.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ol>
                {verdict?.ok && review === undefined && (
                  <fieldset className="releaseChecks">
                    <legend>이번 실행에서 확인한 항목</legend>
                    {items.map((item) => (
                      <label key={item}>
                        <input
                          type="checkbox"
                          checked={checkedQA.includes(item)}
                          onChange={(event) =>
                            candidate &&
                            setQA({
                              run: candidate,
                              checks: event.target.checked
                                ? [...checkedQA, item]
                                : checkedQA.filter((value) => value !== item),
                            })
                          }
                        />
                        {item}
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
            )}
            {publishing && review === undefined && (
              <>
                <p>
                  실행용 .love, 웹 배포본, 조작 안내, 에셋 출처, 상점 소개문과 커버를 한 ZIP으로 받아요. 판매
                  전에 배포본을 대상 기기에서 열고 실제 플레이 화면을 상점에 추가하세요.
                </p>
                <button
                  className="courseBack"
                  onClick={() =>
                    setRelease({
                      ...draftFor({ ...p, genreCourse: { ...p.genreCourse!, release: undefined } }, id),
                      creator: release.creator || '인디 스튜디오',
                    })
                  }
                >
                  상점 정보 프리셋 적용
                </button>
                <p>제작자 예시를 본인 이름이나 활동명으로 바꾸고 실제 이용 조건을 확인하세요.</p>
                <form
                  className="genreRelease"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void exportRelease()
                  }}
                >
                  <label>
                    판매용 제목
                    <input
                      value={release.title}
                      maxLength={60}
                      onChange={(event) => setRelease({ ...release, title: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    제작자
                    <input
                      value={release.creator}
                      maxLength={60}
                      onChange={(event) => setRelease({ ...release, creator: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    버전
                    <input
                      value={release.version}
                      maxLength={24}
                      pattern="[0-9]+\.[0-9]+\.[0-9]+"
                      onChange={(event) => setRelease({ ...release, version: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    상점 소개
                    <textarea
                      rows={3}
                      value={release.description}
                      maxLength={600}
                      onChange={(event) => setRelease({ ...release, description: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    에셋 출처·이용 조건
                    <textarea
                      rows={3}
                      value={release.credits}
                      maxLength={800}
                      onChange={(event) => setRelease({ ...release, credits: event.target.value })}
                      required
                    />
                  </label>
                  <label className="rights">
                    <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} />웹
                    배포용 web.zip 포함 · HTTPS 호스팅
                  </label>
                  <label className="rights">
                    <input
                      type="checkbox"
                      checked={rights}
                      onChange={(event) => setRights(event.target.checked)}
                    />{' '}
                    배포에 사용할 에셋의 이용 조건을 확인했어요.
                  </label>
                  {error && (
                    <p className="warning" role="alert">
                      {error}
                    </p>
                  )}
                  <button
                    className="primary"
                    disabled={!verdict?.ok || !assetsReady || !rights || !validRelease(release) || busy}
                    type="submit"
                  >
                    {busy ? '패키지 만드는 중…' : '출시 패키지 다운로드'}
                  </button>
                </form>
              </>
            )}
            {review !== undefined ? (
              <button className="courseBack" onClick={() => setReview(undefined)}>
                현재 진도로 돌아가기
              </button>
            ) : (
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
                      const entry = assets[index + 1 - genreAssetStart]?.entry
                      if (entry) open(entry)
                    }}
                  >
                    확인했어요 · 다음 단계 <ArrowRight />
                  </button>
                ) : !assetStep && (!candidate || !verdict?.ok) ? (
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
