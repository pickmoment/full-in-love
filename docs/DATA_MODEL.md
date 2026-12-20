# Full in Love 데이터 모델과 저장

[제품 요구사항](../PRD.md) · [시스템 설계와 문서 안내](../DESIGN.md)

[편집기](./UX.md)에서 확정한 원본을 보관하고 [빌드](../DESIGN.md)에 고정된 버전을 전달한다. 아래 필드와 초기값은 설계 예시다. 실제 형식과 지원 범위는 [매니페스트 검증](../app/src/project/manifest.ts)과 [앱의 저장·복원 안내](../app/README.md#저장과-격리)에서 확인한다.

## 1. 프로젝트 데이터와 저장

### 1.1 파일 구조

아래는 편집용 백업을 풀었을 때의 예시다. 일반 프로젝트 ZIP과 `.love`에는 게임 루트의 파일만 넣는다.

```text
main.lua
scenes/forest.lua
assets/hero.png
assets/hero_frames.lua
assets/coin.wav
libs/anim8.lua
licenses/anim8.txt
.fullinlove/
  project.json
  packages.lock.json
  sources/hero/animation.json
  sources/hero/frame-01.png
  sources/coin/synth.json
```

프로젝트는 내부 ID로 원본을 연결하고 Lua는 상대 경로로 파일을 참조한다. 이름을 바꾸면 내부 연결은 그대로 두고, Lua 문자열 변경은 따로 검토한다. 출력 경로는 프로젝트 루트 기준의 대소문자를 구분하는 경로로 저장한다. 운영체제에 따라 같은 이름으로 취급될 수 있는 파일은 내보내기 전에 충돌을 표시한다.

### 1.2 문서 계약 예시

```ts
type Project = {
  schemaVersion: number
  id: string
  revision: number
  target: { loveVersion: string, webRuntimeId: string }
  files: Record<string, { blobHash: string, owner: "user" | "package" | "generated" }>
  assets: Record<string, {
    kind: string
    sourcePaths: string[]
    dependsOn: string[]
    outputPaths: string[]
    generatorVersion: string
  }>
  packageLockHash: string
}
```

`files`는 상대 경로, `assets`는 안정적인 ID를 키로 쓴다. 원본과 불러온 파일은 내용 해시로 실제 바이트를 찾는다. 패키지 잠금 파일에는 출처, 버전, 내용 해시, 설치 경로, 의존성, 라이선스 파일을 기록한다. 애니메이션·음악 등 종류별 문서는 각자 형식 버전을 갖는다. 재생 위치와 미완성 드래그는 게임 데이터에 저장하지 않는다.

### 1.3 저장 순서와 복구

1. 한 편집 명령이 완료되면 메모리 문서의 버전을 올린다. 연속 입력은 묶어 저장하고 실행·백업은 대기 중인 입력까지 반영한 시점 사본을 사용한다.
2. P0에서는 IndexedDB의 파일 내용, 버전별 목록, 프로젝트별 최신 버전 포인터를 하나의 쓰기 트랜잭션으로 갱신하는 방식을 우선 검증한다. 저장 성공 표시는 트랜잭션 완료 후 갱신한다.
3. 저장을 시작할 때 읽은 기준 버전과 저장소의 최신 버전이 다르면 덮어쓰기를 중단한다. P0에서는 현재 작업을 백업할 수 있게 하고, 사용자가 선택할 때만 최신본을 연다. P1에서는 복사본 저장도 제공한다.
4. 공간이 부족하면 재생성 가능한 캐시부터 정리한다. 계속 실패하면 직전 성공본을 보존하고 메모리에서 원본 백업을 만든다. 실패한 변환은 백업에 미생성으로 기록해 복원 후 다시 빌드한다.
5. 복원 시 새 ID의 임시 프로젝트에서 아래 기준으로 원본을 검증한다. 원본이 유효하면 프로젝트 목록에 등록하고 편집기를 연 뒤 필요한 산출물을 생성한다. 이전 백업과 기존 프로젝트는 건드리지 않는다.

| 복원 검사 결과 | 처리 |
|---|---|
| 지원하지 않는 문서 형식, 루트 밖 경로, 중복 경로, 사용자 파일·필수 원본의 누락 또는 해시 불일치 | 등록을 중단하고 문제 파일과 원인을 표시한다. 임시 데이터만 정리한다 |
| 생성 파일 누락·손상 또는 미생성 표시 | 원본을 열고 해당 출력 묶음을 다시 만든다. 실패하면 편집·백업은 유지하고 해당 출력이 필요한 실행과 배포를 보류한다 |
| 패키지 누락 또는 해시 불일치 | 프로젝트를 열고 잠금 파일의 버전과 경로를 표시한다. 일치하는 패키지를 복구하기 전까지 해당 패키지를 사용하는 빌드를 보류한다 |
| Lua에서 참조한 경로가 없음 | 편집기를 열고 확인된 호출 위치를 안내한다. 동적 경로는 미확인으로 둔다 |

대형 파일에 OPFS가 필요해지면 불변 파일을 먼저 쓰고 확인한 뒤 IndexedDB에서 참조를 확정한다. 두 저장소가 동시에 커밋된다고 가정하지 않는다. 최근 저장본·복제본·진행 중인 빌드가 참조하는 파일은 정리 대상에서 제외한다.

게임이 `love.filesystem`으로 쓴 기록은 [별도 저장소](RUNTIME.md#12-격리와-강제-종료)인 `gameSaves`에서 프로젝트 ID와 저장 폴더별로 관리한다. 편집 버전과 수업 진도에 영향을 주지 않으며 백업·게임 출력에서 제외한다. 백업 복원본은 빈 게임 기록으로 시작한다. 게임 기록만 초기화할 수 있으며 프로젝트 자체를 삭제하면 해당 기록도 같은 트랜잭션에서 삭제한다.

### 1.4 P0 편집 원본과 출력 계약안

각 원본 문서는 `.fullinlove/sources/<assetId>/` 아래에 두고 `schemaVersion`과 종류별 값을 기록한다. 경로는 프로젝트 루트 기준이다. 아래는 필드와 단위 제안이다. 예시의 숫자는 초기값이며 최대치가 아니다.

| 종류 | 원본에 기록할 값 | 검증과 게임 출력 |
|---|---|---|
| 픽셀 | width, height, rgbaPath | 가로·세로는 양의 정수 픽셀. 원본 RGBA PNG의 크기와 일치해야 한다. 투명 PNG 출력 |
| 애니메이션 | cellW, cellH, frames 순서 배열, fps, loop, pivotX, pivotY | 각 항목은 고유 id와 pngPath를 갖는다. 한 장 이상, 동일 크기, fps > 0. 공통 기준점은 원본 왼쪽 위 기준 픽셀. PNG 시트와 Lua 프레임 표 동시 출력 |
| 장면 | logicalW, logicalH, items 배열 | 항목별 id, assetId, x, y, pivotX, pivotY를 저장한다. x·y는 논리 좌표, 기준점은 원본 픽셀이다. P0는 좌표 복사만 지원한다 |
| 시각 효과 | colorRGBA, count, speedPxPerSec, lifetimeSec, layers?, loop? | v1은 단일 반짝임 설정을 보관한다. v2는 1~12개 레이어의 종류·시작·수명·방출·색·크기·운동·강도·활성 상태와 그림·소리 경로를 저장한다. 기존 PNG 경로와 같은 이름으로 Lua 재생 모듈을 출력한다 |
| 효과음 | preset, waveform, pitchHz, durationSec, sampleRateHz, shape?, delayMs?, muted?, layers? | 첫 소리는 최상위에 둔다. v1은 기본음, v2는 shape, v3는 추가 레이어 최대 3개·시작 지연·음소거·톱니파를 지원한다. 모든 레이어를 같은 샘플레이트로 합쳐 PCM WAV로 출력한다 |
| 음악 | instrument, bpm, notes, loopStartBeat, loopEndBeat, sampleRateHz, bars?, tracks?, gainPercent?, muted?, sections?, introOnce? | v1 사인파 한 마디를 유지한다. v2는 1~8마디, 최상위 트랙과 추가 트랙 최대 5개, 음량 0~100%, 음소거, 음표별 세기를 지원한다. v3는 최대 128마디·16트랙, 구간 이름과 인트로 1회 재생을 지원한다. 40~240 BPM, 44,100 또는 48,000Hz의 반복 구간을 출력 경로 확장자에 따라 모노 OGG Vorbis 또는 PCM WAV로 출력한다 |

`sections`는 겹치지 않는 구간을 시작순으로 저장한다. 각 구간은 0부터 세는 마디 번호 `start`와 `end`, 1~32자의 `name`을 가진다. 시작 마디는 포함하고 끝 마디는 제외한다. `introOnce`가 참이면 `loopStartBeat`가 0보다 커야 한다. 출력 경로 첫 항목은 반복 본편이며 두 번째 항목은 확장자 앞에 `-intro`를 붙인 인트로다.

음악은 한 마디가 4박이다. 각 트랙은 `instrument`, `notes`와 선택적인 `gainPercent`, `muted`를 쓴다. 음표는 MIDI 번호 `midiNote`(0~127, 드럼은 36~41), 곡 시작 기준 `startBeat`, 마디를 넘지 않는 양수 `lengthBeats`, 선택적인 세기 `velocity`(1~150%, 기본 100%)로 구성된다. 위치·길이와 반복 경계는 0.25박 단위다. 트랙별로 한 마디당 최대 2,048개를 시작점과 음높이 순으로 정렬하며 같은 트랙에서 같은 높이의 음표가 겹치지 않는다. 코드 추천, 개별 듣기, 악보 선택은 원본에 기록하지 않는다.

P0 애니메이션은 왼쪽부터 한 줄로 배치하고 프레임별 시간은 `1 / fps`초로 기록한다. 2장의 형식에 페이지 하나, 잘림 값 0, 동작 하나와 반복 여부를 쓴다. 기준 예제는 생성된 Lua 표를 읽어 프레임을 만들므로 프레임을 추가해도 사용자 코드의 상수를 고칠 필요가 없다. [PRD](../PRD.md) 4.2절처럼 숫자를 직접 삽입한 파일에는 차이만 제안한다.

백업 목록에는 출력 묶음별로 원본 버전과 생성 상태(`ready`, `pending`, `failed`)를 남긴다. 현재 원본과 일치하는 성공본만 `ready`로 기록한다. 나머지는 출력 파일 없이 저장할 수 있다. 수동 관리로 전환한 파일은 사용자 파일로 검증하며 자동 재생성하지 않는다.

### 1.5 제작 도구 원본

- 기존 그림에는 선택적인 `design` 생성 설정을, 애니메이션 프레임에는 `pivot`과 `hitbox`를 추가할 수 있다. 생략하면 기존 발 중앙 기준점과 판정 영역 없음으로 연다. 편집한 픽셀은 별도 PNG 원본에 유지한다.
- `fullinlove-kit-1`은 원본 한 개와 Lua 출력 한 개를 갖는다. 원본 경로는 `.fullinlove/sources/<id>/<kind>.json`이다. 문서에 `schemaVersion: 1`, `id`, 프로젝트 상대 출력 경로 `path`, 종류별 `data`를 저장한다. ID와 경로가 그룹에 등록된 값과 일치해야 한다.
- `data.kind`는 world, side, ui, story, data, cue, light, catalog 중 하나다. 월드는 지형과 통행 금지 행, 타일, 오브젝트, 카메라, 시작점, 출입구를 보관한다. UI·스토리·데이터·이벤트·조명·규칙 표는 각각 위젯, 장면, 데이터 행, 조건·소리·효과, 조명 설정, 게임 규칙을 보관한다. PNG·음원·글꼴·애니메이션 표 참조는 프로젝트 경로다. 게임 실행 중의 재생 시간, 획득 여부와 열린 대화는 원본에 쓰지 않는다.
- 횡스크롤 지도 `side.json`은 너비, 추락선, 이동 속도, 점프 초속, 중력과 고유 ID가 있는 발판(`platforms`)·물체(`markers`)를 각각 최대 512개 저장한다. [검증과 좌표 범위](../app/src/project/side-map.ts)는 저장과 복원에서 같다. 시작점·도착점과 깃발 배치가 미완성인 지도도 저장한다. 전체 시험과 Lua 초기화 시 배치를 확인한다.
- 기존 장면 배치 원본은 계속 장면 편집기에서 연다. 월드로 복사할 때 사용 중인 경로를 해석하고 새 문서에 기록한다. 백업 복원은 등록된 원본을 검증하고 게임용 출력을 재생성한다.

## 2. 프레임 계약

동작 순서와 이미지 저장 위치를 분리한다. 같은 그림을 여러 번 재생해도 프레임별 표시 시간과 이벤트를 보존한다. 아래는 투명 여백이 제거된 한 프레임을 담은 Lua 출력 예시다.

```lua
return {
  pages = { "assets/hero.png" },
  frames = {
    { page = 1, x = 2, y = 2, w = 24, h = 28,
      originalW = 32, originalH = 32, trimX = 4, trimY = 4,
      pivotX = 16, pivotY = 32 }
  },
  clips = {
    idle = { loop = true, frames = { { frame = 1, duration = 0.125 } } }
  }
}
```

페이지와 프레임 번호는 Lua의 1부터 시작하고 픽셀 좌표는 0부터 센다. 시간 단위는 초다. 배율 1에서 Quad의 그리기 원점은 `(pivotX - trimX, pivotY - trimY)`다. 예시에서는 (12, 28)이므로 여백을 잘라도 발 위치가 유지된다. 완전히 빈 프레임은 그리기만 건너뛴다. 불규칙한 아틀라스에 균일한 격자용 코드를 제안하지 않는다.
