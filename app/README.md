# Full in Love 앱

브라우저에서 Lua를 편집하고 LÖVE 11.5 게임을 실행하는 로컬 작업실이다. [프로젝트 안내](../README.md) · [출시 상태](../docs/ROADMAP.md) · [이전 버전 검증 기록](../docs/TEST_PLAN.md#5-시험-결과-기록)

![산책 예제와 편집기](results/2026-12-18-chrome/running.png)

## 로컬 실행

Node.js 22.18 이상과 npm을 사용한다. 개발 서버는 저장소 루트에서 다음 명령으로 시작한다.

```sh
cd app
npm ci
npm run dev
```

[편집기](http://localhost:4174/)를 연다. 게임 중계 페이지는 별도 출처인 `http://localhost:4175/runner/`에 있다. Vite가 CSS 변경을 즉시 반영하고 편집기 TS·TSX 파일을 저장하면 자동으로 새로고침한다. 게임 실행기 Worker나 릴레이 코드를 바꾸면 개발 서버를 다시 시작해 실행기를 빌드한다.

정적 빌드를 확인할 때는 개발 서버를 종료하고 `app/`에서 아래 명령을 실행한다. 빌드가 런타임과 카탈로그를 먼저 검증한다. 정적 서버에서 변경을 확인하려면 다시 빌드하고 편집기를 새로고침한다.

```sh
npm test
npm run build
npm run serve:static
```

### 첫 게임 만들기

시작 화면에서 **첫 게임 만들기**를 누르면 ‘별콩 잡기’ 실습 프로젝트가 생긴다. 수업에서 할 일을 읽고, 결과를 예상하고, `main.lua`를 바꾼 뒤 실행한다. 화면에서 동작을 확인한 뒤 **확인했어요 · 다음 단계**를 누른다. 좁은 화면에서는 실행 후 **수업**으로 돌아온다.

| 단계 | 만드는 기능 | 직접 확인할 것 |
|---|---|---|
| 1~3 | 별 그리기, 위치 바꾸기, 점수 표시 | x를 늘리면 별이 오른쪽으로 움직이고 숫자 0이 보인다 |
| 4~6 | 클릭·터치, 조건문, 무작위 위치 | 빈 곳은 점수가 그대로이고 별을 누르면 1점이 오르며 별이 옮겨 간다 |
| 7~9 | 성공, 다시 시작, 보상 설계 | 5점 이상이면 성공한다. 2점씩 받으면 세 번, 3점씩 받으면 두 번 만에 성공한다 |

- **바꿀 부분 선택** 또는 **입력할 줄 만들기**로 편집 위치를 찾는다. 막히면 **힌트 보기 → 전체 예시와 비교**로 확인한다. **예시 코드 적용**은 위치를 찾을 수 있는 부분만 고치며 한 번에 실행 취소할 수 있다. 마지막 규칙은 직접 쓴다.
- 수업은 예시의 변수·함수 이름과 코드 구조를 기준으로 확인한다. 같은 동작도 다른 방식으로 작성하면 인식하지 못할 수 있다. 수업을 닫아도 편집과 내보내기는 가능하다. **수업 목록**에서 이전 단계를 복습해도 코드는 바뀌지 않는다.
- 자동 저장 후 시작 화면에서 가장 최근의 미완료 실습을 이어 간다. **새 실습 시작**은 별도 프로젝트를 만든다. 편집용 백업에 진도가 포함된다.
- 완성 화면에서 [딱 멈춰! 만들기](http://localhost:4174/next-game.html)를 연다. 빈 프로젝트에 그림과 움직임을 직접 구현하고 나만의 규칙을 추가한다. 이 도전 과제는 단계별 실행 결과를 스스로 확인한다.

개발 서버 실행 중 `app/`에서 `npm run test:course`로 Chrome에서 직접 입력, 예시 적용·취소, 진도 복원, 터치·클릭, 성공·재시작, 내보내기, 별도 브라우저 환경의 백업 복원, 좁은 화면과 두 번째 게임 예시를 확인한다.

### 응용 과정 · 슬라임과 보석비

시작 화면이나 별콩 잡기 완료 화면의 **에셋 과정 시작**을 누른다. 별도 프로젝트에서 떨어지는 보석 다섯 개를 받는 게임을 만든다. 입문 수업을 마치기 전에도 시작할 수 있다. 진행 중에는 시작 화면의 **보석비 N단계 이어하기**를 사용한다.

| 단계 | 직접 해 보는 일 | 확인할 결과 |
|---|---|---|
| 1~2 | 보석의 색이나 모양을 바꾸고 `love.load`에서 `assets/gem.png`를 읽는다 | 임시 원 대신 내 그림이 보인다 |
| 3~4 | 슬라임 점프의 FPS를 조정하고 `assets/slime_frames.lua`를 읽는다 | 슬라임이 움직인다. 방향키나 화면을 눌러 위치를 바꾼다 |
| 5~6 | `dt`로 낙하 거리를 계산하고 `math.abs`로 거리를 비교한다 | 높이 284에서 가로 거리가 36 이하일 때만 점수가 오른다 |
| 7~8 | 효과음의 높이나 길이를 바꾸고 `assets/pickup.wav`를 읽어 득점할 때 재생한다 | 놓쳤을 때는 소리가 나지 않는다 |
| 9 | 보석을 받을 때만 속도에 5~30 사이의 수를 더한다. 고정값이나 `math.random(5, 30)`을 쓸 수 있다 | 다섯 개를 모은 뒤 Space 또는 터치로 다시 시작하면 속도가 105로 돌아간다 |

그림과 소리를 만드는 단계에서는 프리셋과 출력 경로를 미리 채운다. 같은 경로의 에셋은 편집기로 다시 연다. 만드는 단계에서 원본과 생성 상태를 확인한 뒤, 연결 단계에서 코드를 바꾸고 실행한다. 두 수업 모두 게임 화면이 실행 직후 움직이지 않도록 성능 측정을 처음에는 꺼 둔다. 보석비에서는 에셋 편집 공간을 확보하려고 콘솔도 접어 둔다. 오류가 나면 **보기 → 콘솔**에서 확인한다. **수업 목록**에서 완료한 에셋 단계로 돌아가 그림이나 소리를 다시 편집할 수 있다.

- 픽셀과 애니메이션 편집기의 **맞춤**은 캔버스에 들어가는 확대율을 고른다. 가로와 세로가 모두 16px 이하면 기본으로 적용된다. **같은 색 바꾸기**는 선택한 색과 투명도가 일치하는 픽셀만 바꾼다. 미리보기를 보고 적용한다. **모든 프레임**을 골라도 한 번에 실행 취소할 수 있다.
- 애니메이션의 재생 시간은 프레임 수를 FPS로 나눈 값이다. 효과음의 **기본음 듣기**는 현재 프리셋의 기본값을, **이전 설정 듣기**는 직전 편집값을 들려준다. 두 동작 모두 편집한 값을 유지한다.
- 개발 서버 실행 중 `npm run test:rain`으로 제작·수정·실행·이어하기·편집용 백업 복원과 내보낸 PNG 시트, 프레임 표, WAV를 확인한다.

### 산책 예제 열기

1. **별을 모으는 산책 열기**를 누른다. 매번 독립 복사본을 만든다. 실행 후 방향키로 이동하고 Space로 효과음을 낸다.
2. Esc로 편집기로 돌아와 `main.lua`에서 `player.speed = 120`을 240으로 바꾼다. 자동 저장 후에도 미리보기는 다시 실행할 때까지 이전 속도를 유지한다.
3. 코드의 파일 경로를 클릭해 모듈이나 에셋을 연다. 파일 목록에서 만들기와 업로드를 사용한다. 편집기 위의 더보기 메뉴에서 현재 파일을 교체하거나 이름을 바꾸거나 삭제한다. 상단 프로젝트 이름을 누르면 프로젝트 이름 변경과 목록 이동도 가능하다.
4. 코드에서 Ctrl+Space로 자동완성을 연다. 콜백 삽입이나 에셋의 **Lua로 사용**을 선택하면 적용 전후를 비교할 수 있다. 적용 후 한 번에 실행 취소할 수 있다.
5. 콘솔에서 오류 줄을 누른다. 실행한 파일이 바뀌었으면 당시 코드와 현재 코드를 비교한다. 게임이 응답하지 않으면 상단 정지를 누른다.
6. **내보내기**에서 편집용 백업 ZIP, 외부 편집용 프로젝트 ZIP, 실행용 `.love`를 선택한다. 모든 출력은 요청 시점의 편집본을 사용한다. 시작 화면의 **백업 복원**은 편집용 백업만 지원한다. 복원본은 새 ID로 열리고 실행 버튼을 누를 때만 게임이 시작된다.

### 패널 배치

상단 **보기**에서 탐색기, 게임 미리보기, 도움말, 콘솔을 열거나 접는다. 패널 경계는 드래그하거나 Tab으로 포커스를 이동해 방향키로 조절한다. Shift와 방향키를 함께 누르면 1px 단위로 바뀐다. **에셋 집중**과 **게임 집중**을 해제하면 직전 배치로 돌아간다. 배치는 이 브라우저에 프로젝트별로 기억하며 **기본 배치로 복원**으로 초기화한다. 좁은 화면에서 탐색기는 서랍으로 열린다.

## 캐릭터와 장면

새 산책에서 **에셋 → 애니메이션 · hero_walk.png**를 열면 32×32 걷기 네 장이 표시된다. 기존 작업과 백업은 저장 당시 파일로 열린다.

1. 연필·지우개·채우기로 색을 바꾼다. 색상 옆의 A는 0~255다. 한 획을 취소하려면 드래그 중 Esc를 누른다. 확정 후에는 실행 취소와 다시 적용을 사용한다. **PNG 저장**으로 현재 프레임을 받는다.
2. **복제** 후 드래그나 앞뒤 버튼으로 순서를 바꾼다. FPS와 반복을 정한 뒤 **재생**으로 프레임만 확인한다. 상단 **실행**으로 게임에 반영한다. 시트와 프레임 표가 함께 갱신된다. 산책에는 시트를 읽는 코드가 이미 있다. 다른 프로젝트에서는 **Lua로 사용**에서 선언과 콜백 변경을 검토한다.
3. **+ 픽셀**과 **+ 애니메이션**에서 프리셋을 고르면 그림과 프레임을 보고 새 에셋을 만들 수 있다. 빈 그림과 외부 PNG로도 시작할 수 있다. 사용자 PNG의 경로와 파일 ID를 유지하려면 **기존 파일을 픽셀 원본으로 전환**을 확인한다.
4. **장면 배치**에서 그림을 고르고 배경 또는 캐릭터를 추가한다. 드래그하거나 X·Y와 에셋 배율을 입력한다. **좌표 복사** 후 `main.lua`의 `player.x, player.y = 100, 220`에서 두 숫자를 교체한다. 배율은 그리기 예를 참고해 직접 수정한다. 장면 문서는 편집용 백업에 보관된다.
5. 방향키 또는 클릭·터치로 이동한다. 처음 위치에서 오른쪽으로 가면 별 세 개와 숲 입구가 있다. 네 번째 별은 세 번째 별 위에 있다. 가기와 닫기는 Enter, 남기는 Backspace다. **장면 배치 → 대사·조건 열기**에서 `required`를 4로 바꾸고 다시 실행한다.
6. 게임 위의 출력 크기와 Fit 정책은 장면에 즉시 반영되고 다음 게임 실행 때 인자로 전달된다. 임의 프로젝트는 해당 인자를 직접 처리해야 한다. 데스크톱 예시는 `love walk.love 1024 768 integer`다. macOS에서 인자로 요청한 크기가 작업 영역을 넘으면 테두리 없는 창을 사용한다. 화면 밖까지 창이 걸칠 수 있으며 Esc로 640×360 기본 창을 복구한다. 좁은 창에서는 **파일 → 에셋**에서 제작 탭을 선택한다.

PNG는 fast-png 8.0.0으로 읽고 8비트 RGBA로 저장한다. 한 변은 8,192px, 그림이나 완성 시트 한 장은 총 4,194,304픽셀까지 지원한다. 편집 이력은 문서당 최근 80개 명령을 유지한다. 새 세션에서는 확정한 원본을 다시 연다.

Firefox의 웹 실행 중 Lua에서 `love.window.setMode`를 호출하면 고정 포트에서 OffscreenCanvas 컨텍스트 오류로 실행이 종료될 수 있다. 편집기에서 출력 크기를 바꾼 뒤 다시 실행한다. [11.5 재현 결과](results/2026-12-18-love-11.5/report.md#미리보기-성능과-런타임-제한)

## 에셋 프리셋과 복제

**에셋**에서 종류별 만들기를 열고 **프리셋**을 고른다. 픽셀과 애니메이션은 그림이나 프레임을 표시하고, 반짝임은 **다시 보기**, 효과음과 음악은 **듣기**로 확인한다. 만들기를 누르면 별도 경로에 편집 원본이 생긴다. 편집기에서 **복사본 만들기**를 누르면 현재 픽셀·프레임·설정을 새 원본으로 복제할 수 있다.

게임에는 픽셀과 애니메이션을 PNG로 내보내고, 애니메이션은 프레임 Lua 표를 함께 제공한다. 반짝임에는 PNG와 Lua 설정이 있고, 효과음과 음악에는 PCM WAV가 들어간다. 편집 원본은 편집용 백업에 포함된다.

## 레시피와 패키지

1. 탐색기의 **레시피**에서 예제를 연다. 안내한 Lua 값을 수정하고 **예제 실행**으로 비교한다. **처음으로**는 해당 변형의 정적 원본을 다시 연다.
2. 걷기 애니메이션에서는 **기본 API**와 **anim8 2.3.0**을 선택할 수 있다. **패키지 → 설치 검토 → 패키지 추가 확정**으로 현재 프로젝트에 추가한다.
3. 프로젝트에서 편집할 Lua 탭을 열어 둔다. 예제의 **내 프로젝트에서 사용**에서 사용할 에셋을 선택하고 **변경 검토 → 코드 적용**을 누른다. 필요한 에셋은 예제에서 받고 탐색기의 파일 추가로 가져올 수 있다.
4. **실행 취소**는 코드 적용 직전의 Lua를 복원한다. 설치와 파일 추가는 각각 프로젝트에 남는다. 자동 적용 위치가 모호하면 검토 화면에서 위치별 조각을 복사한다.

예제에는 별도의 편집본과 실행 기록이 있다. 프로젝트 저장 상태는 상단에 계속 표시한다. **예제 내보내기**에서 예제 사본의 백업·ZIP·`.love`를 받을 수 있다. 상단 **내보내기**는 현재 프로젝트를 사용한다.

## 저장과 격리

- IndexedDB는 브라우저 프로필과 편집기 출처에 귀속된다. 브라우저 데이터 삭제 전에는 편집용 백업을 받는다. 첫 생성은 즉시 저장한다. 편집 후 500ms가 지나면 자동 저장한다. 저장 오류가 나면 **최신 작업 백업**으로 메모리의 편집본을 회수하고 공간을 확보한 뒤 재시도한다.
- 11.5에서 기존 브라우저의 11.4 로컬 프로젝트를 열 수 있다. 새 저장과 편집용 백업에는 11.5 대상을 기록하며, 편집용 백업 가져오기는 11.5 대상 파일을 받는다.
- [저장소](src/storage/database.ts)는 SHA-256으로 원본을 구분하고 프로젝트 포인터, 버전 목록, 새 바이트를 한 트랜잭션에서 커밋한다. 다른 탭이 먼저 저장하면 자동 쓰기를 중단한다. **현재 작업 백업** 후 **최신 저장본 열기**를 선택할 수 있다. 홈의 **최근 작업**에서 프로젝트의 휴지통을 눌러 삭제하면 해당 프로젝트와 저장 이력을 지운다. 다른 프로젝트가 참조하는 파일은 보존한다. 삭제한 프로젝트를 다른 탭에서 편집 중이었다면 그 편집본을 백업할 수 있다.
- [게임 파일 목록](src/build/game.ts)은 실행 및 두 게임 출력이 공유한다. [백업](src/archive/backup.ts)은 `.fullinlove/project.json`과 `.fullinlove/packages.lock.json`, 제작 원본도 보존한다. 미완성 생성 결과는 제외한다. M2는 고정 카탈로그의 패키지를 설치한다. 지원하는 생성기가 없으면 원본과 상태를 보존하고 실행과 게임 출력을 보류한다. 누락된 패키지는 같은 경로와 해시의 파일로 복구한다.
- [중계 페이지](runner/relay.ts)는 부모 창과 출처를 확인한 뒤 전용 MessagePort를 받아 실행마다 Worker를 만든다. 편집기는 캔버스와 게임 파일 사본, 실행 식별자만 넘긴다. 정지 시 입력과 오디오를 즉시 차단한다. 500ms 안에 Worker가 응답하지 않으면 중계 페이지가 종료하고 응답한다. 추가 500ms 동안 종료가 확인되지 않으면 채널과 프레임을 폐기하고 종료 미확인을 기록한다. 게임 세이브는 매 실행 새 MEMFS를 사용한다.
- 게임 영역의 **성능 측정**은 현재 실행 버전의 FPS와 완료 프레임 간격 중앙값·P95를 표시한다. 출력 크기 변경, 탭 숨김·복귀, 새 실행에서 표본을 다시 모은다. 고정 웹 포트에서는 신뢰할 수 있는 런타임 통계 연결점이 없어 드로우콜과 텍스처 메모리를 측정 불가로 표시한다. [측정 계약](../docs/M5_INTEGRATION_RELEASE.md#2-게임-미리보기의-성능-계약)
- 경로만 다른 동일 출처에 두 빌드를 올리지 않는다. 기본 출처 변경 시 빌드 환경의 `VITE_EDITOR_URL`, `VITE_RUNNER_URL`과 정적 서버의 `frame-ancestors`를 함께 맞춘다. `dist/editor`는 `/`, `dist/runner`는 `/runner/` 아래 제공한다. 실제 외부 호스팅과 재배포는 미검증이다.

## 재현 시험

정적 서버가 실행 중인 상태에서 별도 터미널의 `app/`에서 실행한다. 기본 브라우저 시험은 설치된 Google Chrome의 격리된 임시 프로필을 사용한다. 출력 경로는 기본 `test-output/`이며 `M1_RESULTS`로 바꿀 수 있다.

```sh
npm run test:e2e
npm run test:layout
npm run test:asset-presets
npx playwright install firefox
npm run test:port
npm run test:m3
npm run test:m3:transfer
npm run test:m3:desktop -- /Applications/love.app/Contents/MacOS/love
npm run test:transfer
npm run test:desktop -- /Applications/love.app/Contents/MacOS/love
node scripts/source-hash.mjs
npm run test:recipes
M2_PROJECT_RESULTS=test-output/m2 npm run test:packages -- /Applications/love.app/Contents/MacOS/love
M2_BROWSER=firefox M2_RESULTS=test-output/m2-firefox npm run test:recipes
M2_BROWSER=firefox M2_RESTORE_FROM=test-output/m2/walk-m2.backup.zip M2_RESULTS=test-output/m2-transfer npm run test:recipes
npm run test:m4
npm run test:m4:interactions
npm run test:m4:port
M4_BROWSER=firefox M4_PORT_RESULTS=test-output/m4-port-firefox npm run test:m4:port
M4_BROWSER=firefox M4_RESTORE_FROM=test-output/m4/walk.backup.zip M4_RESULTS=test-output/m4-firefox npm run test:m4
npm run test:m4:desktop -- /Applications/love.app/Contents/MacOS/love
```

- [M3 통합 시험](tests/e2e/m3.mjs)은 새 산책에서 편집한 결과를 `test-output/m3/`에 저장한다. Firefox 이식과 데스크톱 시험은 이 결과를 사용한다. M1·M2 회귀에서는 [이전 산책](templates/walk)을 백업으로 열어 당시 파일과 비교한다.
- [M4 통합 시험](tests/e2e/m4.mjs)은 에셋 탭에서 반짝임, 세 효과음, 음악을 편집한다. 내려받은 WAV의 PCM과 편집기 재생 버퍼를 대조하고 Chrome 백업을 새 Firefox 프로필에서 복원한다. [포트 시험](tests/e2e/m4-port.mjs)은 별 획득 호출 수와 반복 버퍼, 강제 정지를 계측한다. [조작 시험](tests/e2e/m4-interactions.mjs)은 길이·반복 구간 드래그와 미리 듣기 중지, [데스크톱 시험](tests/desktop/m4.mjs)은 ZIP 폴더·.love와 LÖVE 오디오 API를 검증한다.
- [Chrome 시험](tests/e2e/browser.mjs)은 실제 Worker와 IndexedDB, 두 탭, ZIP 다운로드를 사용한다. 트랜잭션 중단과 용량 예외 주입을 구분한다. 마지막에는 원본 [M0 시험본](../spikes/m0/fixture)을 별도로 가져와 시간을 비교한다. M0 디렉터리는 회귀 시험에만 필요하다.
- [Firefox 이식 시험](tests/e2e/transfer.mjs)은 Chrome의 저장 실패 백업을 복원하고 속도 430을 240으로 편집한다. 웹 입력과 두 출력의 해시를 대조하고 다시 연다.
- [데스크톱 시험](tests/desktop/verify.mjs)은 내려받은 파일 모두를 기준 템플릿과 대조한 뒤 임시 폴더에서 실행한다. 두 원본과 별도로 계측 코드를 추가한 사본에서 글리프, 이동 거리와 음원 재생 상태를 검사한다. 수동 청취 시에는 원본을 실행하고 Space를 누른 뒤 웹과 비교한다. 반복음은 시험용 사본의 `love.load`에서 음원 생성 뒤 `tone:setLooping(true)`와 `tone:play()`를 추가하고 정지 직후 잔음을 확인한다.
- 실제 한글 입력기에서는 주석을 입력하고 Enter로 조합을 확정한 뒤 중복 입력, 자동완성 선택, 실행이 일어나지 않는지 확인한다. Chrome의 합성 조합 시험은 이 절차 중 일부만 다룬다.

### M5 성능·레시피·산책

Chrome과 Firefox의 브라우저 시험은 `M5_BROWSER=chrome|firefox`를 사용한다. 각 명령의 `M5_RESULTS`를 다르게 지정해 원자료를 보존한다. `LOVE_BIN`에는 LÖVE 11.5 실행 파일 경로를 지정한다. 고정 성능 비교는 다른 브라우저·데스크톱 시험과 시간을 나눠 실행한다. 성능 브라우저 시험의 `M5_EDITOR_URL`, `M5_RUNNER_URL`은 실제 배포 후보의 두 주소를 사용할 때 지정한다.

```sh
npm test
npm run build
npm run serve:static
# 별도 터미널에서 실행
M5_RESULTS=test-output/m5-perf-chrome npm run test:m5:performance
M5_BROWSER=firefox M5_RESULTS=test-output/m5-perf-firefox npm run test:m5:performance
M5_RESULTS=test-output/m5-perf-desktop npm run test:m5:performance:desktop -- "$LOVE_BIN"
M5_RESULTS=test-output/m5-recipes-chrome npm run test:m5:recipes
M5_BROWSER=firefox M5_RESULTS=test-output/m5-recipes-firefox npm run test:m5:recipes
M5_RECIPE_SOURCE=test-output/m5-recipes-chrome/recipe-source.backup.zip \
  M5_RESULTS=test-output/m5-recipes-desktop npm run test:m5:recipes:desktop -- "$LOVE_BIN"
M5_RESULTS=test-output/m5-story-chrome npm run test:m5:story
M5_BROWSER=firefox M5_RESTORE_FROM=test-output/m5-story-chrome/walk.backup.zip \
  M5_RESULTS=test-output/m5-story-firefox npm run test:m5:story
M5_RESULTS=test-output/m5-story-firefox npm run test:m5:story:desktop -- "$LOVE_BIN"
node tests/fixtures/m5-history.mjs
```

- [성능 시험](tests/e2e/m5-performance.mjs)은 독립 완료 시각으로 FPS·중앙값·P95를 다시 계산하고 가시성, 크기 변경, 재실행과 강제 정지를 확인한다. [데스크톱 시험](tests/desktop/m5-performance.mjs)은 같은 시트와 Quad의 수명을 검사한다.
- [레시피 시험](tests/e2e/m5-recipes.mjs)은 제작 탭에서 만든 PNG·시트·반짝임·WAV를 별도 기본 예제에 연결한다. [데스크톱 시험](tests/desktop/m5-recipes.mjs)은 실제 브라우저가 만든 편집 백업을 입력으로 사용한다.
- [산책 시험](tests/e2e/m5-story.mjs)은 저장한 vA를 새 Firefox 환경에서 복원해 vB로 편집한다. 웹 실행, ZIP과 `.love`의 파일별 해시를 비교하고 저장 할당량과 생성이 함께 실패한 백업에서 원본을 복구한다. [데스크톱 시험](tests/desktop/m5-story.mjs)은 해당 출력의 원본과 계측 사본을 각각 실행한다. [이전 백업 시험](tests/fixtures/m5-history.mjs)은 M1~M4의 11.4 편집 백업을 거부하는지 확인한다.

## 고정 입력과 범위

[런타임 잠금](runtime.lock.json)에 GitHub에서 가져온 love.js 11.5 호환 빌드의 커밋, JS·WASM 해시, 변환 로더와 LÖVE 11.5 데스크톱 실행 파일의 출처가 있다. [로더 변환](scripts/prepare-love.mjs)은 자동 IDBFS와 동적 JS 실행을 제거한다. [MIT 원문](vendor/love.js.LICENSE), [LÖVE와 의존성 고지](vendor/love.LICENSE)를 실행기에 포함한다. 실제 네이티브 빌드 내역과 재배포 고지 대응은 아직 확인이 필요하다.

새 빈 프로젝트와 산책·대화 분기 예제는 Noto Sans KR 2.004 Regular의 부분 글꼴과 OFL을 함께 제공한다. 편집기에도 같은 글꼴을 자체 제공하며, 글꼴은 오프라인에서 작동한다. 빈 프로젝트의 `love.load`가 글꼴을 설정하므로 `love.graphics.print("안녕, LÖVE!", 32, 32)`를 바로 사용할 수 있다. 이미 저장한 프로젝트의 글꼴은 변경하지 않는다. 기존 프로젝트에서 사용하려면 **파일 추가**로 [글꼴](templates/story/assets/ko.ttf)을 `assets/ko.ttf`에, [라이선스](templates/story/licenses/NotoSansKR.txt)를 `licenses/NotoSansKR.txt`에 넣고 기존 `love.load` 안에 `love.graphics.setFont(love.graphics.newFont("assets/ko.ttf", 20))`를 추가한다.

글꼴은 [Google Fonts Noto Sans KR](https://github.com/google/fonts/tree/main/ofl/notosanskr)의 가변 원본(SHA-256 `194018e6b2b293a7964f037b25c0249ce1418bc9ab3c971060a03aa57861e252`)을 `fontTools.varLib.instancer`로 `wght=400`에 고정한 정적 TTF(SHA-256 `ed3edaacf95d794876bf4773d58a2dde0731b61b2107207f22fa51b8f882a4ea`)에서 만들었다. 정적 TTF를 준비한 뒤 `python3 scripts/story-font.py /path/to/NotoSansKR-regular.ttf`로 재생성한다(fontTools 4.60.2). 글꼴 이름은 정적 원본의 남아 있는 Thin 표기를 고치기 위해 변경했다. 완성형 한글 11,172자, 사용 가능한 자모, 라틴 문자, 일반·CJK 문장부호와 화살표를 포함한다. [고정 해시](runtime.lock.json) · [부분 글꼴 생성](scripts/story-font.py) · [OFL](templates/story/licenses/NotoSansKR.txt). 역사적 산책 시험의 Galmuri 파일과 라이선스는 그대로 둔다.

산책은 M0 배경과 WAV, M2의 걷기 시트를 사용한다. 브라우저 오디오는 정적 모노·스테레오 PCM과 M2의 큐 기반 WAV 스트리밍을 사용한다. 키보드 입력은 방향키, 영문자와 숫자, Space, Enter, Shift, Backspace를 지원한다.

M2 빌드는 [카탈로그 파일 잠금](catalog/files.json)의 SHA-256·바이트 길이와 함께 Lua 값, 경로, 패키지와 고지를 확인한 뒤 `/catalog/`에 정적 파일을 복사한다.
