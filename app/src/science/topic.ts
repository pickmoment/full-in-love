export type Conditions = number[] | string[]
export function topic(
  id: string,
  title: string,
  x: string,
  y: string,
  settings: Conditions,
  values: number[],
  setup: string,
  principle: string,
  misconception: string,
  why: string,
) {
  return { id, title, x, y, settings, values, setup, principle, misconception, why }
}
export type Topic = ReturnType<typeof topic>
export type Unit = { name: string; topics: Topic[] }
export type Subject = { name: string; inquiry: boolean; units: Unit[] }
