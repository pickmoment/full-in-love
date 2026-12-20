import { practiceCourses } from './advanced.ts'
import { foundationInfo } from './foundation-info.ts'
import type { CourseProgress } from '../project/model.ts'
import { lessons } from './lessons.ts'
import { rainLessons, type Lesson } from './rain-content.ts'
export * from './rain-content.ts'

export function courseInfo(p: CourseProgress) {
  const foundation = foundationInfo(p)
  if (foundation) return foundation
  if (p.advancedCourse) {
    const { id, completed } = p.advancedCourse
    const course = practiceCourses[id]
    return {
      key: 'advancedCourse',
      id,
      title: course.title,
      lessons: course.lessons as Lesson[],
      completed: Math.min(completed, course.lessons.length),
    } as const
  }
  if (p.rainCourse !== undefined)
    return {
      key: 'rainCourse',
      title: '보석비',
      lessons: rainLessons,
      completed: Math.min(p.rainCourse, rainLessons.length),
    } as const
  if (p.starCourse !== undefined)
    return {
      key: 'starCourse',
      title: '별콩 잡기',
      lessons: lessons as Lesson[],
      completed: Math.min(p.starCourse, lessons.length),
    } as const
}
