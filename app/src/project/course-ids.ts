export const assetLabIds = ['media', 'island', 'balance', 'harbor'] as const
export type AssetLabId = (typeof assetLabIds)[number]
export function isAssetLabId(id: string): id is AssetLabId {
  return assetLabIds.some((v) => v === id)
}
export const masterIds = ['arena', 'constellation', 'expedition', 'reels'] as const
export type MasterId = (typeof masterIds)[number]
export function isMasterId(id: string): id is MasterId {
  return masterIds.some((v) => v === id)
}
export const advancedIds = ['survival', 'forest', 'post', 'magic', 'release'] as const
export type AdvancedId = (typeof advancedIds)[number]
export const academyIds = [
  'motion',
  'routes',
  'systems',
  'swarm',
  'tunnel',
  'gallery',
  'vault',
  'transfer',
] as const
export type AcademyId = (typeof academyIds)[number]
export function isAcademyId(id: string): id is AcademyId {
  return academyIds.some((item) => item === id)
}
export const practiceIds = [...advancedIds, 'orbit', 'solo', ...academyIds] as const
export type PracticeId = (typeof practiceIds)[number]
export const genreIds = [
  'breaker',
  'circuit',
  'courier',
  'coast',
  'greenhouse',
  'pulse',
  'lighthouse',
] as const
export type GenreId = (typeof genreIds)[number]
export function isGenreId(id: string): id is GenreId {
  return genreIds.some((genre) => genre === id)
}
