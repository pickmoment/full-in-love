import type { PracticeId, AssetLabId, CourseProgress, GenreId, MasterId } from '../project/model.ts'
import index from './course-index.json' with { type: 'json' }
import type { Head } from '../storage/database.ts'

export { index as courses }
export type CourseId =
  'assets' | 'basics' | 'lab' | 'star' | 'rain' | PracticeId | GenreId | MasterId | AssetLabId
type Progress = { id: CourseId; title: string; completed: number; done: boolean }
export type CourseRecord = Progress & { head: Head }

export function foundationProgress(p: CourseProgress) {
  const course = p.labCourse !== undefined ? index.lab : index.basics
  const count = p.labCourse ?? p.basicsCourse ?? 0
  if (p.foundationVersion === 2) return Math.min(count, course.total)
  if (!count) return 0
  // Legacy saves count only game edits, not the interleaved exercises.
  const last = course.originals.indexOf(count - 1)
  return last < 0 ? course.total : last + 1
}

function status(id: CourseId, completed: number): Progress {
  const { title, total } = index[id]
  return { id, title, completed, done: completed >= total }
}
export function courseStatus(p: CourseProgress): Progress | undefined {
  if (p.assetLab) return status(p.assetLab.id, p.assetLab.completed)
  if (p.assetCourse !== undefined) return status('assets', p.assetCourse)
  if (p.masterCourse) return status(p.masterCourse.id, p.masterCourse.completed)
  if (p.genreCourse) return status(p.genreCourse.id, p.genreCourse.completed)
  if (p.labCourse !== undefined) return status('lab', foundationProgress(p))
  if (p.basicsCourse !== undefined) return status('basics', foundationProgress(p))
  if (p.advancedCourse) {
    const { id, completed } = p.advancedCourse
    return status(id, Math.min(completed, index[id].total))
  }
  if (p.rainCourse !== undefined) return status('rain', Math.min(p.rainCourse, index.rain.total))
  if (p.starCourse !== undefined) return status('star', Math.min(p.starCourse, index.star.total))
}

// Use the displayed step, including the conversion of old foundation saves.
export function currentStep(p: CourseProgress) {
  const status = courseStatus(p)
  return status && !status.done ? status.id + '/' + status.completed : undefined
}

export function splitLibrary(list: Head[]) {
  const projects: Head[] = []
  const records: CourseRecord[] = []
  for (const head of list) {
    const status = courseStatus(head)
    if (status) records.push({ head, ...status })
    else projects.push(head)
  }
  return { projects, records }
}
