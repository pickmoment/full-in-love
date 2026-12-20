import './course.css'
import { MaximizeButton } from '../workspace/layout.tsx'
import { useEffect, useMemo, useState } from 'react'
import { StepNavigation, useCourseNavigation } from './step-navigation.tsx'
import type { Piece } from '../workspace/side-tools.ts'
import { ArrowRight, Check, FolderTree, List, Play, X, LocateFixed } from 'lucide-react'
import { assetLabIds, decode, type AssetLabId, type Entry } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from '../workspace/runtime.tsx'
import { assetLabs, assetPractice, practiceEntry } from './asset-labs.ts'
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
  register,
  restart,
  nextCourse,
  showMapTarget,
}: {
  session: Session
  preview: Preview
  visible: boolean
  editable: boolean
  open: (f: Entry, line?: number, keepGuide?: boolean) => void
  run: () => void
  showFiles: () => void
  close: () => void
  register: () => void
  restart: () => void
  showMapTarget: (target?: { entryId: string; piece: Piece }) => void
  nextCourse: (id: AssetLabId | 'breaker' | 'orbit') => void
}) {
  const p = session.project
  const lab = p.assetLab
  const completed = lab?.completed ?? p.assetCourse!
  const { title, steps, intro, outcome, challenge, topic, status, test } = assetPractice(p)
  const heading = lab ? '고급 에셋 편집 · ' + topic : '기본기 3부 · 에셋 편집'
  const next = lab ? assetLabIds[assetLabIds.indexOf(lab.id) + 1] : assetLabIds[0]
  const navigation = useCourseNavigation(completed, (i) => {
    const entry = practiceEntry(p, i)
    if (entry) open(entry, undefined, true)
  })
  const { index, reviewing, outline, setOutline, goTo } = navigation
  const step = steps[index]
  const asset = useMemo(() => (step?.path ? status(p, index) : undefined), [step, status, p, index])
  const target = step?.target
  useEffect(() => {
    if (target && !asset?.ready) return () => showMapTarget(undefined)
  }, [target, asset?.ready, showMapTarget])
  // Recheck every earlier edit before the run, including any later edits made in review.
  const missing = useMemo(
    () => (step && !step.path ? steps.findIndex((s, i) => s.path && !status(p, i).ready) : -1),
    [step, steps, status, p],
  )
  const current = preview.controller.current
  const failed = preview.logs
    .find((log) => log.run.runId === current?.runId)
    ?.rows.some((row) => row.kind === 'error')
  const candidate =
    visible &&
    editable &&
    !reviewing &&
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
      return verify(decode(main.data), test, p, (result) => setChecked({ run: candidate, result }))
  }, [candidate, main, p, test])
  const verdict = candidate && checked?.run === candidate ? checked.result : undefined
  function advance() {
    if (session.project !== p || !editable) return
    const progress = lab ? { assetLab: { ...lab, completed: index + 1 } } : { assetCourse: index + 1 }
    session.update({ ...p, ...progress, revision: p.revision + 1 })
    const file = practiceEntry(p, index + 1)
    if (file) open(file)
  }
  return (
    <aside className="tree course" hidden={!visible} aria-label={topic + ' 수업'}>
      <div className="bar">
        <button onClick={() => setOutline(!outline)} aria-expanded={outline}>
          <List /> 수업 목록
        </button>
        <button className="push" onClick={showFiles}>
          <FolderTree />
          파일
        </button>
        <MaximizeButton mode="tree" name="수업" />
        <button aria-label="수업 닫기" onClick={close}>
          <X />
        </button>
      </div>
      <StepNavigation
        navigation={navigation}
        restart={editable ? restart : undefined}
        total={steps.length}
        title={heading}
        titleAt={(i) => steps[i].title}
      />
      <div className="courseBody" key={String(index) + outline}>
        {outline ? (
          <>
            <h2>{title}</h2>
            {steps.map((item, i) => (
              <button
                className="courseRow"
                key={item.title}
                disabled={i > completed}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => goTo(i)}
              >
                <span>{i < completed ? <Check /> : i + 1}</span>
                {item.title}
              </button>
            ))}
          </>
        ) : !step ? (
          <>
            <button className="courseBack registerResult" onClick={register}>
              프로젝트로 등록 <ArrowRight />
            </button>
            <strong>{topic} 완료</strong>
            <h2>{title}</h2>
            <p>{outcome} 수업 목록에서 다시 편집하거나 내보내기로 게임과 백업을 보관하세요.</p>
            {challenge && (
              <details className="courseWhy">
                <summary>등록한 프로젝트에서 도전하기</summary>
                <p>{challenge}</p>
              </details>
            )}
            {!lab && (
              <button className="primary" onClick={() => nextCourse('orbit')}>
                기본기 4부 시작 <ArrowRight />
              </button>
            )}
            {next && (
              <button className={lab ? 'primary' : 'courseBack'} onClick={() => nextCourse(next)}>
                고급 에셋 편집 · {assetLabs[next].topic} 시작 <ArrowRight />
              </button>
            )}
            <button className={next ? 'courseBack' : 'primary'} onClick={() => nextCourse('breaker')}>
              1과정 · 성층권 반사대 시작 <ArrowRight />
            </button>
          </>
        ) : (
          <>
            {lab && <strong>{title}</strong>}
            <h2>{step.title}</h2>
            {index === 0 && <p>{intro}</p>}
            <div className="labBrief">
              {asset && <code>{asset.path}</code>}
              <p>{step.task}</p>
              {asset && (
                <button
                  className="courseBack"
                  disabled={!asset.entry}
                  onClick={() => asset.entry && open(asset.entry)}
                >
                  편집기 열기
                </button>
              )}
              {target && asset?.entry && !asset.ready && (
                <button
                  className="courseBack mapHintButton"
                  onClick={() => {
                    if (!asset.entry) return
                    open(asset.entry)
                    showMapTarget({ entryId: asset.entry.id, piece: { ...target } })
                  }}
                >
                  <LocateFixed /> 목표 위치 보기
                </button>
              )}
              {step.tip && <p>{step.tip}</p>}
              <p>
                <strong>확인할 결과</strong>
                {step.check}
              </p>
            </div>
            {(!reviewing || asset) && (
              <div className="courseCheck">
                {asset ? (
                  <p role="status" className={asset.ready ? 'passed' : ''}>
                    {asset.message}
                  </p>
                ) : missing >= 0 ? (
                  <button className="courseBack" onClick={() => goTo(missing)}>
                    {steps[missing].title} 확인하기
                  </button>
                ) : (
                  <p role="status" className={verdict?.ok ? 'passed' : ''}>
                    {failed
                      ? '콘솔에서 실행 오류를 확인하세요.'
                      : (verdict?.message ??
                        (candidate
                          ? '게임 동작을 검사하고 있어요…'
                          : '현재 게임을 실행해 결과를 검사하세요.'))}
                  </p>
                )}
                <button className="courseBack" onClick={run}>
                  <Play />
                  현재 게임 실행
                </button>
                {!reviewing && editable && (asset?.ready || verdict?.ok) && (
                  <button className="primary" onClick={advance}>
                    {asset ? '다음 · ' + steps[index + 1].title : topic + ' 마치기'}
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
