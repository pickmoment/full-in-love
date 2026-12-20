import runtimeLock from '../../runtime.lock.json' with { type: 'json' }
export const target = { loveVersion: runtimeLock.love, webRuntimeId: runtimeLock.webRuntimeId }
export const runtimeHashes = {
  'love.js': runtimeLock.preparedLoaderSha256,
  'love.wasm': runtimeLock.sha256['vendor/love.wasm'],
}
export async function sha(data: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
