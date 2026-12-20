import { useEffect, useRef, useState } from 'react'
import { Editors } from '../editor/code.ts'
import { installPackage, planPackage, type InstallPlan } from '../packages/install.ts'
import { decode, extension, target, type Entry, type Project } from '../project/model.ts'
import { anim8, readStatic, recipes, staticURL, type Recipe, type Variant } from '../recipes/catalog.ts'
import {
  matchesResource,
  proposeRecipe,
  resourceSlots,
  verifyResource,
  type RecipeProposal,
} from '../recipes/merge.ts'

export class Example {
  recipe: Recipe
  variant: Variant
  project: Project
  original: Project
  active: string
  editors: Editors
  notify: () => void

  constructor(recipe: Recipe, variant: Variant, p: Project, notify: () => void) {
    this.recipe = recipe
    this.variant = variant
    this.project = this.original = p
    this.active = p.files.find((item) => item.path === 'main.lua')!.id
    this.notify = notify
    this.editors = new Editors(this)
  }

  update(p: Project) {
    this.project = p
    this.notify()
  }

  get edited() {
    return this.project.files.some(
      (f, i) =>
        f.data !== this.original.files[i]?.data && decode(f.data) !== decode(this.original.files[i].data),
    )
  }

  body(p = this.project) {
    return decode(p.files.find((f) => f.path === 'main.lua')!.data)
  }

  async copy() {
    const docs = this.project.files.filter((f) => f.owner === 'user' && extension(f.path) === 'lua')
    await navigator.clipboard.writeText(docs.map((f) => '-- ' + f.path + '\n' + decode(f.data)).join('\n\n'))
  }
}

function edits(recipe: Recipe) {
  return recipe.edits
    .map(({ symbol, initial, suggested }) => symbol + ' ' + initial + ' → ' + suggested)
    .join(' · ')
}

export function RecipeList({
  open,
  loading,
  error,
}: {
  open: (r: Recipe) => void
  loading?: string
  error?: string
}) {
  return (
    <>
      <h2>레시피</h2>
      {error && (
        <p role="alert" className="error">
          {error} · 같은 예제를 다시 열어 재시도하세요.
        </p>
      )}
      <div className="recipeList">
        {recipes.map((r) => (
          <article key={r.id}>
            <h3>{r.title}</h3>
            <p>{r.instructions}</p>
            <code>{edits(r)}</code>
            <p className="muted">
              기본 API{r.package && ' · ' + r.package.spec.name + ' ' + r.package.spec.version}
            </p>
            <button disabled={loading === r.id} onClick={() => open(r)}>
              {loading === r.id ? '파일 확인 중…' : r.title + ' 예제 열기'}
            </button>
          </article>
        ))}
      </div>
    </>
  )
}

export function ExampleBar({
  example,
  change,
  close,
  reset,
  use,
  exportExample,
  help,
  jump,
}: {
  example: Example
  change: (variant: Variant) => void
  close: () => void
  reset: () => void
  use: () => void
  exportExample: () => void
  help: (key: string) => void
  jump: () => void
}) {
  const { recipe, variant } = example
  return (
    <div className="exampleBar">
      <div className="exampleActions">
        <strong>{example.project.name}</strong>
        {recipe.package && (
          <select aria-label="예제 변형" value={variant} onChange={(e) => change(e.target.value as Variant)}>
            <option value="basic">기본 API</option>
            <option value="package">
              {recipe.package.spec.name} {recipe.package.spec.version}
            </option>
          </select>
        )}
        <button onClick={reset}>처음으로</button>
        <button onClick={use}>내 프로젝트에서 사용</button>
        <button onClick={exportExample}>예제 내보내기</button>
        <button onClick={close}>예제 닫기</button>
      </div>
      <p>{recipe.instructions}</p>
      <button className="exampleEdit" onClick={jump}>
        수정할 Lua 값 · {edits(recipe)}
      </button>
      <details>
        <summary>예상 결과와 API 도움말</summary>
        <p>기본값 · {recipe.expected.before}</p>
        <p>변경값 · {recipe.expected.after}</p>
        <div className="links">
          {[
            'love.conf',
            ...['load', 'update', 'draw', 'keypressed'].map((name) => 'love.' + name),
            ...recipe.help,
            ...(variant === 'package'
              ? ['anim8.newGrid', 'anim8.newAnimation', 'Animation:update', 'Animation:draw']
              : []),
          ].map((key) => (
            <button key={key} onClick={() => help(key)}>
              {key}
            </button>
          ))}
        </div>
      </details>
    </div>
  )
}

export function Packages({
  project,
  latest,
  commit,
  backup,
}: {
  project: Project
  latest: () => Project
  commit: (p: Project) => void
  backup: () => void
}) {
  const [plan, setPlan] = useState<InstallPlan>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => request.current?.abort(), [])
  function review() {
    setStatus('')
    setError('')
    try {
      setPlan(planPackage(latest(), [anim8], anim8))
    } catch (e) {
      setPlan(undefined)
      setError(String(e))
    }
  }
  async function install() {
    if (!plan || busy) return
    const snapshot = latest()
    const op = new AbortController()
    request.current = op
    setBusy(true)
    setError('')
    try {
      const changed = await installPackage(plan, snapshot, (f) => readStatic(f, op.signal))
      if (op.signal.aborted) return
      if (latest() !== snapshot) throw Error('프로젝트가 바뀌었습니다. 설치 내용을 다시 확인하세요.')
      if (changed !== snapshot) {
        commit(changed)
        setStatus('추가됨 · 상단에서 로컬 저장 상태를 확인하세요.')
      } else setStatus('이미 추가됨')
      setPlan(undefined)
    } catch (e) {
      if (!op.signal.aborted) {
        setError(String(e))
        setPlan(undefined)
      }
    } finally {
      if (!op.signal.aborted) setBusy(false)
    }
  }
  const installed = project.packages.find((p) => p.name === anim8.name)
  return (
    <>
      <h2>패키지</h2>
      <h3>
        {anim8.name} {anim8.version}
      </h3>
      <p>
        {anim8.licenseName} · 고정 커밋 <code>{anim8.commit}</code>
      </p>
      <p>걷기 애니메이션 · LÖVE {target.loveVersion} · 의존성 없음</p>
      <p>
        <code>require("{anim8.module}")</code>
      </p>
      <p className="links">
        <a href={anim8.url} target="_blank" rel="noreferrer">
          원본과 사용법
        </a>
        <a href={staticURL(anim8.files[anim8.license])} target="_blank" rel="noreferrer">
          MIT 라이선스 원문
        </a>
      </p>
      {installed && (
        <p>
          설치 목록 · {installed.name} {installed.version}
          {installed.url !== anim8.url || installed.version !== anim8.version ? ' · 검증 기록 없음' : ''}
        </p>
      )}
      {project.packages
        .filter((pkg) => pkg.name !== anim8.name)
        .map((pkg) => (
          <p key={pkg.name}>
            설치 목록 · {pkg.name} {pkg.version} · 검증 기록 없음
          </p>
        ))}
      <ul>
        {Object.entries(anim8.files).map(([path, f]) => (
          <li key={path}>
            <a href={staticURL(f)} download={path.split('/').at(-1)}>
              {path}
            </a>
          </li>
        ))}
      </ul>
      <details>
        <summary>직접 제거</summary>
        <p>
          현재 작업을 백업하고 설치 전 백업을 별도 프로젝트로 복원하세요. 이후 편집은 자동 병합되지 않습니다.
        </p>
        <p>
          외부 편집에서는 패키지 호출과 require를 정리한 뒤, 다른 코드가 쓰지 않는 위 파일만 제거하세요. 남은
          파일에 필요한 고지와 공유 의존성을 보존하고 LÖVE에서 다시 실행하세요.
        </p>
      </details>
      {plan && (
        <div className="packagePlan">
          <h3>설치 검토 · v{plan.snapshot.revision}</h3>
          {plan.packages.map(({ spec, installed }) => (
            <p key={spec.name}>
              {spec.name} {spec.version} · {installed ? '기존 파일 재사용' : '새 파일 추가'} ·{' '}
              {Object.keys(spec.files).join(', ')}
            </p>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      <div className="actions">
        <button onClick={backup}>현재 작업 백업</button>
        {plan ? (
          <button className="primary" disabled={busy} onClick={install}>
            {busy ? '파일 검증 중…' : '패키지 추가 확정'}
          </button>
        ) : (
          <button className="primary" onClick={review}>
            설치 검토
          </button>
        )}
      </div>
    </>
  )
}

type Review = {
  p: Project
  example: Project
  entry: Entry
  selection: object
  proposal: RecipeProposal
}
export function UseRecipe({
  project,
  target,
  example,
  editors,
  latest,
  apply,
  packages,
  returnToExample,
  basic,
}: {
  project: Project
  target?: Entry
  example: Example
  editors: Editors
  latest: () => Project
  apply: (entry: Entry) => void
  packages: () => void
  returnToExample: () => void
  basic: () => void
}) {
  const [chosen, choose] = useState<Record<string, string>>({})
  const [atCursor, setAtCursor] = useState(false)
  const [review, setReview] = useState<Review>()
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const [pending, setPending] = useState(false)
  const generation = useRef(0)
  useEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  const recipe = example.recipe
  const source = example.body()
  let slots: ReturnType<typeof resourceSlots>
  let issue = ''
  try {
    slots = resourceSlots(recipe, source)
  } catch (e) {
    slots = recipe.assets
    issue = String(e)
  }
  const isUserLua = target?.owner === 'user' && extension(target.path) === 'lua'
  const required = example.variant === 'package' ? recipe.package?.spec : undefined
  const hasPackage =
    !required ||
    project.packages.some(
      (p) => p.name === required.name && p.version === required.version && p.url === required.url,
    )
  const validSelection = (slot: (typeof slots)[number], p = project) =>
    p.files.find((f) => f.id === chosen[slot.path] && f.owner !== 'source')

  async function makeReview() {
    if (pending || editors.composing) return
    const req = ++generation.current
    setPending(true)
    setError('')
    setReview(undefined)
    const snapshot = latest()
    const exampleSnapshot = example.project
    const entry = isUserLua ? snapshot.files.find((f) => f.id === target?.id) : undefined
    const view = entry ? editors.get(entry) : undefined
    const selection = view?.state.selection
    try {
      const resources = new Map<string, string>()
      const errors: string[] = []
      for (const slot of slots) {
        const f = validSelection(slot, snapshot)
        if (!f) continue
        try {
          await verifyResource(slot, f)
          resources.set(slot.path, f.path)
        } catch (e) {
          errors.push(String(e))
        }
      }
      if (generation.current !== req) return
      if (latest() !== snapshot || exampleSnapshot !== example.project || selection !== view?.state.selection)
        throw Error('파일 또는 편집 위치가 바뀌었습니다. 다시 검토하세요.')
      const selectionAt = atCursor ? selection?.main.head : undefined
      const placeholder = snapshot.files.find((f) => f.path === 'main.lua') ?? example.original.files[0]
      const f = entry ?? { ...placeholder, owner: 'package' as const }
      const proposal = proposeRecipe(
        snapshot,
        f,
        recipe,
        example.variant,
        example.body(example.original),
        example.body(exampleSnapshot),
        resources,
        selectionAt,
      )
      setReview({ p: snapshot, example: exampleSnapshot, entry: f, selection: selection ?? {}, proposal })
      if (errors.length) setError(errors.join('\n'))
    } catch (e) {
      if (generation.current === req) setError(String(e))
    } finally {
      if (generation.current === req) setPending(false)
    }
  }

  function confirm() {
    if (!review) return
    if (
      latest() !== review.p ||
      review.example !== example.project ||
      editors.get(review.entry).state.selection !== review.selection ||
      !editors.apply(review.proposal)
    ) {
      setReview(undefined)
      setError('코드, 경로 또는 편집 위치가 바뀌었습니다. 변경 내용을 다시 검토하세요.')
      return
    }
    apply(review.entry)
  }

  return (
    <>
      <h2>내 프로젝트에서 사용</h2>
      <p>
        {example.project.name} → {project.name} {isUserLua ? '· ' + target.path : ''}
      </p>
      {!isUserLua && <p className="warning">삽입하려면 프로젝트에서 편집할 Lua 파일을 먼저 여세요.</p>}
      {slots.map((slot) => (
        <div key={slot.path} className="resourceRow">
          <label>
            예제 · {slot.path}
            <select
              value={validSelection(slot)?.id ?? ''}
              disabled={pending}
              onChange={(e) => {
                choose({ ...chosen, [slot.path]: e.target.value })
                setReview(undefined)
                setCopied('')
              }}
            >
              <option value="">프로젝트 파일 선택</option>
              {project.files
                .filter((f) => f.owner !== 'source' && matchesResource(slot.path, f.path))
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.path}
                  </option>
                ))}
            </select>
          </label>
          {slot.file && (
            <a href={staticURL(slot.file)} download={slot.path.split('/').at(-1)}>
              예제 파일 받기
            </a>
          )}
        </div>
      ))}
      {!!slots.length && (
        <p className="muted">필요한 파일은 받은 뒤 탐색기의 파일 추가에서 원하는 경로를 지정하세요.</p>
      )}
      {(recipe.id === 'R07' || recipe.id === 'R08') && isUserLua && (
        <label className="selectionToggle">
          <input
            type="checkbox"
            checked={atCursor}
            disabled={pending}
            onChange={(e) => {
              setAtCursor(e.target.checked)
              setReview(undefined)
            }}
          />{' '}
          Space 콜백 대신 현재 커서의 문장 경계에 동작 삽입
        </label>
      )}
      {!hasPackage && (
        <div className="actions">
          <button onClick={packages}>패키지 추가</button>
          <button onClick={basic}>기본 API로 보기</button>
        </div>
      )}
      {(issue || error) && (
        <p role="alert" className="error">
          {[issue, error].filter(Boolean).join(' · ')}
        </p>
      )}
      {review && (
        <>
          {review.proposal.reason && <p className="warning">{review.proposal.reason}</p>}
          {review.proposal.notice && <p className="muted">{review.proposal.notice}</p>}
          {review.proposal.after && (
            <div className="comparison">
              <div>
                <h3>현재 코드</h3>
                <pre>{review.proposal.before}</pre>
              </div>
              <div>
                <h3>변경 미리보기</h3>
                <pre>
                  {review.proposal.after.split('\n').map((line, i) => (
                    <span
                      key={i}
                      className="line"
                      data-mark={!review.proposal.before.split('\n').includes(line)}
                    >
                      {line || ' '}
                    </span>
                  ))}
                </pre>
              </div>
            </div>
          )}
          <details open={!review.proposal.after}>
            <summary>위치별 코드 복사</summary>
            {review.proposal.fragments.map(({ target, text }) => (
              <div key={target}>
                <h3>
                  {target === 'declaration'
                    ? '선언부'
                    : target === 'selection'
                      ? '선택 위치'
                      : 'love.' + target + ' 안'}
                </h3>
                <pre>{text}</pre>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(text).then(
                      () => setCopied(target),
                      (e) => setError(String(e)),
                    )
                  }
                >
                  {copied === target ? '복사됨' : '이 조각 복사'}
                </button>
              </div>
            ))}
            <button
              onClick={() =>
                example.copy().then(
                  () => setCopied('example'),
                  (e) => setError(String(e)),
                )
              }
            >
              {copied === 'example' ? '예제 복사됨' : '편집한 예제 전체 복사'}
            </button>
          </details>
        </>
      )}
      <div className="actions">
        <button onClick={returnToExample}>예제로 돌아가기</button>
        <button disabled={pending} onClick={makeReview}>
          {pending ? '파일 확인 중…' : '변경 검토'}
        </button>
        {review?.proposal.after && (
          <button className="primary" onClick={confirm}>
            코드 적용
          </button>
        )}
      </div>
    </>
  )
}
