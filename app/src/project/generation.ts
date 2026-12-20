import { isKitAsset, readKitSource, generateKit } from './kit.ts'
import { sourceFiles } from './asset.ts'
import { generateArt, readStrip, version } from './art.ts'
import { generateSpark, isEffectAsset, readEffectSource } from './effects.ts'
import { compressPCM } from './ogg.ts'
import { extension, sha, type Asset, type Entry, type Files, type Project } from './model.ts'
import { encodeWav, requestPCM } from './pcm.ts'

export type Generator = (a: Asset, sources: Files) => Promise<Files>

export function supportsGeneration(a: Asset) {
  return a.generatorVersion === version || isEffectAsset(a) || isKitAsset(a)
}

export function validateSources(a: Asset, sources: Files) {
  if (isKitAsset(a)) readKitSource(a, sources)
  else if (isEffectAsset(a)) readEffectSource(a, sources)
  else readStrip(a, sources)
}

export async function generateAsset(a: Asset, sources: Files) {
  if (isKitAsset(a)) return generateKit(a, sources)
  if (a.generatorVersion === version) return generateArt(a, sources)
  if (!isEffectAsset(a)) throw Error('지원하지 않는 생성기 · ' + a.generatorVersion)
  const d = readEffectSource(a, sources)
  if (d.kind === 'spark') return generateSpark(d)
  const pcm = await requestPCM(d)
  const encode = extension(d.path) === 'ogg' ? compressPCM : encodeWav
  if (pcm.introFrames) {
    // The encoder worker consumes its input buffer. Split before transferring either part.
    const { samples, sampleRateHz, introFrames } = pcm
    const intro = await encode({ samples: samples.slice(0, introFrames), sampleRateHz })
    const body = await encode({ samples: samples.subarray(introFrames), sampleRateHz })
    return { [d.path]: body, [a.outputPaths[1]]: intro }
  }
  return { [d.path]: await encode(pcm) }
}

export async function hashSources(a: Asset, files: Files) {
  return Object.fromEntries(
    await Promise.all(
      a.sourcePaths.map(async (path) => {
        const data = files[path]
        if (!data) throw Error('필수 원본 누락 · ' + path)
        return [path, await sha(data)]
      }),
    ),
  )
}

export function collectOutputs(
  a: Asset,
  files: Files,
  identify: (path: string, index: number) => Pick<Entry, 'id' | 'version'>,
): Entry[] {
  return a.outputPaths.map((path, index) => {
    const data = files[path]
    if (!(data instanceof Uint8Array)) throw Error('출력 누락 · ' + path)
    return { ...identify(path, index), path, data, owner: 'generated' }
  })
}

// The immutable asset object identifies one request. A run or export can share
// its work with the live project while later edits start independent jobs.
type Result = { request: Asset; asset: Asset; outputs: Entry[] }
const jobs = new WeakMap<Asset, Promise<Result>>()

export function buildGroup(p: Project, a: Asset, generate?: Generator) {
  const cached = !generate && jobs.get(a)
  if (cached) return cached
  const files = sourceFiles(p, a)
  const job = (async (): Promise<Result> => {
    let sourceHashes = a.sourceHashes
    try {
      sourceHashes = await hashSources(a, files)
      const bytes = await (generate ?? generateAsset)(a, files)
      const outputs = collectOutputs(a, bytes, (path, i) => {
        const id = a.outputIds?.[i]
        if (!id) throw Error('출력 ID 누락 · ' + path)
        return { id, version: p.revision }
      })
      return { request: a, asset: { ...a, sourceHashes, status: 'ready', error: undefined }, outputs }
    } catch (e) {
      return { request: a, asset: { ...a, sourceHashes, status: 'failed', error: String(e) }, outputs: [] }
    }
  })()
  if (!generate) jobs.set(a, job)
  return job
}

export function publish(p: Project, a: Asset, result: Result): Project {
  if (result.request !== a || !p.assets.includes(a)) return p
  return {
    ...p,
    assets: p.assets.map((g) => (g === a ? result.asset : g)),
    files: [...p.files.filter((f) => !a.outputPaths.includes(f.path)), ...result.outputs],
  }
}

export function retryGroup(p: Project, a: Asset): Project {
  if (!p.assets.includes(a) || !supportsGeneration(a)) return p
  return {
    ...p,
    revision: p.revision + 1,
    assets: p.assets.map((g) => (g === a ? { ...g, status: 'pending', error: undefined } : g)),
    files: p.files.filter((f) => !a.outputPaths.includes(f.path)),
  }
}

function untilAbort<T>(work: Promise<T>, signal?: AbortSignal) {
  if (!signal) return work
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    work.then(
      (result) => {
        signal.removeEventListener('abort', abort)
        resolve(result)
      },
      (error) => {
        signal.removeEventListener('abort', abort)
        reject(error)
      },
    )
  })
}

export async function built(p: Project, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const pending = p.assets.filter((a) => supportsGeneration(a) && a.status === 'pending')
  const work = Promise.all(pending.map((a) => buildGroup(p, a)))
  const results = await untilAbort(work, signal)
  signal?.throwIfAborted()
  for (const result of results) p = publish(p, result.request, result)
  return p
}
