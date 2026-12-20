import { useMemo, useState } from 'react'
import { Palette, Map, Clapperboard, PanelsTopLeft, AudioLines, Database, ArrowUpRight } from 'lucide-react'
import { subjects, type Purpose } from '../project/illustration.ts'
import { availableAssetPath } from '../project/asset-presets.ts'
import { makeKit, type Kit, type KitKind } from '../project/kit.ts'
import { scenePath, type Entry, type Project } from '../project/model.ts'
import { assetLinks } from '../project/asset-links.ts'
import type { Creation } from './studio.tsx'
import type { EffectCreation } from './effect-studio.tsx'
import type { KitCreation } from './kit-studio.tsx'
import './asset-library.css'

type Start = Creation | EffectCreation | KitCreation | 'atlas'
export function AssetLibrary({
  p,
  show,
  scene,
}: {
  p: Project
  show: (d: Start) => void
  scene: () => void
}) {
  const kit = (type: KitKind, preset: string, label: string) => (
    <button key={preset} onClick={() => show({ kind: 'kit', type, preset, label })}>
      {label}
    </button>
  )
  const sound = (type: EffectCreation['type'], label: string, preset?: string) => (
    <button onClick={() => show({ kind: 'effect', type, preset })}>{label}</button>
  )
  return (
    <>
      <h2>새 에셋 만들기</h2>
      <div className="assetChoices">
        <section>
          <h3>
            <Palette />
            이미지
          </h3>
          {(Object.keys(subjects) as Purpose[]).map((purpose) => (
            <button key={purpose} onClick={() => show({ kind: 'art', type: 'pixel', purpose })}>
              {subjects[purpose].name}
            </button>
          ))}
          <button onClick={() => show({ kind: 'art', type: 'pixel' })}>빈 그림 · 불러오기</button>
          <button onClick={() => show('atlas')}>아틀라스 내보내기</button>
        </section>
        <section>
          <h3>
            <Map />
            월드와 장면
          </h3>
          {kit('world', 'world', '월드맵')}
          {kit('side', 'coast', '횡스크롤 월드맵')}
          {kit('world', 'dungeon', '던전')}
          <button onClick={scene}>장면 배치</button>
          {p.files.some((f) => f.path === scenePath) && kit('world', 'scene', '장면에서 월드 만들기')}
        </section>
        <section>
          <h3>
            <PanelsTopLeft />
            게임 UI
          </h3>
          {kit('ui', 'hud', '상태 표시줄')}
          {kit('ui', 'menu', '메뉴')}
          {kit('ui', 'inventory', '인벤토리')}
        </section>
        <section>
          <h3>
            <Clapperboard />
            동작과 연출
          </h3>
          <button onClick={() => show({ kind: 'art', type: 'animation' })}>애니메이션</button>
          {sound('spark', '시각 효과')}
          {kit('light', 'light', '조명')}
          {kit('story', 'dialogue', '대화와 선택지')}
          {kit('story', 'cutscene', '컷신')}
        </section>
        <section>
          <h3>
            <AudioLines />
            사운드
          </h3>
          {sound('sfx', '효과음')}
          {sound('music', '배경음악')}
          {sound('sfx', '밤바람', 'breeze')}
          {sound('sfx', '빗방울', 'drizzle')}
        </section>
        <section>
          <h3>
            <Database />
            게임 데이터와 연결
          </h3>
          {kit('catalog', 'cards', '카드 규칙 표')}
          {kit('catalog', 'symbols', '릴 심볼 표')}
          {kit('catalog', 'waves', '웨이브 시간표')}
          {kit('data', 'character', '캐릭터 능력치')}
          {kit('data', 'monster', '몬스터 능력치')}
          {kit('data', 'item', '아이템')}
          {kit('data', 'skill', '스킬')}
          {kit('data', 'quest', '퀘스트')}
          {kit('cue', 'cue', '이벤트 연결')}
        </section>
      </div>
    </>
  )
}

export function NewKit({
  action: a,
  project,
  create,
  back,
}: {
  action: KitCreation
  project: Project
  create: (doc: Kit) => void
  back: () => void
}) {
  const [path, setPath] = useState(() =>
    availableAssetPath(
      project,
      a.source ? a.source.path.slice(0, -4) + '_copy.lua' : 'assets/' + a.preset + '.lua',
      '.lua',
    ),
  )
  const [error, fail] = useState('')
  const [preset, setPreset] = useState(a.preset)
  const label = a.source ? '복사본 만들기' : a.label + (a.preset === 'scene' ? '' : ' 만들기')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        try {
          create(
            a.source
              ? { ...a.source, id: crypto.randomUUID(), path }
              : makeKit(project, a.type, path, preset),
          )
        } catch (e) {
          fail(String(e))
        }
      }}
    >
      <h2>{label}</h2>
      <p>
        {a.preset === 'scene'
          ? '기존 배치를 별도 월드에 복사합니다. 이후 변경은 서로 독립적입니다.'
          : '편집할 때마다 게임에서 불러올 Lua 모듈을 갱신합니다.'}
      </p>
      {a.type === 'side' && !a.source && (
        <>
          <label>
            시작 지도
            <select value={preset} onChange={(e) => setPreset(e.target.value)}>
              <option value="coast">마지막 배 · 해변과 절벽 1,920px</option>
              <option value="blank">빈 길 · 평지 640px</option>
            </select>
          </label>
          <p className="muted">
            발판을 그린 뒤 점프 궤적과 구간 시험으로 건너 보세요. ‘Lua로 사용’을 적용하면 이동과 점프, 보석
            수집, 깃발 부활을 게임에서 바로 쓸 수 있어요.
          </p>
        </>
      )}
      <label>
        출력 경로
        <input required value={path} onChange={(e) => setPath(e.target.value)} />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        {!a.source && (
          <button type="button" onClick={back}>
            다른 종류 선택
          </button>
        )}
        <button className="primary">{label}</button>
      </div>
    </form>
  )
}

export function AssetLinks({
  p,
  open,
  initial,
}: {
  p: Project
  open: (f: Entry, line?: number) => void
  initial?: string
}) {
  const { links, paths, unknown } = useMemo(() => assetLinks(p), [p])
  const [query, setQuery] = useState(initial ?? '')
  const [filter, setFilter] = useState('all')
  const records = paths.map((path) => ({
    path,
    used: links.filter((l) => l.target === path),
    file: p.files.find((f) => f.path === path),
    group: p.assets.find((a) => a.outputPaths.includes(path)),
  }))
  const visible = records.filter(
    (r) =>
      r.path.toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'all' || (filter === 'missing' ? !r.file : !r.used.length)),
  )
  return (
    <>
      <h2>에셋 사용처</h2>
      <p className="muted">
        Lua의 고정 경로와 편집기에서 연결한 파일을 표시합니다. 동적으로 정하는 경로 {unknown}곳은 집계에서
        제외됩니다.
      </p>
      <div className="assetFilter">
        <input
          type="search"
          aria-label="에셋 경로 검색"
          placeholder="경로 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="연결 상태" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">전체</option>
          <option value="missing">파일 없음</option>
          <option value="unused">사용처 미확인</option>
        </select>
      </div>
      <div className="assetResults">
        {visible.map((r) => {
          const target = r.group ? p.files.find((f) => f.path === r.group!.sourcePaths[0]) : r.file
          return (
            <section key={r.path}>
              <button disabled={!target} onClick={() => target && open(target)}>
                {r.path}
                <ArrowUpRight />
              </button>
              <small className={!r.file ? 'warning' : 'muted'}>
                {!r.file
                  ? r.group
                    ? '생성 대기 또는 실패'
                    : '파일 없음'
                  : r.used.length
                    ? '사용 ' + r.used.length + '곳'
                    : '사용처 미확인'}
              </small>
              {r.used.map((l, i) => (
                <button key={i} onClick={() => open(l.entry, l.line)}>
                  {l.from}
                  {l.line ? ' · ' + l.line + '행' : ''}
                </button>
              ))}
            </section>
          )
        })}
        {!visible.length && <p>조건에 맞는 에셋이 없습니다.</p>}
      </div>
    </>
  )
}
