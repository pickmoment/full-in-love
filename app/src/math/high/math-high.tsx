import { lazy } from 'react'
import { ChartSpline, Sigma, DraftingCompass } from 'lucide-react'
import { Lab } from '../lab.tsx'
import { curriculum } from './curriculum.ts'
import { Diagram } from './diagram.tsx'
import { storageKey, unpack } from './progress.ts'

const Expedition = lazy(() => import('./math-high-game.tsx'))
const grades = ['공통수학', '대수와 미적분 기초', '미적분 · 확률과 통계 · 기하']
const games = ['두 별의 궤도', '반딧불 계단', '혜성의 접선']
const topics = ['이차방정식 · 두 근과 계수', '등차수열 · 일반항과 합', '미분계수 · 접선의 방정식']
const badges = [ChartSpline, Sigma, DraftingCompass]

export default function HighMath() {
  return (
    <Lab
      school="고"
      {...{ grades, games, topics, badges, curriculum, Diagram, Expedition, storageKey, unpack }}
    />
  )
}
