import { sfxPresets, type SfxVoice, type Waveform } from './effects.ts'

type Lesson = { title: string; tip: string; choices: { name: string; voices: SfxVoice[] }[] }
export const waveNames = { sine: '사인', triangle: '삼각', square: '사각', saw: '톱니' } as const
export const waveTypes = Object.keys(waveNames) as Waveform[]
const { layers: overtones, ...melody } = sfxPresets.treasure
const sustained: SfxVoice = { ...melody, shape: { gainPercent: 40, attackMs: 3, releaseMs: 5 } }
const rising: SfxVoice = { ...sustained, shape: { ...sustained.shape, endPitchHz: 784 } }
const treasure: Lesson[] = [
  {
    title: '파형',
    tip: '같은 높이의 도(523 Hz)를 들어 보세요. 파형은 공기가 진동하는 모양이에요. 사인파는 맑고, 사각파와 톱니파는 더 날카롭게 들려요.',
    choices: waveTypes.map((waveform) => ({
      name: waveNames[waveform] + '파',
      voices: [{ ...sustained, waveform }],
    })),
  },
  {
    title: '음높이',
    tip: 'Hz는 1초에 진동하는 횟수예요. 숫자가 클수록 높아져요. 삼각파의 끝을 솔(784 Hz)로 올려 획득음을 만들어 보세요. 낮추면 실패음에 어울려요.',
    choices: [
      { name: '도 유지', voices: [sustained] },
      { name: '도 → 솔 ↗', voices: [rising] },
      { name: '도 → 낮은 도 ↘', voices: [{ ...rising, shape: { ...rising.shape, endPitchHz: 262 } }] },
    ],
  },
  {
    title: '끝맺음',
    tip: '페이드 아웃은 소리가 작아지는 시간이에요. 160ms짜리 상승음의 끝을 95ms 동안 줄여 보세요. 끝이 부드럽게 사라져요. 1,000ms는 1초예요.',
    choices: [
      { name: '짧게 5ms', voices: [rising] },
      { name: '부드럽게 95ms', voices: [melody] },
    ],
  },
  {
    title: '겹치기',
    tip: '첫 음이 끝나기 전 95ms와 135ms에 높은 사인파를 더해요. 뒤에 남는 두 음이 보석의 반짝임을 만들어요. 세 겹을 적용한 뒤 하나씩 꺼 보세요.',
    choices: [
      { name: '첫 음만', voices: [melody] },
      { name: '두 겹', voices: [melody, overtones![0]] },
      { name: '세 겹', voices: [melody, ...overtones!] },
    ],
  },
]

const { layers: impacts, ...thump } = sfxPresets.slam
const [crack, aftershock] = impacts!
const low: SfxVoice = {
  waveform: 'sine',
  pitchHz: 185,
  durationSec: thump.durationSec,
  shape: { gainPercent: 68, attackMs: 2, releaseMs: 255 },
}
const slam: Lesson[] = [
  {
    title: '무게',
    tip: '같은 사인파도 낮을수록 묵직하게 들려요. 740 Hz에서 두 옥타브 낮춘 185 Hz를 들어 보세요. 한 옥타브 낮추면 진동수가 절반이 돼요.',
    choices: [
      { name: '가볍게 740 Hz', voices: [{ ...low, pitchHz: 740 }] },
      { name: '묵직하게 185 Hz', voices: [low] },
    ],
  },
  {
    title: '떨어지기',
    tip: '끝을 42 Hz로 낮춰 보세요. 처음에 세게 울렸다가 낮아지고 작아지면서 바닥을 치는 느낌이 생겨요. 작은 스피커에서는 낮은 끝음이 잘 안 들릴 수 있어요.',
    choices: [
      { name: '높이 유지', voices: [low] },
      { name: '185 → 42 Hz', voices: [thump] },
    ],
  },
  {
    title: '잡음',
    tip: '물체가 부딪히는 순간은 여러 진동이 섞여 불규칙해요. 65ms의 짧은 사각파에 노이즈를 더해 표면이 부딪히는 소리를 만들어 보세요.',
    choices: [
      { name: '사각파만', voices: [{ ...crack, shape: { ...crack.shape, noisePercent: 0 } }] },
      { name: '노이즈 86%', voices: [crack] },
    ],
  },
  {
    title: '겹치기',
    tip: '낮은 사인파와 거친 소리를 동시에 시작하면 충격이 또렷해져요. 54ms 뒤에 더 조용한 삼각파를 더해 한 번 더 떨리는 느낌을 줘요.',
    choices: [
      { name: '낮은 음만', voices: [thump] },
      { name: '충격 더하기', voices: [thump, crack] },
      { name: '떨림까지', voices: [thump, crack, aftershock] },
    ],
  },
]
export const soundLessons = { treasure, slam }
