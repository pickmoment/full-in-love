import { isAssetLabId, isGenreId, isMasterId, template, type Project } from '../project/model.ts'
import type { CourseId } from './progress.ts'

// A lesson opened from the roadmap and one started from a completion screen use the same materials.
export async function courseProject(id: CourseId, previous?: Project, complete = false) {
  if (id === 'assets') return (await import('./asset-practice.ts')).assetProject()
  if (isAssetLabId(id)) return (await import('./asset-labs.ts')).assetLabProject(id)
  if (isMasterId(id)) return (await import('./master/project.ts')).masterProject(id, complete)
  if (isGenreId(id)) return (await import('./genre-project.ts')).genreProject(id)
  if (id === 'basics' || id === 'lab' || id === 'star' || id === 'rain') return template(id)
  return (await import('./projects.ts')).advancedProject(id, previous)
}
