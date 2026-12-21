import { lessons } from './lessons.ts'
import { readBook } from '../progress.ts'
export { due, empty, numericAnswer } from '../progress.ts'
export const storageKey = 'full-in-love.math.v1'
export const unpack = (raw: string | null) => readBook(raw, lessons)
