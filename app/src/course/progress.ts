import { project, type Project } from '../project/model.ts'
import { courseStatus } from './records.ts'
export * from './records.ts'

export function projectFromResult(source: Project, name: string): Project {
  if (!courseStatus(source)?.done) throw Error('과정을 마친 완성작을 선택하세요.')
  if (!name.trim()) throw Error('프로젝트 이름을 입력하세요.')
  // Keep file IDs for scene and asset references, but start a separate save history.
  const { files, assets, packages, licenses } = source
  return { ...project(name.trim(), files), assets, packages, licenses }
}
