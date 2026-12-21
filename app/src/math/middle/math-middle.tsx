import { lazy } from 'react'
import { Compass, Triangle, Orbit } from 'lucide-react'
import { Lab } from '../lab.tsx'
import { curriculum } from './curriculum.ts'
import { Diagram } from './diagram.tsx'
import { storageKey, unpack } from './progress.ts'
const Expedition = lazy(() => import('./math-middle-game.tsx'))
const grades = ['수와 도형의 규칙', '변화와 관계', '곡선과 데이터']
const games = ['섬마을 보급선', '두 역을 잇는 철길', '달빛 분수 정원']
const topics = ['정수 · 문자와 식 · 일차방정식', '좌표 · 일차함수 · 연립방정식', '이차함수 · 대칭 · 제곱근']
const badges = [Compass, Triangle, Orbit]

export default function MiddleMath() {
  return (
    <Lab
      school="중"
      {...{ grades, games, topics, badges, curriculum, Diagram, Expedition, storageKey, unpack }}
    />
  )
}
