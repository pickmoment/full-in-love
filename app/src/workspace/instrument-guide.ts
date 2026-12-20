import { arrange, isBass, isKit, type Instrument } from '../project/music.ts'
import { pattern, percussion } from '../project/music-patterns.ts'
import type { Music } from '../project/effects.ts'

export const guide: Record<Instrument, string> = {
  piano: '대화와 타이틀 화면에 잘 어울려요. 낮은 화음과 높은 가락을 나눠 보세요.',
  keys: '도시의 밤이나 상점에서 엇박 화음을 부드럽게 깔아 보세요.',
  celesta: '밤하늘과 마법 장면에 높은 음을 띄엄띄엄 놓아 보세요.',
  marimba: '퍼즐에 짧고 둥근 음을 반복하고 중간에 한 박씩 쉬어 보세요.',
  bell: '아이템이나 별빛을 표현할 때 높은 가락 끝에 한두 음을 더해 보세요.',
  nylon: '마을의 편안한 반주에 화음을 한 음씩 풀어 보세요.',
  steel: '산책과 여행 장면에서 2·4박에 짧은 화음을 넣어 보세요.',
  clean: '해변과 도시에서 베이스 사이에 짧은 엇박 화음을 넣어 보세요.',
  drive: '레이싱과 전투에 단선율이나 근음과 5도만 쌓은 강한 화음을 써 보세요.',
  violin: '모험의 주제 선율에 긴 음과 짧은 연결음을 섞어 보세요.',
  cello: '위기나 회상 장면에서 낮고 긴 선율을 맡겨 보세요.',
  pizz: '잠입이나 장난스러운 장면에 튕기는 짧은 음이 어울려요.',
  harp: '숲과 유적에 분산 화음을 낮은 음부터 차례로 놓아 보세요.',
  strings: '탐험이나 전투의 뒷배경에 낮은 음량으로 긴 화음을 깔아 보세요.',
  choir: '신전과 보스 등장 장면에 한 마디씩 길게 화음을 이어 보세요.',
  flute: '초원과 숲을 그릴 때 높은 가락 사이에 숨 쉴 틈을 두세요.',
  clarinet: '마을이나 추리 장면에 중간 음역의 부드러운 가락이 어울려요.',
  trumpet: '승리와 출격 장면에서 짧은 팡파르로 강조해 보세요.',
  horn: '성이나 전장에 낮고 힘 있는 주제 선율을 넣어 보세요.',
  upright: '마을과 재즈풍 반주에서 1박과 3박을 짚어 보세요.',
  finger: '밴드와 레이싱 음악에서 킥 사이를 움직이는 저음으로 채워 보세요.',
  bass: '아케이드와 댄스 음악에서 킥에 맞춰 저음을 반복해 보세요.',
  kit: '밴드와 탐험 음악에서 하이햇을 약하게 두고 스네어를 강조해 보세요.',
  drums: '리듬 게임에 일정한 킥과 엇박 하이햇을 더해 보세요.',
  chip: '레트로 액션에 빠른 가락을 작게 얹어도 잘 들려요.',
  pluck: '아케이드에서 짧게 끊어지는 음으로 리듬을 살려 보세요.',
  pad: '우주와 꿈 장면에 길게 번지는 화음을 작게 깔아 보세요.',
  sine: '배음 없는 사인파예요. 다른 악기를 받치는 낮은 음에 작게 섞어 보세요.',
}
export function audition(song: Music, instrument: Instrument) {
  const shift = isBass(instrument) ? -24 : instrument === 'cello' || instrument === 'horn' ? -12 : 0
  const notes = isKit(instrument)
    ? percussion('rush')
    : pattern('tune', 'C').map((n) => ({ ...n, midiNote: n.midiNote + shift }))
  return {
    ...arrange(song, [{ instrument, gainPercent: 55, notes }]),
    bpm: 108,
    sections: undefined,
    introOnce: undefined,
    bars: 1,
    loopStartBeat: 0,
    loopEndBeat: 4,
  }
}
