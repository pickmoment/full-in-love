import { flight, expedition, foundationProgress } from './foundation.ts'
import { labTitle } from './lab.ts'
import { basicsTitle } from './basics.ts'
import type { CourseProgress } from '../project/model.ts'
import type { Lesson } from './rain-content.ts'

export function foundationInfo(p: CourseProgress) {
  if (p.labCourse !== undefined)
    return {
      key: 'labCourse',
      title: labTitle,
      lessons: expedition as Lesson[],
      completed: foundationProgress(p),
    } as const
  if (p.basicsCourse !== undefined)
    return {
      key: 'basicsCourse',
      title: basicsTitle,
      lessons: flight as Lesson[],
      completed: foundationProgress(p),
    } as const
}
