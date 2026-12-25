import { useState } from 'react'
import { isWaveTable, type Catalog } from '../project/catalog.ts'
import { draws, summary, waveStats } from '../project/balance.ts'
import { NumberField } from './number.tsx'
export function BalancePreview({ data }: { data: Catalog }) {
  const [saved, pin] = useState<Catalog>()
  const [seed, setSeed] = useState(42),
    [period, setPeriod] = useState(700)
  const [tag, setTag] = useState<string>()
  const waves = isWaveTable(data)
  const stats = waveStats(data),
    max = Math.max(1, ...stats.map((s) => s.end))
  const tags = [...new Set(data.rows.map((r) => r.tag))]
  const group = tag !== undefined && tags.includes(tag) ? tag : undefined
  const { total, results } = waves
    ? { total: 0, results: new Map<string, number>() }
    : draws(data, seed, group)
  return (
    <div className="balanceCompare">
      <div className="artRow">
        {waves ? (
          <NumberField label="방어 주기(ms)" value={period} positive save={setPeriod} />
        ) : (
          <>
            <label>
              추첨 집단
              <select
                value={group === undefined ? '' : tags.indexOf(group)}
                onChange={(e) => setTag(e.target.value === '' ? undefined : tags[+e.target.value])}
              >
                <option value="">표 전체</option>
                {tags.map((t, i) => (
                  <option key={t} value={i}>
                    {t || '빈 분류'}
                  </option>
                ))}
              </select>
            </label>
            <NumberField
              label="난수 시드"
              value={seed}
              rule={{
                accepts: (n) => Number.isInteger(n) && n >= 0 && n < 4294967296,
                message: '0~4294967295 정수',
              }}
              save={setSeed}
            />
          </>
        )}
        <button onClick={() => pin(data)}>현재 규칙을 비교 기준으로</button>
      </div>
      <small>
        {waves
          ? '60초 모형 · 준비된 포탑이 한 명을 막고 재충전해요. 통과한 적마다 피해 1, 피해 10이면 종료해요.'
          : '검색과 독립적으로 pick(번호, 분류)의 집단을 추첨해요. 게임에서 추가로 걸러내는 조건은 제외해요.'}
      </small>
      <div>현재　{summary(data, seed, period, group)}</div>
      {saved && isWaveTable(saved) === waves && <div>기준　{summary(saved, seed, period, group)}</div>}
      <div className="balancePlot">
        {waves
          ? stats.map((s) => (
              <div key={s.id}>
                {s.id} · {s.start}~{+s.end.toFixed(3)}초 · {s.count}명 ·{' '}
                {s.rate ? s.rate.toFixed(2) + '명/초' : '간격 확인'}
                <div>
                  <i
                    style={{
                      marginLeft: (s.start * 100) / max + '%',
                      width: ((s.end - s.start) * 100) / max + '%',
                    }}
                  />
                </div>
              </div>
            ))
          : data.rows
              .filter((r) => group === undefined || r.tag === group)
              .map((r) => (
                <div key={r.id}>
                  {r.id} · {total ? ((r.weight * 100) / total).toFixed(2) + '%' : '—'} · 추첨{' '}
                  {results.get(r.id) ?? 0}회
                  <div>
                    <i style={{ width: (total ? (r.weight * 100) / total : 0) + '%' }} />
                  </div>
                </div>
              ))}
      </div>
    </div>
  )
}
