import { isAssetLabId, isGenreId, isMasterId, template, type Project } from '../project/model.ts'
import { assetLabProject } from './asset-labs.ts'
import { assetProject } from './asset-practice.ts'
import { genreProject } from './genre-project.ts'
import { masterProject } from './master/project.ts'
import type { CourseId } from './progress.ts'
import { advancedProject } from './projects.ts'

// A lesson opened from the roadmap and one started from a completion screen use the same materials.
export async function courseProject(id: CourseId, previous?: Project, complete = false) {
  if (id === 'assets') return assetProject()
  if (isAssetLabId(id)) return assetLabProject(id)
  if (isMasterId(id)) return masterProject(id, complete)
  if (isGenreId(id)) return genreProject(id)
  if (id === 'basics' || id === 'lab' || id === 'star' || id === 'rain') return template(id)
  return advancedProject(id, previous)
}
