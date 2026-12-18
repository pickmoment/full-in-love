import { readFileSync, readdirSync } from 'node:fs'
import { project, encode, sha, file, type Files } from '../../src/project/model.ts'
export function walk() {
  const dir = 'templates/walk/'
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => {
      const path = f.parentPath.replace(/\/$/, '') + '/' + f.name
      return file(path.slice(dir.length), new Uint8Array(readFileSync(path)))
    })
  return { ...project('별을 모으는 산책', files), licenses: ['licenses/Galmuri.txt'] }
}
export const src = '.fullinlove/sources/test/code.txt'
export const output = 'generated.lua'
export const generate = async (_group: unknown, files: Files) => ({ [output]: files[src] })
export async function fixture() {
  const p = walk()
  const source = file(src, encode('return 20'), 'source')
  const lib = file('libs/demo.lua', encode('return {}'), 'package')
  const license = file('licenses/demo.txt', encode('MIT'), 'package')
  p.files.push(source, file(output, source.data, 'generated'), lib, license)
  p.assets.push({
    generatorVersion: 'test-1',
    sourcePaths: [src],
    outputPaths: [output],
    status: 'ready',
    sourceHashes: { [src]: await sha(source.data) },
  })
  p.packages.push({
    name: 'demo',
    url: 'https://example.org/demo',
    version: '1.0.0',
    license: license.path,
    dependencies: [],
    files: { [lib.path]: await sha(lib.data), [license.path]: await sha(license.data) },
  })
  return p
}
