import {
  checkPaths,
  extension,
  file,
  releaseMediaRoot,
  validReleaseId,
  type Bytes,
  type Project,
  type ReleaseDraft,
  type AssetRights,
  type Entry,
} from './model.ts'
import { raster } from './png.ts'

export function adoptReleaseId(p: Project, value: string): Project {
  const releaseId = value.trim().replace(/^full-in-love-/, '')
  if (!validReleaseId(releaseId))
    throw Error(
      '이전 출시본의 data-game 또는 t.identity 값을 입력하세요. 영문·숫자로 시작하는 80자 이내의 영문·숫자·하이픈·밑줄을 사용하세요.',
    )
  return {
    ...p,
    releaseId,
    revision: p.revision + 1,
    ...(p.release ? { release: { ...p.release, checks: [] } } : {}),
  }
}

export function updateDraft(p: Project, draft: ReleaseDraft): Project {
  const release = p.release && p.release.version !== draft.version ? { ...draft, checks: [] } : draft
  return { ...p, release, revision: p.revision + 1 }
}

export function addMedia(
  p: Project,
  draft: ReleaseDraft,
  data: Bytes,
  kind: 'cover' | 'screenshot',
  importedName?: string,
): Project {
  raster(data)
  if (kind === 'screenshot' && draft.screenshots.length >= 3)
    throw Error('플레이 화면은 세 장까지 추가할 수 있습니다.')
  const path = releaseMediaRoot + crypto.randomUUID() + '/' + (importedName ?? 'capture.png')
  checkPaths([...p.files.map((f) => f.path), path])
  if (extension(path) !== 'png') throw Error('PNG 파일을 선택하세요.')
  const entry = file(path, data, 'source')
  if (importedName) entry.imported = true
  return setMedia(
    { ...p, files: [...p.files, entry] },
    draft,
    kind === 'cover' ? entry.id : draft.coverId,
    kind === 'cover' ? draft.screenshots : [...draft.screenshots, entry.id],
  )
}
export function setMedia(p: Project, draft: ReleaseDraft, coverId: string, screenshots: string[]) {
  const keep = new Set([...screenshots, coverId])
  const previous = new Set([...draft.screenshots, draft.coverId])
  const files = p.files.filter(
    (f) => !previous.has(f.id) || keep.has(f.id) || !f.path.startsWith(releaseMediaRoot),
  )
  return updateDraft(
    { ...p, files },
    {
      ...draft,
      coverId,
      screenshots,
      rights: draft.rights.filter((r) => !previous.has(r.fileId) || files.some((f) => f.id === r.fileId)),
    },
  )
}

export function isStoreImage(f: Entry) {
  return (f.owner !== 'source' || f.path.startsWith(releaseMediaRoot)) && extension(f.path) === 'png'
}

export function storeImage(p: Project, id: string) {
  const f = p.files.find((f) => f.id === id && isStoreImage(f))
  if (!f) throw Error('커버 또는 플레이 화면 파일이 없습니다. 다시 선택하세요.')
  raster(f.data)
  return f.data
}

// A file replacement must not inherit the previous author's approval, even if the path stays the same.
export function markImport(p: Project, path: string): Project {
  const entry = p.files.find((f) => f.path === path && f.owner === 'user')
  if (!entry) return p
  const files = p.files.map((f) => (f === entry ? { ...entry, imported: true as const } : f))
  if (!p.release) return { ...p, files }
  const rights = p.release.rights
    .filter((r) => r.fileId !== entry.id)
    .map((r) => (r.noticeId === entry.id ? { ...r, confirmed: false } : r))
  return { ...p, files, release: { ...p.release, rights, checks: [] } }
}

export function rightsReview(p: Project, draft = p.release) {
  const notices = p.files.filter((f) => f.owner !== 'source' && extension(f.path) === 'txt')
  return p.files
    .filter(
      (f) =>
        f.imported ||
        (f.owner === 'user' && /\.(png|wav|ogg|ttf)$/i.test(f.path)) ||
        (f.owner === 'generated' && draft?.rights.some((r) => r.fileId === f.id)),
    )
    .map((entry) => {
      const rights: AssetRights = draft?.rights.find((r) => r.fileId === entry.id) ?? {
        fileId: entry.id,
        author: '',
        source: '',
        commercial: '',
        redistribution: '',
        noticeId: '',
        confirmed: false,
      }
      const notice = notices.find((f) => f.id === rights.noticeId)
      const verified =
        rights.confirmed &&
        !!rights.author.trim() &&
        !!rights.source.trim() &&
        !!rights.commercial.trim() &&
        !!rights.redistribution.trim() &&
        (!rights.noticeId || !!notice)
      const label = entry.path.startsWith(releaseMediaRoot)
        ? '상점 이미지 · ' + entry.path.split('/').at(-1)
        : entry.path
      return { entry, label, rights, notice, verified }
    })
}
