import { useEffect, useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import {
  audible,
  composeSfx,
  maxVoices,
  sfxPresets,
  soundVoices,
  type Sfx,
  type SfxShape,
  type SfxVoice,
  type Waveform,
} from '../project/effects.ts'
import { waveTypes, waveNames, soundLessons } from '../project/sound-lessons.ts'
import { NumberField } from './number.tsx'
import { SoundTimeline, type SoundView } from './sound-timeline.tsx'
import './sound-editor.css'

const waves = {
  sine: ['맑고 둥근 소리', 'M0 12 C8 -2 16 -2 24 12 S40 26 48 12'],
  triangle: ['살짝 날이 선 부드러운 소리', 'M0 12 L12 2 36 22 48 12'],
  square: ['또렷한 전자 소리', 'M0 12 V3 H24 V21 H48 V12'],
  saw: ['거칠고 밝은 소리', 'M0 21 L24 3 V21 L48 3 V21'],
} as const
type SoundProps = { doc: Sfx; listen: (sound: Sfx) => void }

function solo(doc: Sfx, voice: SfxVoice) {
  return composeSfx(doc, [{ ...voice, muted: false, delayMs: 0 }])
}

export function SoundIntro({ doc, listen }: SoundProps) {
  const voices = soundVoices(doc)
  return (
    <div className="soundIntro">
      <p>
        {voices.length === 1
          ? '한 소리로 시작해요. 만든 뒤 레이어를 추가해 다른 파형을 겹칠 수 있어요.'
          : '각 버튼으로 한 겹씩 들어 보고, 듣기로 합친 소리와 비교해 보세요. 만든 뒤에는 소리 만드는 법에서 단계별로 연습할 수 있어요.'}
      </p>
      {voices.length > 1 && (
        <div className="artRow">
          {voices.map((voice, i) => (
            <button key={i} type="button" onClick={() => listen(solo(doc, voice))}>
              <Play />
              {i + 1} · {waveNames[voice.waveform]}파 {voice.pitchHz} Hz
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SoundLesson({ doc, listen, apply }: SoundProps & { apply: (s: Sfx) => void }) {
  const [topic, setTopic] = useState<keyof typeof soundLessons>(doc.preset === 'slam' ? 'slam' : 'treasure')
  const lessons = soundLessons[topic]
  const [step, setStep] = useState(0)
  const [picked, pick] = useState<number>()
  useEffect(() => {
    if ((doc.preset === 'treasure' || doc.preset === 'slam') && doc.preset !== topic) {
      setTopic(doc.preset)
      go(0)
    }
  }, [doc.preset])
  const lesson = lessons[step]
  const choice = picked === undefined ? undefined : lesson.choices[picked]
  const example = (voices: SfxVoice[]) => composeSfx({ ...doc, preset: topic }, voices)
  function go(index: number) {
    setStep(index)
    pick(undefined)
  }
  return (
    <details className="soundLesson" open>
      <summary>처음이라면 · 소리 만드는 법</summary>
      <div className="artRow">
        <label>
          따라 만들기
          <select
            aria-label="따라 만들기"
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value as keyof typeof soundLessons)
              go(0)
            }}
          >
            <option value="treasure">보물 획득음</option>
            <option value="slam">묵직한 충돌음</option>
          </select>
        </label>
      </div>
      <div className="artRow">
        {lessons.map(({ title }, i) => (
          <button key={title} aria-pressed={i === step} onClick={() => go(i)}>
            {i + 1}. {title}
          </button>
        ))}
      </div>
      <p>{lesson.tip}</p>
      <div className="artRow soundExamples">
        {lesson.choices.map(({ name, voices }, i) => (
          <button
            key={name}
            aria-pressed={picked === i}
            onClick={() => {
              pick(i)
              listen(example(voices))
            }}
          >
            {step === 0 ? (
              <svg viewBox="0 0 48 24" aria-hidden="true">
                <path d={waves[voices[0].waveform][1]} />
              </svg>
            ) : (
              <Play />
            )}
            {name}
          </button>
        ))}
      </div>
      <div className="artRow">
        {!choice ? (
          <small>예시를 눌러 들어 보세요. 편집한 소리는 그대로예요.</small>
        ) : (
          <button onClick={() => apply(example(choice.voices))}>이 예시로 전체 교체</button>
        )}
        {step < lessons.length - 1 && (
          <button className="push" onClick={() => go(step + 1)}>
            다음 · {lessons[step + 1].title} →
          </button>
        )}
      </div>
    </details>
  )
}

const recipes: { name: string; voice: SfxVoice }[] = [
  { name: '높은 울림', voice: sfxPresets.treasure.layers![0] },
  {
    name: '낮은 타격',
    voice: {
      waveform: 'sine',
      pitchHz: 180,
      durationSec: 0.24,
      shape: { endPitchHz: 50, gainPercent: 45, releaseMs: 210 },
    },
  },
  {
    name: '짧은 잡음',
    voice: {
      waveform: 'triangle',
      pitchHz: 260,
      durationSec: 0.08,
      shape: { noisePercent: 100, gainPercent: 28, releaseMs: 76 },
    },
  },
  {
    name: '공기 가르기',
    voice: {
      waveform: 'saw',
      pitchHz: 450,
      durationSec: 0.28,
      shape: { noisePercent: 75, gainPercent: 22, endPitchHz: 80, attackMs: 75, releaseMs: 180 },
    },
  },
]
const noteNames = ['도', '레', '미', '파', '솔', '라', '시', '높은 도']
const notes = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25]
function bounds(min: number, max: number) {
  return { min, max, accepts: (v: number) => v >= min && v <= max, message: min + '–' + max }
}

function VoiceControls({
  voice: v,
  save,
  playNote,
}: {
  voice: SfxVoice
  save: (v: SfxVoice) => void
  playNote: (v: SfxVoice) => void
}) {
  const shape = (patch: SfxShape) => save({ ...v, shape: { ...v.shape, ...patch } })
  const end = v.shape?.endPitchHz ?? v.pitchHz
  const length = v.durationSec * 1000
  const noise = v.shape?.noisePercent ?? 0
  const [target, setTarget] = useState('start')
  const [octave, setOctave] = useState(1)
  return (
    <div className="voiceControls">
      <div className="artRow effectProperties">
        <label>
          파형
          <select
            aria-label="파형"
            value={v.waveform}
            onChange={(e) => save({ ...v, waveform: e.target.value as Waveform })}
          >
            {waveTypes.map((w) => (
              <option value={w} key={w}>
                {waveNames[w]}파
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label="시작 지연 (ms)"
          value={v.delayMs ?? 0}
          rule={bounds(0, 2000)}
          save={(delayMs) => save({ ...v, delayMs })}
        />
        <NumberField
          label="길이 (초)"
          value={v.durationSec}
          rule={bounds(0.02, 2)}
          save={(durationSec) => save({ ...v, durationSec })}
        />
        <NumberField
          label="음량 (%)"
          value={v.shape?.gainPercent ?? 65}
          rule={bounds(0, 100)}
          save={(gainPercent) => shape({ gainPercent })}
        />
        <NumberField
          label="노이즈 (%)"
          value={noise}
          rule={bounds(0, 100)}
          save={(noisePercent) => shape({ noisePercent })}
        />
        <small>
          {noise === 100
            ? '잡음만 들려요. 음높이를 들으려면 노이즈를 낮추세요.'
            : waves[v.waveform][0] + '예요. 노이즈를 올리면 바람이나 충돌처럼 거칠어져요.'}
        </small>
      </div>
      <div className="artRow effectProperties">
        <NumberField
          label="음높이 (Hz)"
          value={v.pitchHz}
          rule={bounds(20, 8000)}
          save={(pitchHz) => save({ ...v, pitchHz })}
        />
        <span>→</span>
        <NumberField
          label="끝 음높이 (Hz)"
          value={end}
          rule={bounds(20, 8000)}
          save={(endPitchHz) => shape({ endPitchHz })}
        />
        <button onClick={() => shape({ endPitchHz: undefined })}>일정하게</button>
        <small>
          {end === v.pitchHz
            ? '높이가 일정해요. 끝을 올리면 점프, 낮추면 낙하 느낌이 나요.'
            : end > v.pitchHz
              ? '점점 높아져요. 점프나 획득에 어울려요.'
              : '점점 낮아져요. 낙하나 실패에 어울려요.'}
        </small>
        <div className="noteKeys">
          <select aria-label="음계 적용 위치" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="start">시작음</option>
            <option value="end">끝음</option>
          </select>
          <select aria-label="음역" value={octave} onChange={(e) => setOctave(+e.target.value)}>
            <option value={0.5}>낮게</option>
            <option value={1}>보통</option>
            <option value={2}>높게</option>
          </select>
          {notes.map((hz, i) => {
            const pitch = +(hz * octave).toFixed(2)
            return (
              <button
                key={i}
                title={pitch + ' Hz'}
                aria-pressed={(target === 'start' ? v.pitchHz : end) === pitch}
                onClick={() =>
                  playNote(
                    target === 'start'
                      ? { ...v, pitchHz: pitch }
                      : { ...v, shape: { ...v.shape, endPitchHz: pitch } },
                  )
                }
              >
                {noteNames[i]}
              </button>
            )
          })}
        </div>
      </div>
      <div className="artRow effectProperties">
        <NumberField
          label="페이드 인 (ms)"
          value={v.shape?.attackMs ?? Math.min(5, length / 4)}
          rule={bounds(0, 2000)}
          save={(attackMs) => shape({ attackMs })}
        />
        <NumberField
          label="페이드 아웃 (ms)"
          value={v.shape?.releaseMs ?? Math.min(10, length / 4)}
          rule={bounds(0, 2000)}
          save={(releaseMs) => shape({ releaseMs })}
        />
        <small>
          시작 지연만큼 기다린 뒤 {Number(length.toFixed(2))}ms 동안 울려요. 페이드 인은 커지는 시간, 아웃은
          작아지는 시간이에요.
        </small>
      </div>
    </div>
  )
}

export function SoundEditor({
  doc,
  listen,
  apply,
  gesture,
  voiceSamples,
}: SoundView & SoundProps & { apply: (d: Sfx) => void }) {
  const [index, setIndex] = useState(0)
  const [recipe, setRecipe] = useState(0)
  const [note, setNote] = useState<SfxVoice>()
  // Play after the document change has stopped the previous preview.
  useEffect(() => {
    if (!note) return
    listen(solo(doc, note))
    setNote(undefined)
  }, [note, doc, listen])
  useEffect(() => setIndex(0), [doc.preset])
  const voices = useMemo(() => soundVoices(doc), [doc])
  const selected = Math.min(index, voices.length - 1)
  const active = voices[selected]
  const full = voices.length >= maxVoices
  function change(i: number, voice: SfxVoice) {
    apply(
      composeSfx(
        doc,
        voices.map((v, j) => (j === i ? voice : v)),
      ),
    )
  }
  function append(voice: SfxVoice) {
    apply(composeSfx(doc, [...voices, voice]))
    setIndex(voices.length)
  }
  return (
    <div className="soundEditor">
      <SoundLesson
        doc={doc}
        listen={listen}
        apply={(sound) => {
          apply(sound)
          setIndex(0)
        }}
      />
      <SoundTimeline
        voices={voices}
        selected={selected}
        select={setIndex}
        change={change}
        solo={(v) => listen(solo(doc, v))}
        play={() => listen(doc)}
        gesture={gesture}
        voiceSamples={voiceSamples}
      />
      <div className="artRow">
        <select
          disabled={full}
          aria-label="추가할 소리"
          value={recipe}
          onChange={(e) => setRecipe(+e.target.value)}
        >
          {recipes.map(({ name }, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <button disabled={full} onClick={() => append(recipes[recipe].voice)}>
          + 레이어 추가
        </button>
        <button disabled={full} onClick={() => append({ ...active, muted: false })}>
          복제
        </button>
        <button
          disabled={voices.length === 1}
          onClick={() => {
            apply(
              composeSfx(
                doc,
                voices.filter((_, i) => i !== selected),
              ),
            )
            setIndex(Math.max(0, selected - 1))
          }}
        >
          레이어 삭제
        </button>
      </div>
      {!voices.some(audible) && (
        <p role="status" className="warning">
          모든 소리가 꺼졌어요. 음소거를 풀고 음량을 올려 보세요.
        </p>
      )}
      <div className="artRow">
        <strong>{selected + 1}번 소리 편집</strong>
        <button onClick={() => listen(solo(doc, active))}>이 소리만 듣기</button>
        <span>{active.muted ? '전체에서 제외됨' : audible(active) ? '전체에 적용 중' : '음량 0%'}</span>
      </div>
      <VoiceControls
        key={selected}
        voice={active}
        save={(voice) => change(selected, voice)}
        playNote={(voice) => {
          change(selected, voice)
          setNote(voice)
        }}
      />
    </div>
  )
}
