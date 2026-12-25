import './release-panel.css'
import { useEffect, useMemo, useState } from 'react'
import { releaseChanges } from '../build/release-lua.ts'
import { genreRelease, releaseDraft } from '../course/genre-project.ts'
import { releaseChecks } from '../course/missions.ts'
import { validRelease } from '../project/manifest.ts'
import {
  extension,
  releaseMediaRoot,
  target,
  type AssetRights,
  type Entry,
  type Project,
  type ReleaseDraft,
} from '../project/model.ts'
import {
  addMedia,
  adoptReleaseId,
  isStoreImage,
  rightsReview,
  setMedia,
  updateDraft,
} from '../project/release.ts'
import type { Session } from '../storage/session.ts'
import type { Preview } from './runtime.tsx'

const checks = [
  ...releaseChecks.flat(),
  '처음 보는 사람이 설명 없이 시작하고 실패한 뒤 재도전했다.',
  '작은 화면에서 버튼과 글자를 확인했다.',
  '저장 후 종료·재실행하고, 저장이 안 될 때 안내를 확인했다.',
  '패치는 기존 기록을 이어 읽고 신작은 새 기록으로 시작한다.',
  '대상 기기에서 압축을 푼 최종본을 시험했다. 웹은 같은 HTTPS 출처에서 확인했다.',
]
function ImagePreview({ entry }: { entry?: Entry }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!entry) return
    const src = URL.createObjectURL(new Blob([entry.data], { type: 'image/png' }))
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [entry])
  return entry ? (
    <img src={url || undefined} alt={entry.path.split('/').at(-1)} />
  ) : (
    <span className="warning">파일 누락</span>
  )
}
function sameGame(a: Project, b: Project) {
  const content = (p: Project) => p.files.filter((f) => !f.path.startsWith(releaseMediaRoot))
  const current = content(a),
    previous = content(b)
  return (
    a.projectId === b.projectId &&
    current.length === previous.length &&
    current.every((f, i) => f === previous[i])
  )
}

export default function ReleasePanel({
  session,
  preview,
  compact = false,
}: {
  session: Session
  preview: Preview
  compact?: boolean
}) {
  const p = session.project
  const d = releaseDraft(p)
  const [web, setWeb] = useState(true)
  const [windows, setWindows] = useState(false)
  const [runtime, setRuntime] = useState<File>()
  const [rights, setRights] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [manual, setManual] = useState<ReturnType<typeof releaseChanges>>()
  const [previous, setPrevious] = useState('')
  const [inputs, setInputs] = useState('')
  const [result, setResult] = useState('')
  const [newId, setNewId] = useState(false)
  const releaseId = p.releaseId ?? p.projectId
  const current = preview.controller.current
  const running =
    preview.controller.state === 'Running' &&
    current &&
    sameGame(p, current.snapshot) &&
    !preview.logs.find((log) => log.run.runId === current.runId)?.rows.some((row) => row.kind === 'error')
  const plan = useMemo(() => releaseChanges(p, d), [p.files, releaseId, d.title, d.version, d.creator])
  const instructions = plan.flatMap((c) => (c.manual ? [c.manual] : [])).join('\n')
  const images = p.files.filter(isStoreImage)
  const hasHero = images.some((f) => f.path === 'assets/hero.png')
  const cover = images.find((f) => f.id === d.coverId)
  const review = rightsReview(p, d)
  const pending = review.filter((r) => !r.verified)
  const tests = [...new Set([...checks, d.trial.trim()].filter(Boolean))]
  const remaining = tests.filter((name) => !d.checks.includes(name))
  function commit(next: Project) {
    if (session.project !== p) throw Error('편집본이 바뀌었습니다. 다시 시도하세요.')
    setError('')
    session.update(next)
  }
  function save(patch: Partial<ReleaseDraft>) {
    commit(updateDraft(p, { ...d, ...patch }))
  }
  function changeIdentity(value: string) {
    try {
      commit(adoptReleaseId(p, value))
      setPrevious('')
      setNewId(false)
      setManual(undefined)
    } catch (e) {
      setError(String(e))
    }
  }
  async function upload(input: HTMLInputElement, kind: 'cover' | 'screenshot') {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      commit(addMedia(p, d, bytes, kind, file.name))
      setRights(false)
    } catch (e) {
      setError(String(e))
    }
  }
  function capture() {
    const source = preview.screen?.querySelector('canvas')
    if (!source || !running) return
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = Math.round((1280 * source.height) / source.width)
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
      const bytes = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0))
      commit(addMedia(p, d, bytes, 'screenshot'))
    } catch (e) {
      setError('화면을 캡처하지 못했습니다. ' + String(e))
    }
  }
  async function download() {
    setBusy(true)
    setError('')
    try {
      if (windows && (!runtime || runtime.size > 8 * 1024 * 1024))
        throw Error('공식 love-11.5-win64.zip 원본을 선택하세요.')
      const archive = windows && runtime ? new Uint8Array(await runtime.arrayBuffer()) : undefined
      const pkg = await genreRelease(p, d, web, undefined, manual === plan, archive)
      if (session.project !== p) throw Error('편집본이 바뀌었습니다. 최신 버전을 다시 내려받으세요.')
      const link = document.createElement('a')
      const url = URL.createObjectURL(new Blob([pkg.bytes], { type: 'application/zip' }))
      link.href = url
      link.download = pkg.filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={'releasePanel' + (compact ? ' compact' : '')}>
      {!compact && <h2>출시 패키지</h2>}
      <p>상점 정보와 선택한 그림은 편집용 백업에도 저장돼요. 출시 ZIP에는 게임과 상점 자료만 들어가요.</p>
      <details>
        <summary>업데이트와 신작 · 출시 ID</summary>
        <p>
          현재 출시 ID <code>{releaseId}</code>
        </p>
        <p>
          백업을 복원하면 이 ID를 유지합니다. 구매자 기록을 이어 읽으려면 웹은 같은 출처와 브라우저,
          데스크톱은 같은 사용자 환경에서 업데이트하세요.
        </p>
        <label>
          이전 출시본 ID
          <input
            value={previous}
            placeholder="data-game 또는 t.identity 값"
            onChange={(e) => setPrevious(e.target.value)}
          />
        </label>
        <p>
          기존 RELEASE.txt나 웹 index.html의 data-game, .love 속 conf.lua의 t.identity 값에서 따옴표를 빼고
          입력하세요. 같은 ID를 쓰면 저장 위치를 공유해요.
        </p>
        <button disabled={!previous.trim()} onClick={() => changeIdentity(previous)}>
          이전 출시 ID 이어받기
        </button>
        {newId ? (
          <>
            <p>
              현재 편집본의 출시 ID를 바꾸면 이전 기록을 읽지 않아요. 원작 업데이트가 필요하면 먼저 편집
              백업을 복원해 사본을 만드세요.
            </p>
            <button onClick={() => changeIdentity(crypto.randomUUID())}>새 출시 ID 발급</button>{' '}
            <button onClick={() => setNewId(false)}>취소</button>
          </>
        ) : (
          <button onClick={() => setNewId(true)}>신작으로 분리</button>
        )}
      </details>
      <div className="releaseColumns">
        <section>
          <h3>상점 정보</h3>
          {(p.genreCourse || p.masterCourse) && (
            <button
              onClick={() => {
                const preset = releaseDraft(p, true)
                save({
                  title: preset.title,
                  creator: d.creator || '인디 스튜디오',
                  description: preset.description,
                  credits: preset.credits,
                  controls: preset.controls,
                })
              }}
            >
              상점 정보 프리셋 적용
            </button>
          )}
          <label>
            판매용 제목
            <input value={d.title} maxLength={60} onChange={(e) => save({ title: e.target.value })} />
          </label>
          <label>
            제작자
            <input value={d.creator} maxLength={60} onChange={(e) => save({ creator: e.target.value })} />
          </label>
          <label>
            버전
            <input
              value={d.version}
              placeholder="1.0.0"
              maxLength={24}
              onChange={(e) => save({ version: e.target.value })}
            />
          </label>
          <label>
            상점 소개
            <textarea
              rows={3}
              maxLength={600}
              value={d.description}
              onChange={(e) => save({ description: e.target.value })}
            />
          </label>
          <label>
            조작법
            <textarea
              rows={3}
              maxLength={1200}
              value={d.controls}
              onChange={(e) => save({ controls: e.target.value })}
            />
          </label>
          <label>
            에셋 출처·이용 조건
            <textarea
              rows={3}
              maxLength={800}
              value={d.credits}
              onChange={(e) => save({ credits: e.target.value })}
            />
          </label>
        </section>
        <section>
          <h3>상점 커버</h3>
          <label>
            프로젝트 그림
            <select value={d.coverId} onChange={(e) => commit(setMedia(p, d, e.target.value, d.screenshots))}>
              <option value="">{hasHero ? '주인공으로 자동 생성' : '첫 플레이 화면 사용'}</option>
              {d.coverId && !cover && <option value={d.coverId}>파일 누락</option>}
              {images.map((f) => (
                <option value={f.id} key={f.id}>
                  {f.path.startsWith(releaseMediaRoot)
                    ? '상점 · ' +
                      (d.screenshots.indexOf(f.id) + 1 || '커버') +
                      ' · ' +
                      f.path.split('/').at(-1)
                    : f.path}
                </option>
              ))}
            </select>
          </label>
          {cover && <ImagePreview entry={cover} />}
          <label>
            커버 PNG 가져오기
            <input type="file" accept="image/png" onChange={(e) => void upload(e.target, 'cover')} />
          </label>
          <h3>상점용 플레이 화면 · {d.screenshots.length} / 3</h3>
          <p>촬영하려면 편집기에서 최신 게임을 실행하세요. 수정 후에는 장면이 최신인지 다시 확인하세요.</p>
          <div className="releaseGallery">
            {d.screenshots.map((id, i) => (
              <button
                key={id}
                aria-label={'화면 ' + (i + 1) + ' 제외'}
                onClick={() =>
                  commit(
                    setMedia(
                      p,
                      d,
                      d.coverId,
                      d.screenshots.filter((s) => s !== id),
                    ),
                  )
                }
              >
                <ImagePreview entry={images.find((f) => f.id === id)} />
                제외
              </button>
            ))}
          </div>
          <button disabled={!running || d.screenshots.length >= 3} onClick={capture}>
            현재 화면을 ZIP에 추가
          </button>
          <label>
            플레이 화면 PNG 가져오기
            <input
              type="file"
              accept="image/png"
              disabled={d.screenshots.length >= 3}
              onChange={(e) => void upload(e.target, 'screenshot')}
            />
          </label>
        </section>
      </div>
      <details>
        <summary>파일별 출처 검토 · 미확인 {pending.length}개</summary>
        <p>
          가져온 파일과 기존 미디어를 확인하세요. 확인된 정보는 CREDITS.txt에, 연결한 고지 원문은 출시 ZIP에
          포함됩니다. 상업 이용과 재배포가 허용되는지 원문과 대조하세요.
        </p>
        {pending.length > 0 && <p className="warning">미확인 · {pending.map((r) => r.label).join(', ')}</p>}
        {review.map(({ entry, label, rights: r, notice, verified }) => {
          function edit(patch: Partial<AssetRights>) {
            setRights(false)
            save({
              rights: [
                ...d.rights.filter((a) => a.fileId !== entry.id),
                { ...r, confirmed: false, ...patch },
              ],
            })
          }
          return (
            <details key={entry.id}>
              <summary>
                {verified ? '확인' : '미확인'} · {label}
              </summary>
              <label>
                원작자
                <input maxLength={120} value={r.author} onChange={(e) => edit({ author: e.target.value })} />
              </label>
              <label>
                출처 또는 링크
                <input maxLength={600} value={r.source} onChange={(e) => edit({ source: e.target.value })} />
              </label>
              <label>
                상업 이용 조건
                <input
                  maxLength={300}
                  value={r.commercial}
                  onChange={(e) => edit({ commercial: e.target.value })}
                />
              </label>
              <label>
                재배포 조건
                <input
                  maxLength={300}
                  value={r.redistribution}
                  onChange={(e) => edit({ redistribution: e.target.value })}
                />
              </label>
              <label>
                고지 파일
                <select value={r.noticeId} onChange={(e) => edit({ noticeId: e.target.value })}>
                  <option value="">별도 고지 없음</option>
                  {r.noticeId && !notice && <option value={r.noticeId}>파일 누락</option>}
                  {p.files
                    .filter((f) => f.owner !== 'source' && extension(f.path) === 'txt')
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.path}
                      </option>
                    ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={r.confirmed}
                  disabled={
                    !r.author.trim() ||
                    !r.source.trim() ||
                    !r.commercial.trim() ||
                    !r.redistribution.trim() ||
                    (!!r.noticeId && !notice)
                  }
                  onChange={(e) => edit({ confirmed: e.target.checked })}
                />
                이 조건으로 배포할 수 있어요.
              </label>
            </details>
          )
        })}
        <p>
          기본 고지 ·{' '}
          {[...new Set([...p.licenses, ...p.packages.map((pkg) => pkg.license)])].join(', ') || '없음'}
        </p>
        {web && (
          <p>
            웹 실행기 고지 · runner 안의 fflate.LICENSE, runtime/love.LICENSE와 runtime/love.js.LICENSE를
            포함합니다. 추가 고지가 필요한지 배포 전에 검토하세요.
          </p>
        )}
      </details>
      <details>
        <summary>
          플레이 시험 · {d.version} · 남은 항목 {remaining.length}개
        </summary>
        <p>
          처음 보는 사람에게 안내 없이 맡겨 보세요. 해당하지 않는 항목은 작품별 시험에 이유를 적고 확인하세요.
          버전이나 출시 ID를 바꾸면 확인 표시가 초기화됩니다.
        </p>
        <label>
          작품별 시험
          <textarea
            value={d.trial}
            maxLength={600}
            placeholder="예) 첫 보스를 물리치고 저장한 뒤 두 번째 방에서 이어하기"
            onChange={(e) =>
              save({ trial: e.target.value, checks: d.checks.filter((t) => t !== d.trial.trim()) })
            }
          />
        </label>
        {tests.map((t, i) => (
          <label className="check" key={i}>
            <input
              type="checkbox"
              checked={d.checks.includes(t)}
              onChange={(e) =>
                save({ checks: e.target.checked ? [...d.checks, t] : d.checks.filter((v) => v !== t) })
              }
            />
            {t}
          </label>
        ))}
        <h3>문제 기록 · 편집용 백업에만 보관</h3>
        <label>
          기기와 재현 입력
          <textarea value={inputs} maxLength={600} onChange={(e) => setInputs(e.target.value)} />
        </label>
        <label>
          발생한 문제와 재시험 결과
          <textarea value={result} maxLength={600} onChange={(e) => setResult(e.target.value)} />
        </label>
        <button
          disabled={!inputs.trim() || !result.trim() || !d.version}
          onClick={() => {
            save({ issues: [...d.issues, { version: d.version, inputs, result }] })
            setInputs('')
            setResult('')
          }}
        >
          이 버전에 기록
        </button>
        {d.issues.map((issue, i) => (
          <p key={i}>
            {issue.version} · {issue.inputs} → {issue.result}{' '}
            <button onClick={() => save({ issues: d.issues.filter((_, j) => i !== j) })}>기록 삭제</button>
          </p>
        ))}
      </details>
      <details>
        <summary>출시본 Lua 변경 미리보기 · {plan.map((c) => c.path).join(', ')}</summary>
        <p>원본은 편집기에 남아요. 데스크톱 저장 위치, 제목과 작품 정보를 확인하세요.</p>
        {plan.map((c) => (
          <section key={c.path}>
            <h3>{c.path}</h3>
            <div className="releaseColumns">
              <div>
                원본<pre>{c.before || '파일 없음'}</pre>
              </div>
              <div>
                출시본<pre>{c.after}</pre>
              </div>
            </div>
          </section>
        ))}
      </details>
      {instructions && (
        <>
          <p className="warning" role="alert">
            {instructions}
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={manual === plan}
              onChange={(e) => setManual(e.target.checked ? plan : undefined)}
            />
            수동 설정과 저장 위치를 확인했습니다. 안내한 파일은 원본 그대로 포함합니다.
          </label>
        </>
      )}
      <p>
        .love에는 LÖVE {target.loveVersion} 실행기가 필요합니다. 상점 제출 전 대상 기기에서 직접 시험하세요.
      </p>
      <label className="check">
        <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} />웹 배포용 web.zip
        포함 · HTTPS 호스팅
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={windows}
          onChange={(e) => {
            setWindows(e.target.checked)
            setRuntime(undefined)
            setError('')
          }}
        />
        Windows x64용 windows.zip 포함 · 실행기 설치 없이 플레이
      </label>
      {windows && (
        <section>
          <p>
            <a
              href="https://github.com/love2d/love/releases/download/11.5/love-11.5-win64.zip"
              target="_blank"
              rel="noreferrer"
            >
              공식 love-11.5-win64.zip 받기
            </a>{' '}
            · 압축을 풀지 않고 선택하세요. 이 파일은 프로젝트에 저장하지 않습니다.
          </p>
          <label>
            Windows 실행기 ZIP
            <input
              type="file"
              accept=".zip"
              onChange={(e) => {
                setRuntime(e.target.files?.[0])
                setError('')
              }}
            />
          </label>
          <p>모든 파일을 함께 배포하세요. 코드 서명과 설치 프로그램은 포함하지 않습니다.</p>
        </section>
      )}
      {(pending.length > 0 || remaining.length > 0) && (
        <p className="warning">
          출처 {pending.length}개와 플레이 시험 {remaining.length}개가 남았어요. 검토가 끝날 때까지 내려받은
          파일은 시험용으로만 사용하세요.
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
        배포에 사용할 에셋의 이용 조건을 확인했어요.
      </label>
      {(!validRelease(d) || !d.controls.trim()) && (
        <p>상점 정보 여섯 항목을 모두 입력하세요. 버전은 1.0.0 형식입니다.</p>
      )}
      {!d.coverId && !hasHero && !d.screenshots.length && <p>커버 또는 플레이 화면 PNG를 추가하세요.</p>}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <button
        className="primary"
        disabled={
          busy ||
          !rights ||
          (windows && !runtime) ||
          !validRelease(d) ||
          !d.controls.trim() ||
          (!!instructions && manual !== plan) ||
          (!cover && !hasHero && !d.screenshots.length)
        }
        onClick={() => void download()}
      >
        {busy ? '패키지 만드는 중…' : '출시 패키지 다운로드'}
      </button>
    </div>
  )
}
