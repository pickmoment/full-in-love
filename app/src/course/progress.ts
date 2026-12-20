import {
  project,
  type PracticeId,
  type AssetLabId,
  type CourseProgress,
  type GenreId,
  type MasterId,
  type Project,
} from '../project/model.ts'
import { masters, masterCount } from './master/index.ts'
import type { Head } from '../storage/database.ts'
import { assetSteps, assetTitle } from './asset-practice.ts'
import { assetLabs } from './asset-labs.ts'
import { genreCount, genres } from './genres.ts'
import { courseInfo } from './rain-lessons.ts'

export type CourseId =
  'assets' | 'basics' | 'lab' | 'star' | 'rain' | PracticeId | GenreId | MasterId | AssetLabId
type Progress = { id: CourseId; title: string; completed: number; done: boolean }
export type CourseRecord = Progress & { head: Head }

export function courseStatus(p: CourseProgress): Progress | undefined {
  if (p.assetLab) {
    const { id, completed } = p.assetLab
    const { title, steps } = assetLabs[id]
    return { id, title, completed, done: completed >= steps.length }
  }
  if (p.assetCourse !== undefined)
    return {
      id: 'assets',
      title: assetTitle,
      completed: p.assetCourse,
      done: p.assetCourse >= assetSteps.length,
    }
  if (p.masterCourse) {
    const { id, completed } = p.masterCourse
    return { id, title: masters[id].title, completed, done: completed >= masterCount(id) }
  }
  if (p.genreCourse) {
    const { id, completed } = p.genreCourse
    return { id, title: genres[id].title, completed, done: completed >= genreCount(id) }
  }
  const info = courseInfo(p)
  if (!info) return
  const ids = { basicsCourse: 'basics', labCourse: 'lab', rainCourse: 'rain', starCourse: 'star' } as const
  return {
    id: info.key === 'advancedCourse' ? info.id : ids[info.key],
    title: info.title,
    completed: info.completed,
    done: info.completed === info.lessons.length,
  }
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

export function projectFromResult(source: Project, name: string): Project {
  if (!courseStatus(source)?.done) throw Error('과정을 마친 완성작을 선택하세요.')
  if (!name.trim()) throw Error('프로젝트 이름을 입력하세요.')
  // Keep file IDs for scene and asset references, but start a separate save history.
  const { files, assets, packages, licenses } = source
  return { ...project(name.trim(), files), assets, packages, licenses }
}
