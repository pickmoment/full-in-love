import { useEffect, useState } from 'react'
import { masterProject } from './master/project.ts'
import {
  type MasterId,
  isMasterId,
  decode,
  encode,
  template,
  isGenreId,
  type GenreId,
  type Project,
} from '../project/model.ts'
import { substitute } from '../recipes/merge.ts'
import { Modal } from '../workspace/panels.tsx'
import { GameScreen, usePreview } from '../workspace/runtime.tsx'
import { practiceCourses } from './advanced.ts'
import { exercise } from './exercise.ts'
import { lab } from './lab.ts'
import { type MissionId } from './missions.ts'
import { practice } from './practice.ts'
import { advancedProject, rainAssets } from './projects.ts'
import { built } from '../project/generation.ts'
import { rainPractice } from './rain.ts'
import { genreProject } from './genre-project.ts'

type PreviewId = Exclude<MissionId, 'release' | 'solo'> | 'lab' | GenreId | MasterId

export function practiceReference(source: string, index: number, rain: boolean) {
  for (let i = 1; i <= index; i++) {
    // Loading the sound and triggering it are separate edits in one lesson.
    for (let part = 0; part < 2; part++) {
      const { edit } = rain ? rainPractice(source, i) : practice(source, i)
      if (!edit) break
      source = substitute(source, [edit])
    }
  }
  return source
}

async function completedCourse(id: PreviewId) {
  if (isMasterId(id)) return masterProject(id, true)
  if (isGenreId(id)) return genreProject(id, true)
  const project =
    id === 'rain'
      ? await built(rainAssets(await template(id)))
      : id === 'lab' || id === 'star'
        ? await template(id)
        : await advancedProject(id)
  const entry = project.files.find((file) => file.path === (id === 'post' ? 'letter.lua' : 'main.lua'))!
  let source = decode(entry.data)
  if (id === 'star') {
    source = practiceReference(source, 7, false)
      .replace('score = score + 1', 'score = score + 2')
      .replace('score = 0\n    return', 'score = 0\n    x, y = 320, 180\n    return')
  } else if (id === 'rain') {
    source = practiceReference(source, 7, true).replace(
      'sound:play()',
      'sound:play()\n      speed = speed + 15',
    )
  } else {
    for (const lesson of id === 'lab' ? lab : practiceCourses[id].lessons) {
      const { edit } = exercise(source, lesson)
      if (!edit) throw Error(lesson.fn)
      source = substitute(source, [{ ...edit, insert: lesson.code ? edit.insert : '120, 230' }])
    }
  }
  if (id === 'star' && !practice(source, 8).ready) throw Error(id)
  if (id === 'rain' && !rainPractice(source, 8).ready) throw Error(id)
  return {
    ...project,
    files: project.files.map((file) => (file === entry ? { ...entry, data: encode(source) } : file)),
  }
}

export function CoursePreview({
  id,
  title,
  play,
  close,
}: {
  id: PreviewId
  title: string
  play: readonly string[]
  close: () => void
}) {
  const preview = usePreview(undefined, false)
  const [attempt, setAttempt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loaded, setLoaded] = useState<Project>()
  const { controller } = preview
  const withSound = isMasterId(id) || isGenreId(id) || id === 'rain' || id === 'survival' || id === 'magic'
  const running = controller.state === 'Running'
  const failed =
    loadFailed || (controller.state === 'Idle' && preview.logs[0]?.rows.some((row) => row.kind === 'error'))

  useEffect(() => {
    let closed = false
    void completedCourse(id).then(
      (project) => {
        if (closed) return
        if (withSound) setLoaded(project)
        else controller.request(project)
      },
      () => {
        if (!closed) setLoadFailed(true)
      },
    )
    return () => {
      closed = true
    }
  }, [attempt, controller, id, withSound])

  useEffect(() => {
    if (running) preview.screen?.focus({ preventScroll: true })
  }, [running, preview])

  return (
    <Modal wide labelledBy="course-preview-title" close={close}>
      <section className="labPreview" data-state={controller.state}>
        <h2 id="course-preview-title">완성 게임 · {title}</h2>
        <ol>
          {play.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
        <GameScreen preview={preview} onEscape={close}>
          {failed ? (
            <div role="status">
              <p>완성 게임을 열지 못했어요.</p>
              <button
                className="start"
                onClick={() => {
                  preview.logs = []
                  setLoaded(undefined)
                  setLoadFailed(false)
                  setAttempt(attempt + 1)
                }}
              >
                다시 시도하기
              </button>
            </div>
          ) : loaded && controller.state === 'Idle' ? (
            <button className="start" onClick={() => preview.request(loaded)}>
              소리와 함께 예제 실행
            </button>
          ) : (
            <span role="status">완성 게임을 불러오고 있어요…</span>
          )}
        </GameScreen>
        <button className="primary" onClick={close}>
          수업으로 돌아가기
        </button>
      </section>
    </Modal>
  )
}
