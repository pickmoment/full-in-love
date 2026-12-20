import { useState } from 'react'
import { Conflict, read, write, type Head } from '../storage/database.ts'
import { Session } from '../storage/session.ts'
import { Modal } from '../workspace/panels.tsx'
import { projectFromResult } from './progress.ts'

export function RegisterProject({
  title,
  source,
  enter,
  close,
}: {
  title: string
  source: () => Promise<Head>
  enter: (session: Session) => void
  close: () => void
}) {
  const [name, setName] = useState(title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function register() {
    if (busy || !name.trim()) return
    setBusy(true)
    try {
      const selected = await source()
      const { head, project } = await read(selected.projectId)
      if (head.headId !== selected.headId) throw new Conflict('완성작이 변경됐어요. 다시 열어 확인하세요.')
      const copy = projectFromResult(project, name)
      enter(new Session(copy, await write(copy)))
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }
  return (
    <Modal labelledBy="register-title" close={() => !busy && close()}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void register()
        }}
      >
        <h2 id="register-title">프로젝트로 등록</h2>
        <p>
          완성작의 코드와 에셋을 새 프로젝트에 복사해요. 이후에 수정해도 학습 기록과 완성작은 그대로 남아요.
        </p>
        <label>
          프로젝트 이름
          <input autoFocus value={name} disabled={busy} onChange={(event) => setName(event.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" disabled={busy} onClick={close}>
            취소
          </button>
          <button className="primary" disabled={busy || !name.trim()}>
            {busy ? '등록 중…' : '등록하고 열기'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
