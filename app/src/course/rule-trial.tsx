import { useState } from 'react'
import { releaseDraft } from './genre-project.ts'
import { updateDraft } from '../project/release.ts'
import type { Project } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from '../workspace/runtime.tsx'

export function RuleTrial({
  session,
  preview,
  disabled,
}: {
  session: Session
  preview: Preview
  disabled: boolean
}) {
  const [base, set] = useState<Project>()
  const [input, plan] = useState('')
  const [reason, note] = useState('')
  const p = session.project
  const changes =
    base &&
    p.files.filter(
      (f) => f.owner !== 'generated' && !base.files.some((old) => old.id === f.id && old.data === f.data),
    )
  const draft = releaseDraft(p)
  const history = draft.issues.filter((i) => i.inputs.startsWith('규칙 비교 · '))
  const play = (candidate: Project) =>
    preview.request({ ...candidate, projectId: crypto.randomUUID(), files: [...candidate.files] })
  return (
    <details className="courseWhy ruleTrial">
      <summary>규칙 하나 바꿔 두 판 비교하기</summary>
      <p>
        지금 게임을 기준으로 잡고 규칙 하나만 바꾸세요. 두 판 모두 저장 기록이 없는 임시 실행이에요. 기준판은
        수업을 닫을 때 사라져요.
      </p>
      <label>
        두 판에서 시도할 조작
        <input
          value={input}
          maxLength={480}
          placeholder="예) 발판 끝을 한 발 지나서 점프"
          onChange={(e) => plan(e.target.value)}
        />
      </label>
      <button className="courseBack" disabled={disabled} onClick={() => set(p)}>
        {base ? '비교 기준 다시 설정' : '현재 게임을 기준으로'}
      </button>
      {base && (
        <>
          <p>
            기준 v{base.revision} → 현재 v{p.revision} · 변경한 원본 {changes?.length}개
          </p>
          <button className="courseBack" disabled={disabled} onClick={() => play(base)}>
            기준판 시험
          </button>
          <button className="courseBack" disabled={disabled} onClick={() => play(p)}>
            수정판 시험
          </button>
          <label>
            실패한 위치와 선택한 규칙, 그 이유
            <textarea value={reason} maxLength={600} onChange={(e) => note(e.target.value)} />
          </label>
          <button
            className="courseBack"
            disabled={disabled || !input.trim() || !reason.trim()}
            onClick={() => {
              const entry = {
                version: draft.version,
                inputs: '규칙 비교 · v' + base.revision + ' → v' + p.revision + ' · ' + input,
                result: reason,
              }
              session.update(updateDraft(p, { ...draft, issues: [...draft.issues, entry] }))
              note('')
            }}
          >
            비교 기록 남기기
          </button>
        </>
      )}
      {history.slice(-3).map((h, i) => (
        <p key={i}>
          {h.inputs}
          <br />
          {h.result}
        </p>
      ))}
    </details>
  )
}
