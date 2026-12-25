import { unzipSync } from 'fflate'
import { zip } from '../archive/backup.ts'
import { encode, sha, target, type Bytes, type Files } from '../project/model.ts'

// Official 64-bit portable archive from https://github.com/love2d/love/releases/tag/11.5.
// Verify before extraction. No runtime is fetched, installed or saved with the project.
const archiveHash = 'ba6e56be2685e53c817749c4a5007f51137136fe5a3ab64920508babc2e74369'
export async function windowsRelease(archive: Bytes, game: Bytes, name: string, documents: Files) {
  if (target.loveVersion !== '11.5' || (await sha(archive)) !== archiveHash)
    throw Error('Windows 실행기를 확인할 수 없습니다. 공식 love-11.5-win64.zip 원본을 선택하세요.')
  const runtime = unzipSync(archive)
  const prefix = 'love-11.5-win64/'
  const launcher = runtime[prefix + 'love.exe']
  const exe = new Uint8Array(launcher.length + game.length)
  exe.set(launcher)
  exe.set(game, launcher.length)
  const files: Files = { [name + '.exe']: exe }
  for (const [path, data] of Object.entries(runtime))
    if (path.startsWith(prefix) && /\.(dll|txt)$/i.test(path))
      files[path.slice(prefix.length)] = new Uint8Array(data)
  files['START.txt'] = encode(
    'Windows x64 · 모든 파일을 한 폴더에 압축 해제한 뒤 ' +
      name +
      '.exe를 실행하세요.\n' +
      '게임 조작과 출처는 documents 폴더에 있습니다. LÖVE 11.5와 의존성 고지는 license.txt에 있습니다.\n',
  )
  for (const [path, data] of Object.entries(documents)) files['documents/' + path] = data
  return zip(files)
}
