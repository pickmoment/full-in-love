import { zip } from '../archive/backup.ts'
import { loadTemplate, encode, type Bytes, type ReleaseInfo } from '../project/model.ts'
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export async function webRelease(
  game: Bytes,
  details: ReleaseInfo,
  id: string,
  controls: string,
  cover: Bytes,
) {
  const paths = [
    'runner/index.html',
    'runner/player.js',
    'runner/fflate.LICENSE',
    'runner/runtime/love.js',
    'runner/runtime/love.wasm',
    'runner/runtime/love.LICENSE',
    'runner/runtime/love.js.LICENSE',
  ]
  const runtime = Object.fromEntries(
    await Promise.all(paths.map(async (path) => [path, await loadTemplate(path)])),
  )
  const title = escape(details.title)
  return zip({
    ...runtime,
    'game.love': game,
    'cover.png': cover,
    'index.html': encode(`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
body{background:#0b101b;color:#fafaff;display:grid;place-items:center;margin:0;min-height:100dvh;font:16px/1.5 system-ui;text-align:center;word-break:keep-all}
main{max-width:620px;padding:1rem}img{width:min(42vh,90%);border-radius:16px}h1{margin:.4em 0;font-size:clamp(20px,5vw,34px)}
button{font:inherit;font-weight:bold;padding:.75em 2em;border-radius:2em;color:#131221;background:#ffacc7;border:none;cursor:pointer}
p{color:#b9c6df;overflow-wrap:anywhere}canvas{width:min(100vw,177.77778dvh);aspect-ratio:16/9;touch-action:none;outline:none;image-rendering:pixelated}
iframe{display:none}small{position:fixed;bottom:0;background:#48232c;padding:.3em}
</style></head><body data-game="${escape(id)}" data-version="${escape(details.version)}"><main><img src="./cover.png" alt=""><h1>${title}</h1>
<div>${escape(details.creator)} · v${escape(details.version)}</div><p>${escape(controls)}</p>
<button>게임 열기</button></main><canvas hidden tabindex="0" width="640" height="360" aria-label="게임 화면"></canvas><small hidden>v${escape(details.version)} · 브라우저에서 기록을 저장할 수 없어요. 저장 공간과 사이트 권한을 확인하세요.</small>
<script type="module" src="./runner/player.js"></script></body></html>`),
  })
}
