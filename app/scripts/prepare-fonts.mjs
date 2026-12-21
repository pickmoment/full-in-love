import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import subsetFont from 'subset-font'

// Collect all course text, including lazy modules, before Vite hashes the CSS and fonts.
const characters = new Set(readFileSync('index.html', 'utf8'))
for (const root of ['src', 'catalog', 'templates']) {
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:tsx?|json|css|lua)$/.test(entry.name)) continue
    const text = readFileSync(join(entry.parentPath, entry.name), 'utf8')
    for (const char of text) characters.add(char)
  }
}
// Keep the full Latin keyboard and Latin-1 even when a symbol occurs only in user input.
for (let code = 32; code <= 255; code++) characters.add(String.fromCodePoint(code))
const text = [...characters].sort().join('')
const options = { targetFormat: 'woff2', preserveNameIds: [0, 13, 14] }
const ui = await subsetFont(readFileSync('templates/story/assets/ko.ttf'), text, options)
const mathRoot = 'node_modules/@fontsource/noto-sans-math'
const math = await subsetFont(
  readFileSync(join(mathRoot, 'files/noto-sans-math-latin-400-normal.woff2')),
  text.replace(/[\x00-\xff]/g, ''),
  options,
)
mkdirSync('src/fonts', { recursive: true })
writeFileSync('src/fonts/ui-ko.woff2', ui)
writeFileSync('src/fonts/math-symbols.woff2', math)
mkdirSync('public/licenses', { recursive: true })
copyFileSync(join(mathRoot, 'LICENSE'), 'public/licenses/NotoSansMath.txt')
console.log(
  'Web fonts: %d Hangul syllables, UI %d bytes, math %d bytes',
  text.match(/[가-힣]/g).length,
  ui.length,
  math.length,
)
