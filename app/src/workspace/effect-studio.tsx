import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Code2, Download, Redo2, Undo2 } from 'lucide-react'
import { availableAssetPath, musicPresets, sfxPresetNames, sparkPresets } from '../project/asset-presets.ts'
import {
  effectGroupFor,
  newEffect,
  putEffect,
  readEffect,
  sfxPresets,
  type Effect,
  type Sfx,
  type SfxShape,
  type Spark,
} from '../project/effects.ts'
import type { Asset, Entry, Project } from '../project/model.ts'
import type { Session } from '../storage/session.ts'
import { NumberField } from './number.tsx'
import { AudioPreview, SparkPreview, type SparkPreviewView } from './effect-preview.tsx'
import { MusicGrid, type MusicGridView } from './music-grid.tsx'
import './studio.css'

export const effectNames = { spark: '반짝임', sfx: '효과음', music: '음악' } as const
const waveNames = { sine: '사인', triangle: '삼각', square: '사각' } as const
export type EffectCreation = {
  preset?: string
  practicePath?: string
  kind: 'effect'
  type: Effect['kind']
  source?: Effect
}
export type EffectHistory = {
  undo: Effect[]
  redo: Effect[]
  musicView: MusicGridView
  sparkView: SparkPreviewView
  scrollTop: number
}
type StopRef = RefObject<(() => void) | undefined>
type Gesture = RefObject<(() => void) | undefined>

export function effectTitle(a: Asset) {
  const kind = a.sourcePaths[0].split('/').at(-1)!.slice(0, -5) as Effect['kind']
  return effectNames[kind] + ' · ' + a.outputPaths[0].replace(/^assets\//, '')
}

function Preset({ value, set }: { value: Sfx['preset']; set: (preset: Sfx['preset']) => void }) {
  return (
    <label className="presetPicker">
      프리셋
      <select aria-label="프리셋" value={value} onChange={(e) => set(e.target.value as Sfx['preset'])}>
        {Object.entries(sfxPresetNames).map(([name, label]) => (
          <option key={name} value={name}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

function SoundShape({ doc, apply }: { doc: Sfx; apply: (doc: Sfx) => void }) {
  const fields: { key: keyof SfxShape; label: string; initial: number; bounds: [number, number] }[] = [
    { key: 'endPitchHz', label: '끝 음높이 (Hz)', initial: doc.pitchHz, bounds: [20, 8000] },
    { key: 'gainPercent', label: '음량 (%)', initial: 65, bounds: [0, 100] },
    {
      key: 'attackMs',
      label: '페이드 인 (ms)',
      initial: Math.min(5, doc.durationSec * 250),
      bounds: [0, 2000],
    },
    {
      key: 'releaseMs',
      label: '페이드 아웃 (ms)',
      initial: Math.min(10, doc.durationSec * 250),
      bounds: [0, 2000],
    },
    { key: 'noisePercent', label: '노이즈 (%)', initial: 0, bounds: [0, 100] },
  ]
  return (
    <div className="artRow effectProperties" role="group" aria-label="효과음 변화">
      {fields.map(({ key, label, initial, bounds }) => (
        <NumberField
          key={key}
          label={label}
          value={doc.shape?.[key] ?? initial}
          rule={range(...bounds)}
          save={(value) => apply({ ...doc, shape: { ...doc.shape, [key]: value } })}
        />
      ))}
    </div>
  )
}

function ColorField({ value, save }: { value: Spark['colorRGBA']; save: (v: Spark['colorRGBA']) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const hex =
    '#' +
    value
      .slice(0, 3)
      .map((n) =>
        Math.round(n * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  useLayoutEffect(() => {
    const input = ref.current!
    const commit = () => {
      const v = input.value
      if (v === hex) return
      const rgb = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
      save([rgb[0], rgb[1], rgb[2], value[3]])
    }
    input.addEventListener('change', commit)
    return () => input.removeEventListener('change', commit)
  }, [hex, save, value])
  useLayoutEffect(() => {
    ref.current!.value = hex
  }, [hex])
  return (
    <label>
      색<input ref={ref} type="color" defaultValue={hex} />
    </label>
  )
}

export function NewEffect({
  action,
  project,
  create,
}: {
  action: EffectCreation
  project: Project
  create: (doc: Effect) => void
}) {
  const { type, source } = action
  const [customPath, setPath] = useState<string>()
  const [preset, setPreset] = useState<string>(action.preset ?? (type === 'sfx' ? 'coin' : type))
  const [error, setError] = useState('')
  const extension = type === 'spark' ? '.png' : '.wav'
  const initial = source
    ? source.path.slice(0, -extension.length) + '_copy' + extension
    : 'assets/' + (preset === 'coin' ? 'sfx' : preset) + extension
  const path =
    action.practicePath ??
    customPath ??
    availableAssetPath(project, initial, type === 'spark' ? '.lua' : undefined)
  const preview = useMemo(() => {
    if (source) return source
    if (type === 'spark')
      return { ...newEffect(type, initial), ...sparkPresets.find((item) => item.id === preset)?.settings }
    if (type === 'music')
      return { ...newEffect(type, initial), ...musicPresets.find((item) => item.id === preset)?.settings }
    return newEffect(type, initial, preset as Sfx['preset'])
  }, [initial, preset, source, type])
  const label = source ? '복사본 만들기' : effectNames[type] + ' 만들기'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        try {
          create({ ...structuredClone(preview), id: crypto.randomUUID(), path })
        } catch (e) {
          setError(String(e))
        }
      }}
    >
      <h2>{source ? effectNames[type] + ' 복제' : label}</h2>
      {source ? (
        <p>{source.path}에서 복사</p>
      ) : type === 'sfx' ? (
        <Preset value={preset as Sfx['preset']} set={setPreset} />
      ) : (
        <label className="presetPicker">
          프리셋
          <select aria-label="프리셋" value={preset} onChange={(e) => setPreset(e.target.value)}>
            {(type === 'spark' ? sparkPresets : musicPresets).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="presetEffectPreview">
        {preview.kind === 'spark' ? <SparkPreview doc={preview} /> : <AudioPreview doc={preview} compact />}
      </div>
      {action.practicePath && (
        <p>수업에서 이 경로로 소리를 불러와요. 다른 프리셋을 골라도 경로는 유지돼요.</p>
      )}
      <label>
        출력 경로
        <input
          required
          autoFocus
          readOnly={!!action.practicePath}
          value={path}
          onChange={(e) => setPath(e.target.value)}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="primary">{label}</button>
      </div>
    </form>
  )
}

function range(min: number, max: number, step?: number, constraint?: (n: number) => boolean) {
  return {
    min,
    max,
    step,
    accepts: (n: number) =>
      n >= min &&
      n <= max &&
      (step === undefined || Number.isInteger(n / step)) &&
      (constraint === undefined || constraint(n)),
    message: min + '–' + max + (step ? ' · ' + step + ' 단위' : ''),
  }
}

function downloadOutput(f: Entry) {
  const url = URL.createObjectURL(new Blob([f.data]))
  const link = document.createElement('a')
  link.href = url
  link.download = f.path.split('/').at(-1)!
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function EffectStudio({
  s,
  f,
  cache,
  gesture,
  previewStop,
  insert,
  copy,
  retry,
  manipulating,
}: {
  s: Session
  f: Entry
  cache: Map<string, EffectHistory>
  gesture: Gesture
  previewStop: StopRef
  insert: (f: Entry) => void
  copy: (action: EffectCreation) => void
  retry: (a: Asset) => void
  manipulating: () => boolean
}) {
  const p = s.project
  const [history] = useState(() => {
    const existing = cache.get(f.id)
    if (existing) return existing
    const fresh: EffectHistory = { undo: [], redo: [], musicView: {}, sparkView: {}, scrollTop: 0 }
    cache.set(f.id, fresh)
    return fresh
  })
  const [error, setError] = useState('')
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    root.current!.scrollTop = history.scrollTop
  }, [history])
  const doc = useMemo(() => readEffect(p, f), [f])
  const group = effectGroupFor(p, f.path)!
  function apply(next: Effect, direction?: 'undo' | 'redo') {
    if (gesture.current) return
    try {
      if (!s.project.files.includes(f)) throw Error('원본이 바뀌었습니다. 다시 시도하세요.')
      const updated = putEffect(s.project, next)
      if (updated === s.project) return
      previewStop.current?.()
      const stack = direction === 'undo' ? history.redo : history.undo
      stack.push(doc)
      if (stack.length > 80) stack.shift()
      if (direction) history[direction].pop()
      else history.redo = []
      setError('')
      s.update(updated)
    } catch (e) {
      setError(String(e))
    }
  }
  function travel(direction: 'undo' | 'redo') {
    const next = history[direction].at(-1)
    if (next) apply(next, direction)
  }

  const ready = group.status === 'ready'
  const previous = history.undo.at(-1)
  return (
    <div
      className="studio effectStudio"
      ref={root}
      tabIndex={-1}
      onScroll={(e) => {
        history.scrollTop = e.currentTarget.scrollTop
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.target instanceof HTMLInputElement) return
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          travel(e.shiftKey ? 'redo' : 'undo')
        }
      }}
    >
      <div className="artRow artHeader">
        <button aria-label="실행 취소" disabled={!history.undo.length} onClick={() => travel('undo')}>
          <Undo2 />
        </button>
        <button aria-label="다시 적용" disabled={!history.redo.length} onClick={() => travel('redo')}>
          <Redo2 />
        </button>
        <span className="push" role="status">
          {ready ? '생성 완료' : group.status === 'failed' ? '생성 실패' : '생성 중'}
        </span>
        <button
          disabled={!ready}
          onClick={() => {
            if (!manipulating()) insert(f)
          }}
        >
          <Code2 /> Lua로 사용
        </button>
        <button
          onClick={() => {
            if (!manipulating()) {
              previewStop.current?.()
              copy({ kind: 'effect', type: doc.kind, source: doc })
            }
          }}
        >
          복사본 만들기
        </button>
      </div>
      <div className="artRow effectProperties">
        {doc.kind === 'spark' ? (
          <>
            <ColorField value={doc.colorRGBA} save={(colorRGBA) => apply({ ...doc, colorRGBA })} />
            <NumberField
              label="알파"
              value={doc.colorRGBA[3]}
              rule={range(0, 1)}
              save={(alpha) =>
                apply({ ...doc, colorRGBA: [doc.colorRGBA[0], doc.colorRGBA[1], doc.colorRGBA[2], alpha] })
              }
            />
            <NumberField
              label="개수"
              value={doc.count}
              rule={range(1, 64, 1)}
              save={(count) => apply({ ...doc, count })}
            />
            <NumberField
              label="속도 (px/s)"
              value={doc.speedPxPerSec}
              rule={range(0, 640)}
              save={(speedPxPerSec) => apply({ ...doc, speedPxPerSec })}
            />
            <NumberField
              label="수명 (초)"
              value={doc.lifetimeSec}
              rule={range(0.05, 2)}
              save={(lifetimeSec) => apply({ ...doc, lifetimeSec })}
            />
          </>
        ) : (
          <>
            {doc.kind === 'sfx' ? (
              <>
                <Preset
                  value={doc.preset}
                  set={(preset) => {
                    const values = sfxPresets[preset]
                    apply({ ...doc, ...values, preset, shape: values.shape })
                  }}
                />
                <label>
                  파형
                  <select
                    aria-label="파형"
                    value={doc.waveform}
                    onChange={(e) => apply({ ...doc, waveform: e.target.value as Sfx['waveform'] })}
                  >
                    {Object.entries(waveNames).map(([wave, name]) => (
                      <option key={wave} value={wave}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <NumberField
                  label="음높이 (Hz)"
                  value={doc.pitchHz}
                  rule={range(20, 8000)}
                  save={(pitchHz) => apply({ ...doc, pitchHz })}
                />
                <NumberField
                  label="길이 (초)"
                  value={doc.durationSec}
                  rule={range(0.02, 2)}
                  save={(durationSec) => apply({ ...doc, durationSec })}
                />
              </>
            ) : (
              <>
                <span>악기 · 사인</span>
                <NumberField
                  label="BPM"
                  value={doc.bpm}
                  rule={range(40, 240, 1)}
                  save={(bpm) => apply({ ...doc, bpm })}
                />
                <NumberField
                  label="반복 시작 (박)"
                  value={doc.loopStartBeat}
                  rule={{
                    ...range(0, 3.75, 0.25, (n) => n < doc.loopEndBeat),
                    message: '0–3.75 박 · 0.25 단위 · 끝보다 작아야 함',
                  }}
                  save={(loopStartBeat) => apply({ ...doc, loopStartBeat })}
                />
                <NumberField
                  label="반복 끝 (박)"
                  value={doc.loopEndBeat}
                  rule={{
                    ...range(0.25, 4, 0.25, (n) => n > doc.loopStartBeat),
                    message: '0.25–4 박 · 0.25 단위 · 시작보다 커야 함',
                  }}
                  save={(loopEndBeat) => apply({ ...doc, loopEndBeat })}
                />
              </>
            )}
            <label>
              샘플레이트 (Hz)
              <select
                aria-label="샘플레이트 (Hz)"
                value={doc.sampleRateHz}
                onChange={(e) => apply({ ...doc, sampleRateHz: e.target.value === '44100' ? 44100 : 48000 })}
              >
                <option value={48000}>48,000</option>
                <option value={44100}>44,100</option>
              </select>
            </label>
          </>
        )}
      </div>
      {doc.kind === 'sfx' && <SoundShape doc={doc} apply={apply} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="artRow effectOutputs">
        {group.outputPaths.map((path) => {
          const entry =
            ready && p.files.find((output) => output.path === path && output.owner === 'generated')
          return (
            <div key={path}>
              <code>{path}</code>
              {entry && (
                <button
                  aria-label={path + ' 다운로드'}
                  onClick={() => {
                    if (!manipulating()) downloadOutput(entry)
                  }}
                >
                  <Download />
                </button>
              )}
            </div>
          )
        })}
        {group.status === 'failed' && (
          <>
            <span className="warning">{group.error}</span>
            <button onClick={() => retry(group)}>다시 생성</button>
          </>
        )}
      </div>
      {doc.kind === 'spark' ? (
        <SparkPreview doc={doc} view={history.sparkView} />
      ) : (
        <>
          <AudioPreview
            doc={doc}
            previous={doc.kind === 'sfx' && previous?.kind === 'sfx' ? previous : undefined}
            stopRef={previewStop}
          />
          {doc.kind === 'music' && (
            <MusicGrid doc={doc} commit={apply} gesture={gesture} view={history.musicView} />
          )}
        </>
      )}
    </div>
  )
}
