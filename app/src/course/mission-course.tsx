import { courseInfo } from './rain-lessons.ts'
import { Course, type CourseProps } from './course.tsx'
import { practiceCourses } from './advanced.ts'
import { academy, continuation } from './academy/index.ts'
import { designPrompts, soloChecks } from './solo.ts'
import { missionChecks } from './mission-checks.ts'
import { missions, releaseChecks } from './missions.ts'
import { isAcademyId, type CourseProgress } from '../project/model.ts'

// Keep the mission scripts and their validation code out of the two foundation courses.
export function missionPlan(progress: CourseProgress) {
  const course = courseInfo(progress)
  if (!course || course.key === 'labCourse' || course.key === 'basicsCourse')
    throw Error('실습 정보를 찾지 못했습니다.')
  const id = course.key === 'advancedCourse' ? course.id : course.key === 'rainCourse' ? 'rain' : 'star'
  return {
    course,
    mission: missions[id],
    checks: missionChecks[id],
    prompts: id === 'solo' || id === 'release' ? designPrompts[id] : undefined,
    checklist: id === 'release' ? releaseChecks : id === 'solo' ? soloChecks : undefined,
    next: course.key === 'advancedCourse' ? continuation[course.id] : undefined,
    challenge: course.key === 'advancedCourse' ? practiceCourses[course.id].challenge : undefined,
    lab: isAcademyId(id) ? academy[id] : undefined,
  }
}

export function MissionCourse(props: CourseProps) {
  return <Course {...props} planForMission={missionPlan(props.session.project)} />
}
