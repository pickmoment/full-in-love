import { ArrowRight, Check, FolderOpen } from 'lucide-react'
import { advancedIds, type AdvancedId } from '../project/model.ts'
import type { Head } from '../storage/database.ts'
import { advanced } from './advanced.ts'
import { flight as basics, expedition as lab, sectionsOf } from './foundation.ts'
import { basicsTitle } from './basics.ts'
import { labTitle } from './lab.ts'
import { lessons } from './lessons.ts'
import { courseInfo, rainLessons } from './rain-lessons.ts'

export type CourseId = 'basics' | 'lab' | 'star' | 'rain' | AdvancedId
const courses = [
  { id: 'basics', title: basicsTitle, topic: '기본기 1부', lessons: basics },
  { id: 'lab', title: labTitle, topic: '기본기 2부', lessons: lab },
  { id: 'star', title: '별콩 잡기', topic: '첫 게임', lessons },
  { id: 'rain', title: '슬라임과 보석비', topic: '에셋과 Lua', lessons: rainLessons },
  ...advancedIds.map((id) => ({ id, ...advanced[id] })),
] as const

export function Roadmap({
  list,
  busy,
  open,
  gallery,
}: {
  list: Head[]
  busy: boolean
  open: (choice: Head | CourseId) => void
  gallery: boolean
}) {
  const projects = list.flatMap((head) => {
    const info = courseInfo(head)
    if (!info) return []
    const id =
      info.key === 'advancedCourse'
        ? info.id
        : info.key === 'labCourse'
          ? 'lab'
          : info.key === 'basicsCourse'
            ? 'basics'
            : info.key === 'rainCourse'
              ? 'rain'
              : 'star'
    return [{ id, head, ...info, done: info.completed === info.lessons.length }]
  })
  if (gallery) {
    const finished = projects.filter((item) => item.done)
    return (
      <div className="finishedGames">
        {finished.length === 0 && <p>수업을 끝낸 게임이 여기에 모여요. 완성작은 이 브라우저에 저장돼요.</p>}
        {finished.map(({ head, title }) => (
          <button key={head.projectId} disabled={busy} onClick={() => open(head)}>
            <FolderOpen />
            <span>
              {head.name}
              <small>
                {title} · {new Date(head.savedAt).toLocaleDateString('ko-KR')}
              </small>
            </span>
            <ArrowRight className="push" />
          </button>
        ))}
      </div>
    )
  }
  return (
    <section className="roadmap">
      <p>
        처음이라면 0-1에서 우주선을 움직인 뒤 1과정에서 직접 클릭 게임을 만들어 보세요. 조건과 반복을 더
        연습하려면 0-2에서 탐사차를 조종해요. 0-2를 먼저 마쳤다면 1과정에서 예시 없이 직접 도전할 수 있어요.
      </p>
      {courses.map(({ id, title, topic, lessons }, i) => {
        const number = Math.max(0, i - 1)
        const ongoing = projects.find((item) => item.id === id && !item.done)
        const done = projects.some((item) => item.id === id && item.done)
        const completed = ongoing?.completed ?? (done ? lessons.length : 0)
        return (
          <div className="roadStep" key={id} data-course={id}>
            <span className={done ? 'finished' : ''}>
              {done ? (
                <Check aria-label="완료" />
              ) : id === 'lab' ? (
                '0-2'
              ) : id === 'basics' ? (
                '0-1'
              ) : (
                String(number).padStart(2, '0')
              )}
            </span>
            <div>
              <small>
                {number}과정 · {topic}
              </small>
              <h2>{title}</h2>
              {id === 'basics' && <small>{sectionsOf(basics).join(' → ')}</small>}
              {id === 'lab' && <small>{sectionsOf(lab).join(' · ')}</small>}
              <div className="roadProgress">
                <progress max={lessons.length} value={completed} aria-label={title + ' 진도'} />
                {completed} / {lessons.length}
              </div>
            </div>
            <div className="roadActions">
              {ongoing && (
                <button disabled={busy} onClick={() => open(id)}>
                  새 실습
                </button>
              )}
              <button
                className={ongoing ? 'primary' : 'courseBack'}
                disabled={busy}
                onClick={() => open(ongoing?.head ?? id)}
              >
                {ongoing ? completed + 1 + '단계 이어하기' : done ? '다시 만들기' : '시작하기'}
                <ArrowRight />
              </button>
            </div>
          </div>
        )
      })}
      <p>
        3과정은 기본 에셋으로 시작해요. 내 그림과 소리를 이어 쓰려면 보석비의 수업 완료 화면에서 시작하세요.
      </p>
    </section>
  )
}
