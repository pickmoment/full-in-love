import { curriculum } from './curriculum.ts'
import { allLessons } from '../course.ts'
const lessons = allLessons(curriculum)
import { readBook } from '../progress.ts'
export { due, empty, numericAnswer } from '../progress.ts'
export const storageKey = 'full-in-love.math.v1'
export const unpack = (raw: string | null) => readBook(raw, lessons)
