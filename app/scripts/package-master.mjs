import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { masterIds, encode } from '../src/project/model.ts'
import { masterProject } from '../src/course/master/project.ts'
import { masters } from '../src/course/master/index.ts'
import { backup, restore, zip } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'

const files = {}
const notes = [
  'Full in Love · 고급 게임 제작 완성 예제',
  '실행하려면 LÖVE 11.5에서 각 .love 파일을 엽니다.',
  '편집하려면 묶음의 압축을 푼 뒤, 작업실에서 백업 복원으로 각 .backup.zip을 엽니다.',
  '시작은 Enter 또는 터치, P는 일시정지와 저장, T는 제목, C는 이어하기, M은 소리 전환입니다.',
]
const load = async (path) => new Uint8Array(readFileSync(path))
for (const id of masterIds) {
  const spec = masters[id]
  const project = await masterProject(id, true, load)
  const gameFiles = await game(project)
  const data = await backup(project)
  const restored = await restore(data)
  assert.deepEqual(await game(restored), gameFiles)
  files[spec.title + '/' + id + '.love'] = zip(gameFiles)
  files[spec.title + '/' + id + '.backup.zip'] = data
  // The standalone archive has no checkout to resolve repository-relative links.
  const help = readFileSync('../docs/courses/' + id.toUpperCase() + '.md', 'utf8')
  files[spec.title + '/수업 안내.md'] = encode(help.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'))
  notes.push('', spec.title + ' · ' + spec.genre, ...spec.play, spec.controls)
}
files['시작 안내.txt'] = encode(notes.join('\n') + '\n')
writeFileSync('master-games.zip', zip(files))
console.log('Packaged and verified', masterIds.length, 'games in master-games.zip')
