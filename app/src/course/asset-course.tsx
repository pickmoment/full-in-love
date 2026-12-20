import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, FolderTree, List, Play, X } from 'lucide-react'
import { decode, type Entry } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { assetSteps, assetTitle, assetStatus, assetTest } from './asset-practice.ts'
import { verify, type Verdict } from './verify.ts'
import type { Request } from '../runtime/controller.ts'

export function AssetCourse({
  session,
  preview,
  visible,
  editable,
  open,
  run,
  showFiles,
  close,
  nextCourse,
}: {
  session: Session
  preview: Preview
  visible: boolean
  editable: boolean
  open: (f: Entry) => void
  run: () => void
  showFiles: () => void
  close: () => void
  nextCourse: () => void
}) {
  const p = session.project
  const completed = p.assetCourse!
  const [review, setReview] = useState<number>()
  const [outline, setOutline] = useState(false)
  const index = review ?? completed
  const step = assetSteps[index]
  const assets = useMemo(() => assetSteps.slice(0, -1).map((s) => assetStatus(p, s.path)), [p])
  const asset = assets[index]
  const missing = assets.findIndex((a) => !a.ready)
  const current = preview.controller.current
  const failed = preview.logs
    .find((log) => log.run.runId === current?.runId)
    ?.rows.some((row) => row.kind === 'error')
  const candidate =
    visible &&
    editable &&
    !asset &&
    step &&
    !failed &&
    missing < 0 &&
    preview.controller.state === 'Running' &&
    current?.snapshot === p
      ? current
      : undefined
  const main = p.files.find((f) => f.path === 'main.lua')
  const [checked, setChecked] = useState<{ run: Request; result: Verdict }>()
  useEffect(() => {
    if (candidate && main)
      return verify(decode(main.data), assetTest, p, (result) => setChecked({ run: candidate, result }))
  }, [candidate, main, p])
  const verdict = candidate && checked?.run === candidate ? checked.result : undefined
  function advance() {
    if (session.project !== p || !editable) return
    session.update({ ...p, revision: p.revision + 1, assetCourse: index + 1 })
    const file = assets[index + 1]?.entry
    if (file) open(file)
  }
  return (
    <aside className="tree course" hidden={!visible} aria-label="기본기 3부 수업">
      <div className="bar">
        <button onClick={() => setOutline(!outline)} aria-expanded={outline}>
          <List /> 수업 목록
        </button>
        <button className="push" onClick={showFiles}>
          <FolderTree />
          파일
        </button>
        <button aria-label="수업 닫기" onClick={close}>
          <X />
        </button>
      </div>
      <div className="courseBody" key={String(index) + outline}>
        {outline ? (
          <>
            <h2>{assetTitle}</h2>
            {assetSteps.map((item, i) => (
              <button
                className="courseRow"
                key={item.title}
                disabled={i > completed}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => {
                  setReview(i === completed ? undefined : i)
                  setOutline(false)
                  const entry = assets[i]?.entry
                  if (entry) open(entry)
                }}
              >
                <span>{i < completed ? <Check /> : i + 1}</span>
                {item.title}
              </button>
            ))}
          </>
        ) : !step ? (
          <>
            <strong>기본기 3부 완료</strong>
            <h2>{assetTitle}</h2>
            <p>
              다섯 에셋을 하나의 게임에 연결했어요. 수업 목록에서 다시 편집하거나 내보내기로 게임과 백업을
              보관하세요.
            </p>
            <button className="primary" onClick={nextCourse}>
              1과정 · 성층권 반사대 시작 <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <div className="courseCount">
              기본기 3부 · 에셋 편집 · {index + 1} / {assetSteps.length}
            </div>
            <div className="courseTrack" aria-hidden>
              {assetSteps.map((s, i) => (
                <i key={s.title} className={i < completed ? 'done' : i === index ? 'now' : ''} />
              ))}
            </div>
            <h2>{step.title}</h2>
            {index === 0 && (
              <p>
                탐사차가 모은 표본으로 채집 게임을 만들어요. 에셋은 게임이 불러오는 그림과 소리예요. 원본을
                고치면 아래 경로의 게임 파일도 바뀌어요.
              </p>
            )}
            <div className="labBrief">
              {asset && <code>{asset.path}</code>}
              <p>{step.task}</p>
              {asset && (
                <>
                  <button
                    className="courseBack"
                    disabled={!asset.entry}
                    onClick={() => asset.entry && open(asset.entry)}
                  >
                    편집기 열기
                  </button>
                  <p>
                    상단의 <strong>프리셋 적용</strong>으로 시작하세요.{' '}
                    {index === 0
                      ? '내 그림이 있다면 이미지 픽셀화에서 긴 변을 32px로 맞춰 보세요.'
                      : index === 1
                        ? '크기 조절에서 너비를 바꾸면 모든 프레임이 같은 비율로 바뀌어요.'
                        : '직접 편집해도 돼요.'}
                  </p>
                </>
              )}
              <p>
                <strong>확인할 결과</strong>
                {step.check}
              </p>
            </div>
            {review !== undefined ? (
              <button className="courseBack" onClick={() => setReview(undefined)}>
                현재 진도로 돌아가기
              </button>
            ) : (
              <div className="courseCheck">
                {asset ? (
                  <p role="status" className={asset.ready ? 'passed' : ''}>
                    {asset.message}
                  </p>
                ) : missing >= 0 ? (
                  <button className="courseBack" onClick={() => setReview(missing)}>
                    {assetSteps[missing].title} 확인하기
                  </button>
                ) : (
                  <p role="status" className={verdict?.ok ? 'passed' : ''}>
                    {failed
                      ? '콘솔에서 실행 오류를 확인하세요.'
                      : (verdict?.message ??
                        (candidate
                          ? '채집과 재시작을 검사하고 있어요…'
                          : '현재 게임을 실행해 결과를 검사하세요.'))}
                  </p>
                )}
                <button className="courseBack" onClick={run}>
                  <Play />
                  현재 게임 실행
                </button>
                {editable && (asset?.ready || verdict?.ok) && (
                  <button className="primary" onClick={advance}>
                    {asset ? '다음 · ' + assetSteps[index + 1].title : '기본기 3부 마치기'}
                    <ArrowRight />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  )
}
