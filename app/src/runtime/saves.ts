// Paths are relative to the current worker's LÖVE save root, including the identity.
// null is a directory. A zero-byte file is still a Uint8Array.
export type SaveEntry = { path: string; mtime: number; data: Uint8Array<ArrayBuffer> | null }
export type SaveChanges = { entries: SaveEntry[]; removed: string[] }
export type GameSaves = { entries: SaveEntry[]; commit: (changes: SaveChanges) => Promise<void> }

export function checkSavePath(path: string) {
  if (
    typeof path !== 'string' ||
    path.includes('\0') ||
    path.split('/').some((p) => !p || p === '.' || p === '..')
  )
    throw Error('게임 저장 경로 오류')
}
export function checkEntry(entry: SaveEntry) {
  checkSavePath(entry.path)
  if (!Number.isFinite(entry.mtime) || (entry.data !== null && !(entry.data instanceof Uint8Array)))
    throw Error('게임 저장 파일 오류')
}
