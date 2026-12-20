import { ArrowRight, BookOpen, Check, Trophy, Trash2, Upload } from 'lucide-react'
import { masters, masterCount } from './master/index.ts'
import { advancedIds, assetLabIds, genreIds, isAssetLabId, masterIds } from '../project/model.ts'
import type { CourseId, CourseRecord } from './progress.ts'
import type { Head } from '../storage/database.ts'
import { advanced } from './advanced.ts'
import { orbit } from './orbit.ts'
import { solo } from './solo.ts'
import { academy } from './academy/index.ts'
import { isAcademyId, type AcademyId } from '../project/model.ts'
import { flight as basics, expedition as lab, sectionsOf } from './foundation.ts'
import { basicsTitle } from './basics.ts'
import { labTitle } from './lab.ts'
import { lessons } from './lessons.ts'
import { missions } from './missions.ts'
import { rainLessons } from './rain-lessons.ts'
import { assetLabs } from './asset-labs.ts'
import { assetTitle, assetSteps } from './asset-practice.ts'
import { genreFocus, genreCount, genreNumber, genres } from './genres.ts'

const tabs = ['전체 과정', '진행 중', '완성작'] as const
export type LearningTab = (typeof tabs)[number]
const courses = [
  { id: 'basics', title: basicsTitle, topic: '기본기 1부', lessons: basics },
  { id: 'lab', title: labTitle, topic: '기본기 2부', lessons: lab },
  { id: 'star', title: '별콩 잡기', topic: '입력 판정과 한 판의 규칙', lessons },
  { id: 'rain', title: '슬라임과 보석비', topic: '플레이에 반응하는 그림과 소리', lessons: rainLessons },
  ...advancedIds.filter((id) => id !== 'release').map((id) => ({ id, ...advanced[id] })),
] as const

export function Roadmap({
  records,
  busy,
  open,
  tab,
  select,
  register,
  remove,
  restore,
}: {
  records: CourseRecord[]
  busy: boolean
  open: (choice: Head | CourseId) => void
  tab: LearningTab
  select: (tab: LearningTab) => void
  register: (head: Head) => void
  remove: (head: Head) => void
  restore: () => void
}) {
  const inProgress = records.filter((item) => !item.done)
  const finished = records.filter((item) => item.done)
  const gallery = tab === '완성작'
  const entries = gallery ? finished : inProgress
  const navigation = (
    <nav className="learningNav" aria-label="학습 메뉴">
      {tabs.map((label) => (
        <button key={label} aria-pressed={tab === label} onClick={() => select(label)}>
          {label}
          {label !== '전체 과정' && (
            <span aria-hidden>{label === '진행 중' ? inProgress.length : finished.length}</span>
          )}
        </button>
      ))}
      <button className="push" disabled={busy} onClick={restore}>
        <Upload /> 백업 복원
      </button>
    </nav>
  )
  if (tab !== '전체 과정') {
    return (
      <section className="roadmap">
        {navigation}
        <p>
          {gallery
            ? '과정을 마친 게임이 여기에 모여요. 프로젝트로 등록하면 복사본에서 자유롭게 개발할 수 있어요.'
            : '실습은 이 브라우저에 자동 저장돼요. 같은 과정을 여러 번 시작해도 각각 이어갈 수 있어요.'}
        </p>
        <div className={gallery ? 'finishedGames' : 'ongoingCourses'}>
          {entries.length === 0 && (
            <div className="empty">
              {gallery ? '아직 완성작이 없어요.' : '진행 중인 실습이 없어요.'}
              <button className="courseBack" onClick={() => select('전체 과정')}>
                과정 둘러보기 <ArrowRight />
              </button>
            </div>
          )}
          {entries.map(({ head, title, completed }) => (
            <div className="learningItem" key={head.projectId}>
              <button className="learningOpen" disabled={busy} onClick={() => open(head)}>
                {gallery ? <Trophy /> : <BookOpen />}
                <span>
                  {head.name}
                  <small>
                    {head.name !== title && title + ' · '}
                    {new Date(head.savedAt).toLocaleString('ko-KR')} · v{head.revision}
                  </small>
                </span>
                <span className="push">
                  {gallery ? '완성작 열기' : completed + 1 + '단계 이어하기'} <ArrowRight />
                </span>
              </button>
              {gallery && (
                <button className="courseBack" disabled={busy} onClick={() => register(head)}>
                  프로젝트로 등록
                </button>
              )}
              <button
                className="recentDelete"
                disabled={busy}
                title={gallery ? '완성작 삭제' : '학습 기록 삭제'}
                aria-label={head.name + ' 삭제'}
                onClick={() => remove(head)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      </section>
    )
  }
  const startLabels: Partial<Record<CourseId, string>> = {
    basics: '기본기 시작',
    lab: '기본기 2부 시작',
    assets: '기본기 3부 시작',
    orbit: '기본기 4부 시작',
    solo: '미니 게임 시작',
    motion: '수학과 물리 시작',
    routes: '알고리즘 시작',
    systems: '게임 구조 설계 시작',
    swarm: '2D 심화 시작',
    tunnel: '3D 기본기 시작',
    gallery: '3D 렌더링 시작',
    vault: '3D 미로 제작 시작',
    transfer: '엔진 이식 실습 시작',
    release: '졸업 프로젝트 시작',
    media: '연출 실습 시작',
    island: '월드 실습 시작',
    balance: '규칙 표 실습 시작',
    harbor: '횡스크롤 실습 시작',
    star: '첫 게임 만들기',
    rain: '에셋 과정 시작',
  }
  function row(
    id: CourseId,
    title: string,
    topic: string,
    total: number,
    number: string,
    description?: string,
  ) {
    const ongoing = inProgress.find((item) => item.id === id)
    const done = finished.some((item) => item.id === id)
    const completed = ongoing?.completed ?? (done ? total : 0)
    return (
      <div className="roadStep" key={id} data-course={id}>
        <span className={done && !ongoing ? 'finished' : ''}>
          {done && !ongoing ? <Check aria-label="완료" /> : number}
        </span>
        <div>
          <small>
            {number.startsWith('0-') || isAssetLabId(id) || id === 'release' || isAcademyId(id)
              ? topic
              : number + '과정 · ' + topic}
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
            {ongoing
              ? completed + 1 + '단계 이어하기'
              : done
                ? '다시 만들기'
                : (startLabels[id] ?? '시작하기')}
            <ArrowRight />
          </button>
        </div>
      </div>
    )
  }
  function labRow(id: AcademyId, number: string) {
    const lab = academy[id]
    return row(id, lab.title, lab.topic, lab.lessons.length, number, lab.goal)
  }
  return (
    <section className="roadmap">
      {navigation}
      <p>
        처음이라면 기본기 1부부터 시작하세요. 공통 과정을 익힌 뒤 2D와 3D 중 원하는 길을 고르고 졸업작으로
        이어가세요.
      </p>
      <nav className="learningNav" aria-label="과정 바로가기">
        {['공통 원리', '2D 심화', '3D 기본기', '졸업 프로젝트', '엔진 이식', '고급 에셋 편집'].map(
          (label) => (
            <button
              key={label}
              onClick={() =>
                document
                  .getElementById('course-' + label.replaceAll(' ', '-'))
                  ?.scrollIntoView({ block: 'start' })
              }
            >
              {label}
            </button>
          ),
        )}
      </nav>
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
      {row(
        'orbit',
        orbit.title,
        orbit.topic,
        orbit.lessons.length,
        '0-4',
        '운석 배열 → 좌표와 충돌 → 시간과 상태 → 모듈 → 슈팅 게임',
      )}
      <h2 id="course-공통-원리">공통 원리와 독립 제작</h2>
      <p>기본기 4부의 이동과 충돌을 더 깊이 다뤄요. 매번 이전 단계의 동작도 함께 검사해요.</p>
      {labRow('motion', 'C1')}
      {labRow('routes', 'C2')}
      {labRow('systems', 'C3')}
      {row('solo', solo.title, solo.topic, solo.lessons.length, '0-5', missions.solo.goal)}
      <h2 id="course-2D-심화">2D 심화</h2>
      {labRow('swarm', '2D')}
      <h2>장르별 게임 제작</h2>
      {genreIds.map((id) =>
        row(id, genres[id].title, genres[id].genre, genreCount(id), String(genreNumber(id)), genreFocus[id]),
      )}
      <h2>고급 게임 제작</h2>
      <p>
        한 판을 끝까지 설계해 보세요. 완성 게임을 먼저 플레이하고 규칙과 에셋을 고쳐 나만의 게임으로 만들 수
        있어요.
      </p>
      {masterIds.map((id, i) =>
        row(id, masters[id].title, masters[id].genre, masterCount(id), String(8 + i), masters[id].pitch),
      )}
      <h2 id="course-3D-기본기">3D 기본기와 게임 제작</h2>
      <p>
        벡터와 내적을 익혔다면 바로 시작할 수 있어요. 좌표와 투영을 직접 계산하고, 실제 메시와 셰이더로 1인칭
        미로를 만들어요. 키보드와 마우스를 권장해요.
      </p>
      {labRow('tunnel', 'D1')}
      {labRow('gallery', 'D2')}
      {labRow('vault', 'D3')}
      <h2 id="course-졸업-프로젝트">졸업 프로젝트</h2>
      {row(
        'release',
        advanced.release.title,
        advanced.release.topic,
        advanced.release.lessons.length,
        '졸업',
        '빈 프로젝트로 시작하거나 2D·3D 게임 완성 화면에서 사본을 가져오세요. 규칙을 설계하고 두 판을 시험한 뒤 실행 파일을 만들어요.',
      )}
      <h2 id="course-엔진-이식">다른 엔진으로 확장</h2>
      {labRow('transfer', 'E1')}
      <h2 id="course-고급-에셋-편집">고급 에셋 편집</h2>
      <p>
        제작 중 필요한 도구부터 골라 보세요. 각 실습은 별도 게임에서 시작하며, 편집한 결과를 바로 실행할 수
        있어요.
      </p>
      {assetLabIds.map((id, i) => {
        const lab = assetLabs[id]
        return row(id, lab.title, lab.topic, lab.steps.length, 'A' + (i + 1), lab.focus)
      })}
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
