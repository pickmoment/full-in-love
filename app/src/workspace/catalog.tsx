import { useState } from 'react'
import { BalancePreview } from './balance-preview.tsx'
import { columns, isWaveTable, type Catalog, type CatalogRow } from '../project/catalog.ts'
import { ReelLayout } from './reel-layout.tsx'
import { NumberField } from './number.tsx'
import './catalog.css'

export function CatalogEditor({ data, change }: { data: Catalog; change: (d: Catalog) => void }) {
  const [focus, setFocus] = useState(0)
  const [filter, setFilter] = useState('')
  const [sample, setSample] = useState(false)
  const { rows, labels } = data
  const waves = isWaveTable(data)
  const index = Math.min(focus, rows.length - 1)
  const current = rows[index]
  function patch(part: Partial<CatalogRow>) {
    const id = part.id
    const reels =
      id && data.reels
        ? data.reels.map((kit) => kit.map((reel) => reel.map((ref) => (ref === current.id ? id : ref))))
        : data.reels
    change({ ...data, reels, rows: rows.map((r, i) => (i === index ? { ...r, ...part } : r)) })
  }
  function add(copy: boolean) {
    let n = rows.length + 1
    while (rows.some((r) => r.id === 'rule' + n)) n++
    const row = copy
      ? { ...current, id: 'rule' + n }
      : { id: 'rule' + n, name: '새 규칙', tag: '', power: 1, cost: 1, weight: 1 }
    change({ ...data, rows: [...rows, row] })
    setFilter('')
    setFocus(rows.length)
  }
  function move(dir: number) {
    const next = rows.slice()
    next.splice(index, 1)
    next.splice(index + dir, 0, current)
    change({ ...data, rows: next })
    setFocus(index + dir)
  }
  const used = data.reels?.some((kit) => kit.some((reel) => reel.includes(current.id)))
  const visible = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => [r.name, r.tag, r.id].some((v) => v.toLowerCase().includes(filter.toLowerCase())))
  const sum = visible.reduce((n, { r }) => n + r.weight, 0)
  return (
    <section className="ruleCatalog">
      <div className="artRow">
        <input
          type="search"
          placeholder="ID · 이름 · 분류 검색"
          aria-label="규칙 검색"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <button disabled={rows.length >= 512} onClick={() => add(false)}>
          행 추가
        </button>
        <button disabled={rows.length >= 512} onClick={() => add(true)}>
          행 복제
        </button>
        <button aria-pressed={sample} onClick={() => setSample(!sample)}>
          {waves ? '웨이브 시간표' : '가중치 분포'}
        </button>
      </div>
      {sample && <BalancePreview data={data} />}
      {data.reels && <ReelLayout data={data} change={change} />}
      <div className="catalogScroll">
        <table>
          <thead>
            <tr>
              {['ID', '이름', '분류', ...labels, ...(sample && !waves ? ['검색 내 비율'] : [])].map(
                (x, i) => (
                  <th key={i}>{x}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ r, i }) => (
              <tr key={r.id} aria-selected={i === index} onClick={() => setFocus(i)}>
                <td>
                  <button onClick={() => setFocus(i)}>{r.id}</button>
                </td>
                <td>{r.name}</td>
                <td>{r.tag}</td>
                {columns.map((k) => (
                  <td key={k}>{r[k]}</td>
                ))}
                {sample && !waves && (
                  <td>
                    <meter value={r.weight} max={sum || 1} />{' '}
                    {sum ? ((r.weight * 100) / sum).toFixed(1) + '%' : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sample && !waves && (
        <p className="readout">
          검색된 {visible.length}행의 {labels[2]} 합계 {sum} · 마지막 열을 가중치로 가정한 비율이에요.{' '}
          {sum === 0 ? '추첨하려면 양수를 입력하세요.' : ''}
        </p>
      )}
      <div className="artRow">
        <strong>
          {index + 1} / {rows.length} · {current.id}
        </strong>
        <button disabled={!index} onClick={() => move(-1)}>
          위로
        </button>
        <button disabled={index === rows.length - 1} onClick={() => move(1)}>
          아래로
        </button>
        <button
          title={used ? '시작 릴의 심볼을 먼저 교체하세요.' : undefined}
          disabled={used || rows.length === 1}
          onClick={() => {
            change({ ...data, rows: rows.filter((_, i) => index !== i) })
            setFocus(Math.max(0, index - 1))
          }}
        >
          행 삭제
        </button>
      </div>
      {used && <small>시작 릴에 사용 중이에요. 삭제하려면 먼저 릴에서 교체하세요.</small>}
      <div className="artRow" key={index + current.id}>
        <label>
          ID
          <input
            key={current.id}
            defaultValue={current.id}
            maxLength={64}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={(e) => {
              const id = e.target.value.trim()
              e.target.value = current.id
              if (id !== current.id) patch({ id })
            }}
          />
        </label>
        <label>
          이름
          <input value={current.name} maxLength={60} onChange={(e) => patch({ name: e.target.value })} />
        </label>
        <label>
          분류
          <input value={current.tag} maxLength={60} onChange={(e) => patch({ tag: e.target.value })} />
        </label>
        {columns.map((k, i) => (
          <NumberField
            key={k}
            label={labels[i]}
            value={current[k]}
            rule={{
              min: 0,
              max: 9999,
              step: 1,
              accepts: (n) => Number.isInteger(n) && n >= 0 && n <= 9999,
              message: '0~9999 정수',
            }}
            save={(n) => patch({ [k]: n })}
          />
        ))}
      </div>
      <details>
        <summary>열 이름과 Lua 연결</summary>
        <div className="artRow">
          {!data.reels && (
            <label>
              표 역할
              <select
                value={waves ? 'waves' : 'weights'}
                onChange={(e) => change({ ...data, role: e.target.value === 'waves' ? 'waves' : 'weights' })}
              >
                <option value="weights">추첨 가중치</option>
                <option value="waves">웨이브 · 시작 초 / 적 수 / 간격(ms)</option>
              </select>
            </label>
          )}
          {columns.map((k, i) => (
            <label key={k}>
              {k}
              <input
                maxLength={24}
                key={labels[i]}
                defaultValue={labels[i]}
                onBlur={(e) => {
                  const v = e.target.value.trim()
                  e.target.value = labels[i]
                  if (v && v !== labels[i]) {
                    const names: [string, string, string] = [...labels]
                    names[i] = v
                    change({ ...data, labels: names })
                  }
                }}
              />
            </label>
          ))}
        </div>
        <p>
          표의 순서는 rows 배열에 반영돼요. ID나 분류를 바꾸면 연결한 Lua도 확인하세요. get(id)는 행을 찾고
          pick(번호, 분류)는 마지막 열을 가중치로 사용해요.
        </p>
      </details>
    </section>
  )
}
