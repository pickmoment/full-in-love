import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FolderOpen,
  Gamepad2,
  History,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import type { Head } from '../storage/database.ts'
import type { CourseRecord } from '../course/records.ts'
import { target } from '../runtime/integrity.ts'
import launch from './launch.png'
import geometry from './geometry.png'
import orbit from './orbit.svg'
import science from './science.svg'
import jewel from './jewel.png'

type Props = {
  projects: Head[]
  ongoing?: CourseRecord
  busy: boolean
  open: (choice: 'blank' | 'walk' | 'workshop' | Head) => void
  select: (section: '전체 과정' | '중등수학' | '고등수학' | '고등과학') => void
  remove: (head: Head) => void
  restore: () => void
}

function Recent({ projects, busy, open, remove }: Pick<Props, 'projects' | 'busy' | 'open' | 'remove'>) {
  const [expanded, setExpanded] = useState(false)
  return (
    <section className="recents">
      <div className="landingTitle">
        <h2>
          <History />
          최근 프로젝트
        </h2>
        {projects.length > 3 && (
          <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '접기' : '전체 보기 (' + projects.length + ')'}
          </button>
        )}
      </div>
      <div className="recentList">
        {projects.length ? (
          (expanded ? projects : projects.slice(0, 3)).map((head) => (
            <div key={head.projectId} className="recentItem">
              <button className="recentOpen" title={head.name} disabled={busy} onClick={() => open(head)}>
                <FolderOpen />
                <span>
                  {head.name}
                  <small>
                    {new Date(head.savedAt).toLocaleString('ko-KR')} · v{head.revision}
                  </small>
                </span>
              </button>
              <button
                className="recentDelete"
                title="프로젝트 삭제"
                aria-label={head.name + ' 삭제'}
                disabled={busy}
                onClick={() => remove(head)}
              >
                <Trash2 />
              </button>
            </div>
          ))
        ) : (
          <div className="empty">
            <FolderOpen />
            프로젝트를 만들면 여기에서 이어서 작업할 수 있어요.
          </div>
        )}
      </div>
    </section>
  )
}

type TileProps = {
  image: string
  title: string
  description: string
  disabled: boolean
  action: () => void
}
function Tile({ image, title, description, disabled, action }: TileProps) {
  return (
    <button className="landingTile" disabled={disabled} onClick={action} aria-label={title + ' 열기'}>
      <span className="tileImage">
        <img src={image} alt="" />
      </span>
      <span className="tileCaption">
        <strong>{title}</strong>
        <ArrowUpRight />
        <small>{description}</small>
      </span>
    </button>
  )
}

export function Start(props: Props) {
  const { projects, ongoing, busy, open, select, restore } = props
  return (
    <>
      <section className="landingHero">
        <div className="landingEngine">
          <Gamepad2 /> Lua + LÖVE {target.loveVersion}
        </div>
        <h1>나만의 게임 만들기</h1>
        <p>코드와 그림, 소리를 한곳에서 편집하고 바로 실행해 보세요.</p>
        <div className="landingActions">
          <button className="primary" disabled={busy} onClick={() => open('blank')}>
            <Plus />빈 프로젝트
          </button>
          <button disabled={busy} onClick={restore}>
            <Upload />
            백업 복원
          </button>
        </div>
      </section>
      {projects.length > 0 && <Recent {...props} />}
      <div className="landingSections">
        <section>
          <div className="landingTitle">
            <h2>
              <BookOpen />
              학습 과정
            </h2>
            {ongoing && (
              <button
                disabled={busy}
                onClick={() => open(ongoing.head)}
                title={ongoing.title + ' · ' + (ongoing.completed + 1) + '단계'}
              >
                최근 실습 이어하기 <ArrowRight />
              </button>
            )}
          </div>
          <div className="landingTiles">
            <Tile
              image={launch}
              title="게임 제작 배우기"
              description="Lua 기초부터 3D까지"
              disabled={busy}
              action={() => select('전체 과정')}
            />
            <Tile
              image={geometry}
              title="중등수학 실험실"
              description="중1~3 실험과 응용 게임"
              disabled={busy}
              action={() => select('중등수학')}
            />
            <Tile
              image={orbit}
              title="고등수학 실험실"
              description="고1~3 실험과 응용 게임"
              disabled={busy}
              action={() => select('고등수학')}
            />
            <Tile
              image={science}
              title="고등과학 실험실"
              description="통합과학과 탐구 실험"
              disabled={busy}
              action={() => select('고등과학')}
            />
          </div>
        </section>
        <section>
          <div className="landingTitle">
            <h2>
              <Gamepad2 />
              게임 예제
            </h2>
          </div>
          <div className="landingTiles">
            <Tile
              image="./templates/story/cover.png"
              title="별을 모으는 산책"
              description="숲길을 달리는 횡스크롤"
              disabled={busy}
              action={() => open('walk')}
            />
            <Tile
              image={jewel}
              title="달빛 섬의 보석"
              description="월드와 에셋 연결하기"
              disabled={busy}
              action={() => open('workshop')}
            />
          </div>
        </section>
      </div>
      {!projects.length && <Recent {...props} />}
    </>
  )
}
