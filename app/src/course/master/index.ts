import type { MasterId } from '../../project/model.ts'
import { arena } from './arena.ts'
import { constellation } from './constellation.ts'
import { expedition } from './expedition.ts'
import { reels } from './reels.ts'
import type { Master } from './types.ts'

export const masters: Record<MasterId, Master> = { arena, constellation, expedition, reels }
export const masterCount = (id: MasterId) => masters[id].lessons.length + 1
export const masterChecks = (id: MasterId) => `
do
  ${masters[id].finalTest}
end
do
  love.keypressed("return")
  expect("새 판",phase,"play")
  love.update(1/60)
  love.draw()
  love.keypressed("p")
  expect("멈춤",phase,"pause")
  love.keypressed("t")
  expect("홈",phase,"title")
  love.keypressed("c")
  expect("진행 복원",phase,"play")
  love.draw()
  state.outcome="win"
  love.update(1/60)
  expect("승리 화면",phase,"win")
  love.keypressed("return")
  expect("다시 시작",state.outcome,nil)
end
`
