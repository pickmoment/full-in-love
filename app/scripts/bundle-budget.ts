import { gzipSync } from 'node:zlib'
import type { OutputBundle, OutputChunk } from 'rollup'
import type { Plugin } from 'vite'

export function initialScripts(bundle: OutputBundle) {
  const initial = new Set<OutputChunk>()
  function visit(chunk: OutputChunk) {
    if (initial.has(chunk)) return
    initial.add(chunk)
    for (const name of chunk.imports) {
      const dep = bundle[name]
      if (dep?.type === 'chunk') visit(dep)
    }
  }
  for (const file of Object.values(bundle)) {
    if (file.type === 'chunk' && file.isEntry) visit(file)
  }
  return [...initial]
}

// Inspect the emitted graph, including shared imports, without counting on-demand panels or workers.
export function bundleBudget(): Plugin {
  return {
    name: 'bundle-budget',
    apply: 'build',
    writeBundle(_, bundle) {
      const initial = initialScripts(bundle)
      if (!initial.length) this.error('No entry script found')
      const size = (chunk: OutputChunk) => Buffer.byteLength(chunk.code)
      const raw = initial.reduce((sum, c) => sum + size(c), 0)
      const gzip = initial.reduce((sum, c) => sum + gzipSync(c.code).length, 0)
      console.log('Initial JS: ' + raw + ' bytes, gzip ' + gzip + ' bytes')
      const check = (label: string, bytes: number, limit: number) => {
        if (bytes <= limit) return
        const message = label + ' exceeds budget: ' + bytes + ' > ' + limit + ' bytes'
        if (process.env.GITHUB_ACTIONS) console.warn('::warning::' + message)
        else this.warn(message)
      }
      check('Initial JS', raw, 500_000)
      check('Initial JS gzip', gzip, 180_000)
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue
        const sources = file.moduleIds.filter((id) => id.includes('/src/') && !id.includes('/node_modules/'))
        if (!sources.length && !file.isEntry) continue
        const course = sources.some((id) => id.includes('/src/course/') && !id.endsWith('.json'))
        check(file.fileName, size(file), file.isEntry ? 200_000 : course ? 150_000 : 300_000)
      }
    },
  }
}
