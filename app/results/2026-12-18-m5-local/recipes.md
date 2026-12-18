# M5-C · 기본 레시피와 제작 에셋

P0-04~12 · M5-04. 먼저 고정 카탈로그 예제 9개의 기본·변경 실행과 R05의 anim8 변형을 확인했다. 이후 각 브라우저에서 M3·M4 제작 탭으로 에셋 6개를 만들었다. 편집 백업을 복원해 `game`으로 준비한 파일만 새 시험 프로젝트에 연결했다. 에디터 실행 메시지와 게임 ZIP, 복원한 스냅샷의 파일별 SHA-256이 모두 일치했다. 레시피의 계측 Lua는 설정만 바꾼 사본과 다른 해시로 기록했다.

| 입력 | 관측 |
| --- | --- |
| R01 이동, R02 장면, R03 대화 | x=100에서 0.5초 뒤 기본 160·변경 220. 키를 놓으면 고정. 0.5초에서 기본 숲·변경 초원, 1초에서 변경도 숲. 별 3개에서 가기 기본 숲·변경 초원. 닫기와 남기 분기, Galmuri 글리프 및 TTF·OFL 핀을 확인. |
| R04 이미지, R05 애니메이션 | R04는 (100, 100)에서 32×32→64×64. 제작한 첫 픽셀 RGBA 35·160·210·160과 인접 투명 픽셀을 확인. 128×32 시트는 A·C·B·D 순서. 기본 및 anim8 변형에서 0.25초의 2→3번째 프레임과 1→0.5초 주기를 확인. 11번 그리는 동안 시트 로드 1회와 Quad 4개. anim8 2.3.0 커밋·MIT 파일 해시를 대조. |
| R06 화면 맞춤, R07 파티클 | 1280×720에서 배율 2·상하 여백 0px, 1024×768에서 배율 1.6·상하 여백 96px. 제작한 흰 십자 텍스처의 모서리는 투명. Space 1회당 8→16개, 0.6초 뒤 0개. |
| R08 효과음, R09 음악 | 모노 16비트 48kHz. 코인 5,760·클릭 3,840 샘플 및 파일·PCM 해시 대조. 반복 키 입력은 효과음에 영향을 주지 않았고, 두 번째 Space 입력 때 샘플 위치 0에서 시작했다. 음악은 96,000샘플 스트림 하나. 장면을 여섯 번 바꾼 뒤 2.5초에서 반복 켜짐은 재생 중, 꺼짐은 종료. |
| R05 코드 적용 | 제작 시트를 고른 상태에서 변경 검토 취소 시 revision 유지. 적용 후 저장·실행 파일에 FPS 8과 anim8 경로가 반영됐다. 실행 취소 후 원래 Lua, 패키지 및 제작 시트 해시 일치. 다시 적용 후 Lua 해시 일치. |

## 환경과 재현

macOS / arm64, Node v22.23.1, love.js 11.4.1 compat와 네이티브 LÖVE 11.4. 편집기 `http://localhost:4174/m1/`, 실행기 `http://localhost:4175/runner/`. 브라우저 창 크기 1420×960, 레시피 게임 해상도는 640×360. 두 브라우저는 각자 만든 에셋을 사용했다. 데스크톱은 Chrome에서 받은 백업을 사용했다. 아래 명령은 `app/`에서 실행한다.

```sh
M5_BROWSER=chrome M5_RESULTS=results/2026-12-18-m5-local/recipes-chrome npm run test:m5:recipes
M5_BROWSER=firefox M5_RESULTS=results/2026-12-18-m5-local/recipes-firefox npm run test:m5:recipes
M5_RECIPE_SOURCE=results/2026-12-18-m5-local/recipes-chrome/recipe-source.backup.zip \
  M5_RESULTS=results/2026-12-18-m5-local/recipes-desktop npm run test:m5:recipes:desktop -- "$LOVE_BIN"
```

각 보고서에 실행 식별자, revision, 입력 설정, 파일별 해시와 콘솔 관측값이 있다. [Chrome 159.0.8154.108](recipes-chrome/browser.json) · [Firefox 159.0](recipes-firefox/browser.json) · [LÖVE 11.4](recipes-desktop/desktop.json)

브라우저에서 생성한 프로젝트의 게임 ZIP과 편집용 백업을 보존했다. [Chrome 게임 ZIP](recipes-chrome/recipe-source.zip) · [Chrome 편집용 백업](recipes-chrome/recipe-source.backup.zip) · [Firefox 게임 ZIP](recipes-firefox/recipe-source.zip) · [Firefox 편집용 백업](recipes-firefox/recipe-source.backup.zip)

## 초회 실패와 재시험

- 음악 타임라인의 활성 옥타브를 벗어난 MIDI 72를 선택했다. 같은 옥타브의 MIDI 71로 바꾸고 0~4박 설정을 유지했다. [오류 원문](recipes-chrome/initial-octave-failure.json)
- 백업 복원은 새 프로젝트 ID를 부여한다. 백업 매니페스트의 ID와 원본 실행의 ID, 복원한 ID와 새 실행의 ID를 각각 대조했다. [초회 단언](recipes-chrome/restore-id-failure.json)
- 리소스 선택 필드의 접근 가능한 이름으로 요청한 시험 셀렉터가 일치하지 않았다. 레시피 대화상자의 리소스 셀렉트를 사용하고 취소 버튼의 실제 동작을 확인했다. [초회 셀렉터](recipes-chrome/binding-selector-failure.json)
- R08의 시험용 `Source:seek` 호출을 포함한 재생 시험에서 브라우저 포트의 TypeError가 발생했다. 레시피에 있는 Space 입력을 25ms 이상 간격으로 두 번 실행하고 실제 소스의 샘플 위치와 브라우저 오디오 시작 위치를 비교했다. [실패 원문](recipes-chrome/r08-seek-failure.json) · [실패 입력](recipes-chrome/r08-seek-failure.love)

물리 입력 장치와 사람이 듣는 출력은 이 자동 시험 밖에서 확인한다. 음원 재개는 LÖVE의 소스 상태, 재생 위치, PCM, 브라우저 출력 예약으로 검증했다.

## 최종 결과

Chrome·Firefox·LÖVE 11.4에서 각 40개 실행 중 40개가 통과했다. 세 환경에서 시험마다 설정과 바인딩, 패키지 잠금, 계측 전 Lua 및 실행 파일 전체의 SHA-256이 일치했다. 브라우저의 효과음 시작 두 번은 모두 오프셋 0이었다. 생성 실패·출력 누락·SHA-256·형식·경로·고정 파일 치환 반례 16개를 각 환경에서 거부했다.

최종 정적 빌드는 `/m1/assets/index-DFJpiWXC.js`와 `/runner/assets/runner.worker-Bd7quxRO.js`을 사용했다. 브라우저 시험은 이 배포본의 카탈로그에서 원본 파일을 읽었다. 데스크톱에 입력한 백업을 복사해 보존했고, 최종 브라우저의 제작 출력과 파일별 해시를 비교했다. [데스크톱 입력 백업](recipes-desktop/recipe-source.backup.zip)

| 작업 ID | 실제 모델·추론 | 입력·캐시·출력 토큰 | 소요 시간·재시도 | 확인된 비용과 출처 | 판정·결함·증거 |
| --- | --- | --- | --- | --- | --- |
| M5-C | GPT-6, 추론 설정 미확인 | 미측정 | 159.0.8154.108 33.3초, 159.0 40.6초, LOVE 11.4 (Mysterious Mysteries) 37.8초. Chrome 실패 보정 4회, 세 환경의 완료 후 최종 검증 1회 | 미측정 | M5-04 로컬 통과. 초회 실패 조건과 원자료는 위에 기록 |
