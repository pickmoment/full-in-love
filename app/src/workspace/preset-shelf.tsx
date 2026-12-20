import { useState, useMemo } from 'react'
import { artPresets, artPresetFrames, musicPresets, sfxPresetNames } from '../project/asset-presets.ts'
import { frame, strip, type Strip } from '../project/art.ts'
import {
  accents,
  presetSound,
  newEffect,
  type Effect,
  type Music,
  type SfxPreset,
} from '../project/effects.ts'
import { Picture } from './picture.tsx'

type Option = { id: string; name: string }
function Options({
  options,
  selected,
  suggest,
  set,
}: {
  options: Option[]
  selected: string
  suggest?: string
  set: (id: string) => void
}) {
  return (
    <label>
      {suggest ? '수업 추천' : '프리셋'}
      <select aria-label="교체할 프리셋" value={selected} onChange={(e) => set(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {suggest === o.id ? '★ ' : ''}
            {o.name}
          </option>
        ))}
      </select>
    </label>
  )
}
export function ArtShelf({
  doc,
  suggest,
  apply,
}: {
  doc: Strip
  suggest?: string
  apply: (d: Strip, selection: string) => void
}) {
  const options = artPresets[doc.kind]
  const [selected, set] = useState(suggest ?? options[0].id)
  const choice = options.find((o) => o.id === selected) ?? options[0]
  const images = useMemo(() => artPresetFrames(choice), [choice])
  return (
    <details className="presetShelf" open={!!suggest}>
      <summary>그림 프리셋 교체</summary>
      <div className="artRow">
        <Options {...{ options, selected, suggest, set }} />
        <div className="presetStrip">
          {images.map((bytes, i) => (
            <Picture key={i} bytes={bytes} />
          ))}
        </div>
        <button
          onClick={() => {
            const next = strip(doc.kind, doc.path, images[0])
            next.id = doc.id
            next.fps = choice.fps ?? doc.fps
            next.frames.push(...images.slice(1).map(frame))
            apply(next, next.frames[0].id)
          }}
        >
          프리셋 적용
        </button>
        <small>
          {doc.kind === 'animation' ? '모든 프레임 교체' : '그림 교체'} · 경로 유지 · 실행 취소 가능
        </small>
      </div>
    </details>
  )
}

const sounds = Object.entries(sfxPresetNames).flatMap(([id, name]) =>
  accents[id as SfxPreset]
    ? [
        { id, name },
        { id: id + '-plus', name: name + ' · 강조' },
      ]
    : [{ id, name }],
)
export function EffectShelf({
  doc,
  suggest,
  apply,
  preview,
}: {
  preview?: (song: Music) => void
  doc: Exclude<Effect, { kind: 'spark' }>
  suggest?: string
  apply: (d: Effect) => void
}) {
  const options = doc.kind === 'sfx' ? sounds : musicPresets
  const [selected, set] = useState(suggest ?? options[0].id)
  const music =
    doc.kind === 'music'
      ? {
          ...newEffect('music', doc.path),
          ...musicPresets.find((o) => o.id === selected)?.settings,
          id: doc.id,
          sampleRateHz: doc.sampleRateHz,
        }
      : undefined
  function replace() {
    if (doc.kind === 'sfx') {
      const sound = presetSound(doc.path, selected)
      apply({ ...sound, id: doc.id, sampleRateHz: doc.sampleRateHz })
    } else if (music) {
      apply(music)
    }
  }
  return (
    <details className="presetShelf" open={!!suggest}>
      <summary>{doc.kind === 'music' ? '음악 패턴' : '효과음'} 프리셋 교체</summary>
      <div className="artRow">
        <Options {...{ options, selected, suggest, set }} />
        {music && preview && music.notes.length > 0 && (
          <>
            <button type="button" onClick={() => preview(music)}>
              프리셋 듣기
            </button>
            <small>
              {music.bpm} BPM · {(music.tracks?.length ?? 0) + 1}트랙 ·{' '}
              {((music.loopEndBeat * 60) / music.bpm).toFixed(1)}초
            </small>
          </>
        )}
        <button onClick={replace}>프리셋 적용</button>
        <small>{doc.kind === 'music' ? '모든 트랙·마디·BPM·반복 범위' : '설정'} 교체 · 실행 취소 가능</small>
      </div>
    </details>
  )
}
