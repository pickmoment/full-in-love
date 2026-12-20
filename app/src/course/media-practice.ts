import { assetProject } from './asset-practice.ts'
import { groupFor, readArt } from '../project/art.ts'
import { audible, effectGroupFor, readEffect, soundVoices } from '../project/effects.ts'
import { isKit, musicTracks, trackOn } from '../project/music.ts'
import { raster } from '../project/png.ts'
import type { Entry, Project } from '../project/model.ts'

export const mediaTitle = '달 기지의 신호 연출'

export async function mediaProject() {
  const p = await assetProject()
  delete p.assetCourse
  p.name = mediaTitle
  return p
}

const sample = 'assets/gem.png'
const signal = 'assets/glint.png'
const pickup = 'assets/pickup.wav'
const score = 'assets/loop.ogg'
const burst = 'assets/spark.png'

export const mediaSteps = [
  {
    title: '별에 작은 반사광 그리기',
    path: sample,
    task: '표본인 별을 더 정교하게 그려요. ‘크기 조절’에서 비율을 고정하고 32px를 눌러 ‘크기 적용’을 선택하세요. 연필의 브러시 크기를 1로 두고 별 위에 밝은 점을 하나 찍어 보세요.',
    tip: '16×16을 두 배로 키우면 원래 한 점이 2×2칸이 돼요. 격자를 켜고 네 칸 중 한 칸만 다른 색으로 칠해 보세요.',
    check: '게임에서 별의 크기는 그대로인데 더 작은 빛을 그릴 수 있나요?',
  },
  {
    title: '가장 높은 곳에서 잠깐 멈추기',
    path: signal,
    task: '별 옆에 떠 있는 보석의 3번 프레임을 선택하고 ‘복제’를 한 번 누르세요. FPS를 10으로 바꾸고 ‘반복’을 켠 채 재생하세요.',
    tip: '‘이전 그림 겹치기’로 3번과 4번을 비교하세요. 같은 그림을 연달아 보여 주면 그 자세만 두 배 오래 유지돼요.',
    check: '다섯 장을 0.5초에 한 번씩 돌면서 꼭대기에서 0.2초 머무르나요?',
  },
  {
    title: '짧은 클릭을 상승음으로 바꾸기',
    path: pickup,
    task: '1번 소리 편집에서 음높이를 440Hz, 끝 음높이를 880Hz로 바꾸세요. 길이는 0.16초로 늘리고 페이드 아웃을 100ms로 맞추세요.',
    tip: '주파수가 두 배가 되면 한 옥타브 높아져요. ‘이 소리만 듣기’로 끝이 부드럽게 잦아드는지 비교하세요.',
    check: '처음에는 또렷하고 끝으로 갈수록 높고 작아지는 소리가 들리나요?',
  },
  {
    title: '두 번째 음으로 여운 남기기',
    path: pickup,
    task: '‘높은 울림’을 골라 ‘+ 레이어 추가’를 누르세요. 2번의 시작 지연을 160ms, 음량을 25%로 바꾸세요.',
    tip: '1번 길이 0.16초는 160ms예요. 타임라인에서 1번의 끝과 2번의 시작을 맞추면 두 음이 한 신호처럼 이어져요.',
    check: '두 레이어를 모두 켜고 들어 보세요. 상승음이 끝난 뒤 더 높은 종소리가 작게 남나요?',
  },
  {
    title: '가락과 박자의 균형 맞추기',
    path: score,
    task: '편곡표에서 1번 트랙을 누르세요. ‘트랙 설정’에서 악기를 ‘맑은 벨’로 바꾸고 음량을 45%로 맞추세요. 4번 드럼 트랙은 음량을 30%로 낮추세요.',
    tip: '‘이 트랙만 듣기’로 각 악기를 먼저 들어 보세요. 트랙 설정은 선택한 한 마디뿐 아니라 곡 전체에 적용돼요.',
    check: '전체 곡을 들을 때 벨 소리를 따라갈 수 있고 드럼도 들리나요?',
  },
  {
    title: '첫 마디는 한 번만 들려주기',
    path: score,
    task: '‘구간 편집’을 펴서 시작 마디를 2, 끝 마디를 5로 고르세요. ‘인트로·반복’에서 ‘앞부분 1회 후 선택 구간 반복’을 누르세요.',
    tip: '한 마디는 4박이에요. 첫 4박은 loop-intro.ogg로 분리되고 4~20박은 loop.ogg에 담겨요. 원곡의 나머지 마디는 편집기에 남아요.',
    check: '상단에서 들어 보세요. 첫 마디는 한 번만 들리고 5마디가 끝나면 2마디로 돌아오나요?',
  },
  {
    title: '보석 애니메이션을 효과로 재사용하기',
    path: burst,
    task: '‘레이어 편집으로 전환’을 누르세요. 타임라인의 새 레이어 종류를 ‘픽셀·애니메이션’으로 골라 ‘레이어 추가’를 누르세요. 그림에 assets/glint.png를 연결하고 수명을 0.5초로 맞추세요.',
    tip: '‘게임에서도 반복’은 꺼 두세요. 보석 그림은 원래 FPS를 따라가므로 한 바퀴에 맞춰 사라져요. S를 눌러 이 레이어만 비교할 수 있어요.',
    check: '표본을 모은 자리에 보석이 한 번 떠올랐다 사라지나요?',
  },
  {
    title: '종소리에 맞춰 충격파 퍼뜨리기',
    path: burst,
    task: '‘충격파’ 레이어를 하나 더 추가하고 시작을 0.16초, 끝 크기를 120으로 바꾸세요. 시작 크기는 10으로 두세요.',
    tip: '타임라인 막대를 끌어 대략 옮긴 뒤 ‘시작 (초)’에 정확한 값을 입력하세요. 2번 소리의 시작 지연 160ms와 같은 순간이에요.',
    check: '게임에서 표본을 누르면 먼저 보석이 뜨고 높은 울림과 함께 원이 퍼지나요?',
  },
  {
    title: '세 번의 신호로 채집 완성하기',
    path: '',
    task: '게임을 실행하세요. 빈 곳을 누른 뒤 별 세 개를 차례로 누르세요. 마지막에는 Space로 한 판 더 시작해 보세요.',
    check: '빈 곳은 조용하고, 채집할 때만 상승음과 보석이 나타나나요? 새 판에서 점수가 0 / 3으로 돌아가나요?',
  },
]

// A larger image alone still consists entirely of uniform 2×2 blocks.
function fineDetail(data: Uint8Array) {
  for (let y = 0; y < 32; y += 2)
    for (let x = 0; x < 32; x += 2) {
      const i = (y * 32 + x) * 4
      for (const j of [i + 4, i + 128, i + 132]) {
        if (data[i + 3] !== data[j + 3]) return true
        if (data[i + 3] && [0, 1, 2].some((c) => data[i + c] !== data[j + c])) return true
      }
    }
  return false
}

function correction(p: Project, entry: Entry, index: number) {
  const path = mediaSteps[index].path
  if (path === sample || path === signal) {
    const art = readArt(p, entry)
    if (path === sample) {
      if (art.kind !== 'pixel' || art.w !== 32 || art.h !== 32) return '별 그림을 32×32px로 키워 주세요.'
      if (!fineDetail(raster(art.frames[0].bytes).data))
        return '커진 별의 한 칸에 주변과 다른 색으로 작은 점을 찍으세요.'
      return
    }
    if (art.kind !== 'animation' || art.frames.length !== 5) return '3번을 복제해 모두 다섯 장으로 맞추세요.'
    const pictures = art.frames.map((f) => raster(f.bytes).data)
    const same = (a: number, b: number) => pictures[a].every((v, i) => v === pictures[b][i])
    if (!same(2, 3) || same(1, 2) || same(3, 4) || !pictures[2].some((v, i) => i % 4 === 3 && v))
      return '3번과 4번에 같은 보석 그림을 두고 앞뒤에는 다른 자세를 놓으세요.'
    if (!art.loop || art.fps !== 10) return '반복을 켜고 FPS를 10으로 맞추세요.'
    return
  }
  const doc = readEffect(p, entry)
  if (path === pickup && doc.kind === 'sfx') {
    const [first, second] = soundVoices(doc)
    if (index === 2) {
      if (!audible(first) || first.delayMs || first.shape?.noisePercent === 100)
        return '1번 소리는 시작 지연 없이 바로 울리도록 켜고 노이즈를 줄이세요.'
      if (first.pitchHz !== 440 || first.shape?.endPitchHz !== 880)
        return '1번의 음높이를 440Hz에서 880Hz로 올려 주세요.'
      if (first.durationSec !== 0.16 || first.shape.releaseMs !== 100)
        return '1번 길이를 0.16초, 페이드 아웃을 100ms로 맞추세요.'
    } else {
      if (!second || !audible(second) || second.pitchHz <= 880 || second.shape?.noisePercent === 100)
        return '2번에 ‘높은 울림’을 추가하고 음소거를 풀어 주세요.'
      if (second.delayMs !== 160 || second.shape?.gainPercent !== 25)
        return '2번은 160ms 뒤에 25% 음량으로 시작하게 하세요.'
    }
    return
  }
  if (path === score && doc.kind === 'music') {
    const tracks = musicTracks(doc)
    const inLoop = (i: number) =>
      tracks[i] &&
      trackOn(tracks[i]) &&
      tracks[i].notes.some((n) => n.startBeat >= doc.loopStartBeat && n.startBeat < doc.loopEndBeat)
    if (index === 4) {
      if (!inLoop(0) || doc.instrument !== 'bell' || doc.gainPercent !== 45)
        return '1번 트랙에서 맑은 벨이 45% 음량으로 들리게 하세요.'
      if (!inLoop(3) || !isKit(tracks[3].instrument) || tracks[3].gainPercent !== 30)
        return '4번 드럼 트랙을 켜고 음량을 30%로 맞추세요.'
    } else {
      if (!doc.introOnce || doc.loopStartBeat !== 4 || doc.loopEndBeat !== 20)
        return '2~5마디를 선택한 뒤 ‘앞부분 1회 후 선택 구간 반복’을 누르세요.'
      if (
        !tracks.some((t) => trackOn(t) && t.notes.some((n) => n.startBeat < 4)) ||
        !tracks.some((_, i) => inLoop(i))
      )
        return '첫 마디와 반복 구간 양쪽에서 소리가 나도록 음표와 음소거를 확인하세요.'
    }
    return
  }
  if (path === burst && doc.kind === 'spark') {
    if (!doc.layers) return '‘레이어 편집으로 전환’을 눌러 반짝임에 새 레이어를 더하세요.'
    if (doc.loop) return '채집할 때 한 번만 나오도록 ‘게임에서도 반복’을 끄세요.'
    const layers = doc.layers.filter((l) => l.enabled && l.opacity > 0 && l.size > 0)
    if (index === 6) {
      const gem = layers.find((l) => l.shape === 'sprite' && l.sprite === signal && l.animation)
      if (!gem) return '픽셀·애니메이션 레이어에 assets/glint.png를 연결하고 눈을 켜세요.'
      if (gem.start !== 0 || gem.life !== 0.5) return '보석의 시작은 0초, 수명은 0.5초예요.'
    } else if (
      !layers.some((l) => l.shape === 'ring' && l.start === 0.16 && l.size === 10 && l.endSize === 120)
    )
      return '충격파를 켜고 시작 0.16초, 시작 크기 10, 끝 크기 120을 확인하세요.'
    return
  }
  return '이 단계에 맞는 편집 원본을 확인하세요.'
}

export function mediaStatus(p: Project, index: number) {
  const path = mediaSteps[index].path
  const group = path === sample || path === signal ? groupFor(p, path) : effectGroupFor(p, path)
  const entry = p.files.find((f) => f.path === group?.sourcePaths[0])
  const result = (message: string, ready = false) => ({ entry, path, message, ready })
  if (!group || !entry) return result('편집 원본을 찾을 수 없어요. ' + path)
  if (group.status !== 'ready') return result(group.error || '게임 파일을 만들고 있어요…')
  const message = correction(p, entry, index)
  return message ? result(message) : result('편집한 값이 게임 파일에 반영됐어요.', true)
}
