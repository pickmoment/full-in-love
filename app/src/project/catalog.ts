import { luaValue } from './kit-utils.ts'

export type CatalogRow = {
  id: string
  name: string
  tag: string
  power: number
  cost: number
  weight: number
}
export type Catalog = {
  kind: 'catalog'
  role?: 'waves' | 'weights'
  labels: [string, string, string]
  rows: CatalogRow[]
  reels?: string[][][]
}
export const columns = ['power', 'cost', 'weight'] as const
export function symbolRows(): CatalogRow[] {
  return [
    { id: 'blade', tag: 'blade', name: '작살', power: 6, cost: 4, weight: 12 },
    { id: 'ward', tag: 'ward', name: '갑판', power: 7, cost: 4, weight: 12 },
    { id: 'heal', tag: 'heal', name: '붕대', power: 4, cost: 5, weight: 7 },
    { id: 'echo', tag: 'echo', name: '메아리', power: 5, cost: 8, weight: 6 },
    { id: 'poison', tag: 'poison', name: '독니', power: 4, cost: 5, weight: 7 },
    { id: 'coin', tag: 'coin', name: '동전', power: 2, cost: 3, weight: 8 },
    { id: 'charge', tag: 'charge', name: '축전', power: 6, cost: 4, weight: 7 },
    { id: 'pierce', tag: 'pierce', name: '송곳', power: 6, cost: 4, weight: 8 },
    { id: 'frost', tag: 'frost', name: '서리', power: 6, cost: 4, weight: 5 },
    { id: 'wild', tag: 'wild', name: '만능', power: 4, cost: 8, weight: 4 },
    { id: 'smash', tag: 'smash', name: '방패타', power: 5, cost: 6, weight: 6 },
    { id: 'drain', tag: 'drain', name: '흡수', power: 6, cost: 7, weight: 5 },
    { id: 'harpoon', tag: 'blade', name: '쌍작살', power: 10, cost: 8, weight: 3 },
    { id: 'shell', tag: 'ward', name: '철갑', power: 12, cost: 8, weight: 3 },
    { id: 'medic', tag: 'heal', name: '구급함', power: 8, cost: 8, weight: 3 },
    { id: 'spark', tag: 'charge', name: '전류', power: 12, cost: 7, weight: 4 },
  ]
}
export function starterReels(rows: CatalogRow[]) {
  const presets = [
    [1, 1, 2, 3, 4],
    [1, 2, 2, 5, 6],
    [1, 1, 3, 9, 10],
  ]
  return presets.map((list, k) =>
    Array.from({ length: 4 }, (_, i) => [...list, 7 + i + k].map((n) => rows[n - 1].id)),
  )
}
export function makeCatalog(preset?: string): Catalog {
  if (preset === 'symbols') {
    const rows = symbolRows()
    return { kind: 'catalog', labels: ['위력', '구입 가격', '상점 가중치'], rows, reels: starterReels(rows) }
  }
  const cards = preset === 'cards'
  const waves = preset === 'waves'
  return {
    kind: 'catalog',
    ...(waves ? { role: 'waves' as const } : {}),
    labels: cards
      ? ['효과량', '에너지', '등장 가중치']
      : waves
        ? ['시작 초', '적 수', '간격(ms)']
        : ['위력', '가격', '등장 가중치'],
    rows: waves
      ? [
          { id: 'wave1', name: '첫 물결', tag: 'scout', power: 0, cost: 12, weight: 900 },
          { id: 'wave2', name: '두 번째 물결', tag: 'caller', power: 20, cost: 16, weight: 600 },
        ]
      : [
          { id: 'fang', name: cards ? '진격' : '불꽃', tag: 'attack', power: 6, cost: 1, weight: 3 },
          { id: 'shell', name: cards ? '엄호' : '방패', tag: 'guard', power: 8, cost: 2, weight: 2 },
        ],
  }
}
export const isWaveTable = (d: Catalog) =>
  d.role ? d.role === 'waves' : d.labels.join('|') === '시작 초|적 수|간격(ms)'
export function validateCatalog(d: Catalog) {
  if (d.role !== undefined && d.role !== 'waves' && d.role !== 'weights')
    throw Error('표의 역할을 확인하세요.')
  if (
    !Array.isArray(d.labels) ||
    d.labels.length !== 3 ||
    d.labels.some((x) => typeof x !== 'string' || !x.trim() || x.length > 24)
  )
    throw Error('숫자 열의 이름 3개를 입력하세요.')
  if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > 512)
    throw Error('규칙 표에는 1~512행을 넣으세요.')
  const ids = new Set<string>()
  for (const row of d.rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !/^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(row.id) ||
      ids.has(row.id)
    )
      throw Error('각 ID는 영문 또는 밑줄로 시작하며 서로 달라야 해요.')
    ids.add(row.id)
    if (
      typeof row.name !== 'string' ||
      row.name.length > 60 ||
      typeof row.tag !== 'string' ||
      row.tag.length > 60 ||
      columns.some((k) => !Number.isInteger(row[k]) || row[k] < 0 || row[k] > 9999)
    )
      throw Error(row.id + ' · 이름과 분류는 60자, 숫자는 0~9999의 정수까지 입력하세요.')
  }
  if (
    d.reels !== undefined &&
    (!Array.isArray(d.reels) ||
      d.reels.length !== 3 ||
      d.reels.some(
        (kit) =>
          !Array.isArray(kit) ||
          kit.length !== 4 ||
          kit.some((reel) => !Array.isArray(reel) || reel.length !== 6 || reel.some((id) => !ids.has(id))),
      ))
  )
    throw Error('시작 릴은 장비 3종마다 릴 4개, 릴마다 표에 있는 심볼 6개가 필요해요.')
}
export function catalogLua(d: Catalog) {
  return `local catalog = {${isWaveTable(d) ? 'role = "waves", ' : ''}rows = ${luaValue(d.rows)}, labels = ${luaValue(d.labels)}${d.reels ? ', reels = ' + luaValue(d.reels) : ''}}
function catalog:load()
  self.byId = {}
  for _, row in ipairs(self.rows) do self.byId[row.id] = row end
end
function catalog:get(id) return self.byId[id] end
function catalog:pick(ticket, tag)
  local sum = 0
  for _, row in ipairs(self.rows) do
    if not tag or row.tag == tag then sum = sum + row.weight end
  end
  if sum == 0 then return nil end
  ticket = math.floor(ticket) % sum
  for _, row in ipairs(self.rows) do
    if not tag or row.tag == tag then
      if ticket < row.weight then return row end
      ticket = ticket - row.weight
    end
  end
end
catalog:load()
return catalog
`
}
