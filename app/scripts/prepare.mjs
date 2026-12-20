import { fluidLicense } from '../src/project/fluid-license.ts'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, cpSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
import { adapt } from './prepare-love.mjs'

const lock = JSON.parse(readFileSync('runtime.lock.json', 'utf8'))
for (const [path, expected] of Object.entries(lock.sha256)) {
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex')
  if (actual !== expected) throw new Error(`SHA-256 mismatch: ${path} (${actual})`)
}
const loader = adapt(readFileSync('vendor/love.js', 'utf8'))
if (createHash('sha256').update(loader).digest('hex') !== lock.preparedLoaderSha256) {
  throw new Error('SHA-256 mismatch: adapted loader')
}
// The opaque sandbox needs a self-contained page, including the inline Worker.
const { output } = await build({
  configFile: false,
  publicDir: false,
  build: { write: false, rollupOptions: { input: 'src/runtime/relay.ts' } },
})
const [relay] = output
if (output.length !== 1 || relay.type !== 'chunk' || relay.imports.length || relay.dynamicImports.length)
  throw Error('Expected a self-contained runner')
const script = relay.code.replace(/<\/script/gi, '<\\/script')
mkdirSync('public/runner/runtime', { recursive: true })
writeFileSync(
  'public/runner/index.html',
  '<!doctype html><html lang="ko"><meta charset="utf-8"><title>LÖVE 실행기</title>' +
    '<script type="module">' +
    script +
    '</script></html>\n',
)
writeFileSync('public/runner/runtime/love.js', loader)
for (const name of ['love.wasm', 'love.js.LICENSE', 'love.LICENSE']) {
  cpSync('vendor/' + name, 'public/runner/runtime/' + name)
}
cpSync('templates', 'public/templates', { recursive: true })
console.log('Verified love.js compat, WASM, font and licenses. Static assets ready.')

const player = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    rollupOptions: { input: 'src/runtime/release-player.ts', output: { inlineDynamicImports: true } },
  },
})
const playerCode = player.output[0]
if (player.output.length !== 1 || playerCode.type !== 'chunk' || playerCode.imports.length)
  throw Error('Expected a self-contained release player')
writeFileSync('public/runner/player.js', playerCode.code)
cpSync('node_modules/fflate/LICENSE', 'public/runner/fflate.LICENSE')

// The encoder is shipped with the offline editor, not with standalone games.
mkdirSync('public/licenses/encode-ogg', { recursive: true })
for (const name of [
  'LICENSE',
  'LICENSE.libogg',
  'LICENSE.libvorbis',
  'LICENSE.wasm-media-encoders',
  'LICENSE.swc-helpers',
]) {
  cpSync('node_modules/@audio/encode-ogg/' + name, 'public/licenses/encode-ogg/' + name + '.txt')
}

mkdirSync('public/licenses', { recursive: true })
writeFileSync('public/licenses/FluidR3.txt', fluidLicense)
