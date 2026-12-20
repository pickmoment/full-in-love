import { ArrowRight, Check, FolderOpen } from 'lucide-react'
import { advancedIds, genreIds, type AdvancedId, type GenreId } from '../project/model.ts'
import type { Head } from '../storage/database.ts'
import { advanced } from './advanced.ts'
import { flight as basics, expedition as lab, sectionsOf } from './foundation.ts'
import { basicsTitle } from './basics.ts'
import { labTitle } from './lab.ts'
import { lessons } from './lessons.ts'
import { missions } from './missions.ts'
import { courseInfo, rainLessons } from './rain-lessons.ts'
import { assetTitle, assetSteps } from './asset-practice.ts'
import { genreFocus, genreCount, genreNumber, genres } from './genres.ts'

export type CourseId = 'assets' | 'basics' | 'lab' | 'star' | 'rain' | AdvancedId | GenreId
const courses = [
  { id: 'basics', title: basicsTitle, topic: '기본기 1부', lessons: basics },
  { id: 'lab', title: labTitle, topic: '기본기 2부', lessons: lab },
  { id: 'star', title: '별콩 잡기', topic: '입력 판정과 한 판의 규칙', lessons },
  { id: 'rain', title: '슬라임과 보석비', topic: '플레이에 반응하는 그림과 소리', lessons: rainLessons },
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
  const projects = list.flatMap<{
    head: Head
    title: string
    id: CourseId
    completed: number
    done: boolean
  }>((head) => {
    if (head.assetCourse !== undefined)
      return [
        {
          head,
          id: 'assets',
          title: assetTitle,
          completed: head.assetCourse,
          done: head.assetCourse >= assetSteps.length,
        },
      ]
    if (head.genreCourse) {
      const { id, completed } = head.genreCourse
      return [
        {
          id,
          head,
          title: genres[id].title,
          completed: Math.min(completed, genreCount(id)),
          done: completed >= genreCount(id),
        },
      ]
    }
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
  function row(
    id: CourseId,
    title: string,
    topic: string,
    total: number,
    number: string,
    description?: string,
  ) {
    const ongoing = projects.find((item) => item.id === id && !item.done)
    const done = projects.some((item) => item.id === id && item.done)
    const completed = ongoing?.completed ?? (done ? total : 0)
    return (
      <div className="roadStep" key={id} data-course={id}>
        <span className={done ? 'finished' : ''}>{done ? <Check aria-label="완료" /> : number}</span>
        <div>
          <small>
            {number.startsWith('0-') ? '기본기' : number + '과정'} · {topic}
          </small>
          <h2>{title}</h2>
          {id === 'basics' && <small>{sectionsOf(basics).join(' → ')}</small>}
          {id === 'lab' && <small>{sectionsOf(lab).join(' · ')}</small>}
          {description && <p>{description}</p>}
          <div className="roadProgress">
            <progress max={total} value={completed} aria-label={title + ' 진도'} />
            {completed} / {total}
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
  }
  return (
    <section className="roadmap">
      <p>
        기본기를 마쳤다면 만들고 싶은 장르를 고르세요. 연습판에서 시작해 규칙을 하나씩 바꿔요. 코드를 직접
        작성하거나 힌트에서 예시 코드를 넣을 수 있어요. 그림과 소리가 준비된 게임에서 장르별 심화 문제를 풀고
        여섯 판을 검사해요.
      </p>
      {courses
        .slice(0, 2)
        .map(({ id, title, topic, lessons }, i) => row(id, title, topic, lessons.length, '0-' + (i + 1)))}
      {row(
        'assets',
        assetTitle,
        '기본기 3부 · 에셋 편집',
        assetSteps.length,
        '0-3',
        '픽셀 → 애니메이션 → 효과음 → 음악 → 시각 효과 → 채집 게임',
      )}
      {genreIds.map((id) =>
        row(id, genres[id].title, genres[id].genre, genreCount(id), String(genreNumber(id)), genreFocus[id]),
      )}
      <details className="legacyCourses">
        <summary>이전 연습 과정</summary>
        {courses
          .slice(2)
          .map(({ id, title, topic, lessons }, i) =>
            row(
              id,
              title,
              topic,
              lessons.length,
              String(i + 1),
              id === 'basics' || id === 'lab' ? undefined : missions[id].goal,
            ),
          )}
      </details>
    </section>
  )
}
