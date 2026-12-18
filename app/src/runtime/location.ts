import { luaFiles, decode, type Project } from '../project/model.ts'
export function locate(raw: string, p: Project) {
  const files = luaFiles(p).sort((a, b) => b.path.length - a.path.length)
  for (const text of raw.split('\n')) {
    const line = text
      .trim()
      .replace(/^Error:\s*/, '')
      .replace(/^Syntax error:\s*/i, '')
      .replace(/^\[string "(.+\.lua)"\]:/, '$1:')
      .replace(/^(?:@|\.\/)/, '')
    for (const f of files) {
      if (!line.startsWith(f.path + ':')) continue
      const n = Number(line.slice(f.path.length + 1).match(/^(\d+):/)?.[1])
      if (n > 0 && n <= decode(f.data).split('\n').length) return { file: f, line: n }
    }
  }
}

export function summary(raw: string) {
  if (/Syntax error:/i.test(raw)) return 'Lua 구문 오류'
  if (/attempt to (?:call|index|perform arithmetic on) .*nil/i.test(raw))
    return '값이 없는 변수를 사용했습니다'
  if (/파일이 없습니다|복구 필요|누락|생성 필요/.test(raw)) return '프로젝트 파일을 확인하세요'
  if (/Worker|실행기|WASM/.test(raw)) return '실행기를 시작할 수 없습니다'
  return '실행 오류'
}
