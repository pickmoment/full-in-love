# M4 로컬 검증 · 2026-12-18

**단계 판정은 보류다.** 로컬 자동 시험에서 반짝임, WAV와 미리 듣기 PCM, 음악 반복·정지, 복원·이식과 이전 단계 회귀를 확인했다. Chrome·Firefox 및 데스크톱 실제 청취와 M3의 실기기·한글 입력기·외부 배포 검증이 남아 있다. M4 완료와 M5 진입은 해당 검증과 M3 완료 판정 후 다시 평가한다. [M4 완료 기준](../../../docs/M4_EFFECTS_AUDIO.md#72-완료-판정) · [품질 판정](../../../docs/M4_EFFECTS_AUDIO.md#73-품질-판정과-결과-기록) · [M3 남은 검증](../2026-12-18-m3-chrome/report.md#남은-실기기배포-검증)

## 환경과 입력

macOS 26.5.2 arm64, Node.js 24.21.0(단위·빌드) 및 22.23.1(브라우저·데스크톱 실행 명령), Chrome 159.0.8154.108, Firefox 159.0, LÖVE 11.4.0을 사용했다. 편집기와 love.js 11.4.1 compat 포트는 각각 `http://localhost:4174/m1/`, `http://localhost:4175/runner/`의 정적 빌드를 사용했다. 포트 시험에는 산책의 계측 사본과 3,000샘플 음악을 사용했다. 편집기와 포트 시험은 Playwright로 입력했고 Firefox 복원은 새 브라우저 환경에서 진행했다. [빌드](build.log) · [빌드와 출력 해시](hashes.txt) · [앱 재현 절차](../../README.md#재현-시험)

Chrome과 Firefox의 각 산책 프로젝트 ID·revision·실행 ID 및 파일별 SHA-256은 실행본 기록의 `runs`에 있다. Chrome의 revision 39와 Firefox의 revision 43에서 각각 실행 #1을 내보냈다. 각 브라우저에서 실행본과 두 출력의 게임 파일 17개를 대조했다. [Chrome](chrome.json) · [Firefox 복원](firefox.json)

## 시험 판정

| PRD·시험 | 환경·입력과 기대값 | 실제값·증거 | 판정 |
|---|---|---|---|
| P0-11·12, T6 · M4-01 | Chrome·Firefox 포트와 LÖVE에서 모노 16비트 PCM을 정적·스트리밍 소스로 연다 | 포트에서 48kHz 코인과 48kHz 스트림을 읽고 예약과 정지를 확인했다. 최종 산책의 44.1kHz 스트림은 두 브라우저에서 실행했다. 데스크톱에서는 내보낸 코인·점프·클릭과 스트림을 열었다. [Chrome 포트](port-chrome.json) · [Firefox 포트](port-firefox.json) · [LÖVE](desktop.json) | 자동 통과 |
| P0-10~12 · M4-02 | Chrome에서 유효·무효 속성, 드래그 취소·확정·되돌리기, 390px 화면과 탭 상태를 확인한다 | 범위를 벗어난 개수 입력은 revision을 유지했다. 길이 0.25→1박 드래그의 캡처 손실은 0.25박으로 복구했고 재확정은 revision을 한 번 올렸다. 조작 중 출력은 0건이었다. 좁은 화면에서 편집과 정지에 접근했고 탭 이동 후 미리보기 위치와 음표 격자 상태를 복구했다. [편집 기록](chrome.json) · [조작 기록](interactions.json) · [390px 화면](chrome-narrow.png) | 자동 통과 |
| P0-10 · M4-03 | Chrome 미리보기와 Lua에서 색·알파·개수·속도·수명을 확인한다. 24개 방출, 다시 보기, 포화와 소멸을 재현한다 | 색상 `#57DDBC`, 알파 0.75, 24개, 0px/s, 0.5초가 Lua에 기록됐다. 미리보기의 별도 시험에서는 같은 알파·개수·속도·수명으로 방출 24개, 포화 96개, 만료 0개를 확인했다. [Lua 출력](chrome.json) · [미리보기 계측](interactions.json) · [화면](spark-preview.png) | 자동 통과 |
| P0-10·11 · M4-04 | Chrome·Firefox에서 한 별과 10프레임 겹치고 다른 별을 얻은 뒤 장면에 재진입한다 | `meadow-1`~`meadow-3`마다 수집·방출·효과음 요청이 각각 1회였다. `meadow-2`의 파티클 포화·효과음 재생 실패를 주입해도 수집과 점수를 유지했다. [산책 계측](../../tests/fixtures/m4-story.lua) · [Chrome](port-chrome.json) · [Firefox](port-firefox.json) | 자동 통과 |
| P0-11 · M4-05 | 편집한 세 프리셋을 독립 WAV 판독기로 열고 편집기·LÖVE에서 확인한다 | 48kHz에서 코인 5,760·점프 9,600·클릭 3,840샘플이었다. WAV 헤더, 경계, 피크, 음높이와 미리 듣기 PCM을 확인했고 LÖVE가 각 파일의 샘플 수와 정적 재생 상태를 확인했다. [WAV 시험](../../tests/m4.test.ts) · [Chrome](chrome.json) · [LÖVE](desktop.json) | 파일·자동 재생 통과. 실제 청취 미실시 |
| P0-11·12 · M4-06 | Chrome에서 권한 거절·재시도, 중복 재생, 확정 편집·탭 전환·게임 시작 시 정지와 늦은 응답을 확인한다 | 재시도 재생을 확인했다. 연속 클릭은 이전 소스를 멈췄고 탭 전환 뒤 도착한 응답은 재생되지 않았다. 확정 편집과 게임 시작은 미리 듣기를 중지했다. 미리 듣기만 정지했을 때 게임 음악 예약은 이어졌고, 합성 대기 중 다른 프로젝트로 전환하면 이전 소스가 시작되지 않았다. [미리 듣기](chrome.json) · [조작 기록](interactions.json) · [게임 오디오 격리](port-chrome.json) | 자동 통과 |
| P0-12 · M4-07 | Chrome에서 음표와 BPM, 길이와 반복 구간을 편집한다. 박 단위와 명령별 이력을 보존한다 | 인접 음표에서 길이가 제한됐고 반복 끝과 닿는 드래그를 취소했다. 유효 범위를 확정했으며 키보드로 MIDI 0·127과 마지막 칸 15를 편집했다. BPM을 바꿔도 반복 박 위치를 유지했다. [편집](chrome.json) · [조작 기록](interactions.json) | 자동 통과 |
| P0-12 · M4-08 | 독립 기대값 48kHz·120 BPM·1~3박 48,000, 48kHz·60 BPM·1~3박 96,000, 44.1kHz·137 BPM·2~4박 38,627을 대조한다 | 세 WAV의 샘플 수와 Chrome 미리 듣기 PCM이 일치했다. 단위 시험에서 경계를 가로지르는 음표의 위상과 음량을 확인했고 끝 박에서만 시작하는 음표는 출력에 포함되지 않았다. 무음 범위도 요구 길이를 유지했다. [Chrome](chrome.json) · [독립 기대값 시험](../../tests/m4.test.ts) | 자동 통과 |
| P0-12, T6 · M4-09 | 초원과 숲을 세 번 왕복하며 음악 소스 1개, 두 주기 이상의 연속 예약, 3,000샘플 반복을 확인한다 | 두 포트에서 96,000샘플·2초 루프의 두 주기 이상을 예약했다. 96,000샘플 스트림은 26개 버퍼로 약 4.341초를 예약했고 인접 예약의 최대 오차는 0.163µs였다. 3,000샘플·62.5ms 루프는 Chrome에서 8회, Firefox에서 5회 예약했다. 두 포트 모두 시작 오프셋이 0이고 인접 예약 차이는 1샘플 미만이었다. LÖVE에서 장면을 왕복하는 동안 같은 소스가 재생됐고 일반·짧은 스트림을 정지했다. [Chrome 포트](port-chrome.json) · [Firefox 포트](port-firefox.json) · [LÖVE](desktop.json) | 자동 통과. 반복 경계와 정지의 실제 청취 미실시 |
| P0-12, T6 · M4-10 | 두 포트에서 재생 중 정지와 Worker 강제 종료 후 예약음 및 이전 실행 메시지를 확인한다 | 정지·강제 종료가 예약 소스를 정리했다. 이전 메시지와 지연 권한 응답은 새 실행에 적용되지 않았다. 재실행은 오프셋 0에서 시작했고 현재 실행의 권한 오류는 콘솔에 표시됐다. [Chrome](port-chrome.json) · [Firefox](port-firefox.json) | 자동 통과 |
| P0-10~12 · M4-11 | 현재 경로의 Lua 제안을 적용·취소하고 동적 콜백과 조기 반환에 복사할 코드 조각을 확인한다 | Chrome에서 취소 뒤 루아 SHA-256이 일치했다. 동적 구조의 복사 경로와 기존 사용자 코드 보존을 단위 시험으로 확인했다. [Chrome](chrome.json) · [Lua 제안 시험](../../tests/effect-usage.test.ts) | 자동 통과 |
| P0-14·15 · M4-12 | 단위·브라우저 시험에서 생성 일부 실패, 합성 지연, 경로 충돌, 할당량 부족과 선행 저장을 주입한다 | 반짝임 출력은 함께 게시됐다. 지연 요청은 이전 결과로 덮지 않았고, 보류·쿼터 복구·충돌의 편집 원본이 보존됐다. 출력 누락·손상은 재생성했고 손상 원본은 거부했다. 생성 대기 중에 편집한 뒤에도 고정 요청의 revision 34와 38,348샘플을 유지했으며 취소 뒤 현재 편집을 보존했다. [Chrome](chrome.json) · [실패 주입](../../tests/m4.test.ts) · [단위 로그](unit.log) | 자동 통과 |
| P0-14·15 · M4-13 | Chrome 백업을 새 Firefox에서 열어 반짝임·효과음·음악을 편집하고 동일한 실행 스냅샷으로 내보낸다 | Firefox 재편집 음악의 WAV와 미리 듣기 PCM은 44.1kHz·44,100샘플로 일치했다. 각 브라우저에서 웹 실행 입력과 ZIP·`.love`의 17개 파일 경로·SHA-256이 모두 일치했다. LÖVE에서 두 브라우저의 ZIP을 푼 폴더와 원본 `.love`를 열었다. 계측 사본의 획득·장면 전환·오디오를 데스크톱에서 확인했다. [Chrome](chrome.json) · [Firefox](firefox.json) · [Chrome 산출물의 LÖVE](desktop.json) · [Firefox 산출물의 LÖVE](firefox-restored/desktop.json) | 자동 통과 |
| P0 통합 · M4-14 | 단위·빌드와 M1~M3 실행, 저장, 복원, 이식, 데스크톱, 레시피를 반복한다 | 단위 시험 47개와 정적 편집기·실행기 빌드 통과. M1 Chrome·Firefox 이식·데스크톱, M2 Chrome·Firefox 및 네이티브 레시피 20개 변형과 산책 두 형식 통과. M3 Chrome의 걷기·대화·Fit·PNG, Firefox 복원·재편집·재실행, LÖVE 출력과 네 크기의 Fit·정수 Fit 통과. [단위](unit.log) · [빌드](build.log) · [M3 재시험](m3-recheck.log) · [M3 Firefox](m3-transfer.log) · [M3 데스크톱](m3-desktop.log) · [M2 네이티브](packages.log) | 로컬 회귀 통과 |

## 재작업과 독립 검토

- 첫 Chrome 시험에서는 파형 선택의 암시적 레이블을 찾지 못했다. 레이블을 수정한 뒤 편집·WAV·내보내기 흐름을 다시 통과했다. [초기 화면](chrome-initial.png) · [Chrome 재시험](chrome.json)
- 첫 M3 회귀에서 픽셀 획을 그린 뒤 취소·다시 적용이 실패했다. 프레임 편집 시 제작 탭이 변경된 프레임 원본을 읽도록 수정한 뒤 같은 Chrome 시험을 다시 통과했다. [초기 실패](m3-initial.log) · [재시험](m3-recheck.log) · [최종 빌드 시험](m3-final.log)
- 첫 LÖVE 계측은 `tell("samples")`가 반복 경계에서 감소한다고 가정했다. 이 환경에서는 105,984로 누적되어 반복 관측 조건을 만족하지 못했다. 누적 위치와 루프를 돌아온 위치를 모두 구분하도록 계측을 수정했다. Firefox 재편집본은 시작 2.2초에 80,983샘플로 두 주기에 도달하기 전이어서, 시간을 고정하는 대신 두 주기 분량의 샘플을 관측할 때까지 대기한 뒤 원본 두 형식과 계측 사본을 재시험했다. 일반 스트림은 두 주기를 넘겼고 3,000샘플 스트림은 세 주기를 넘긴 뒤 두 소스 모두 정지했다. [초기 기록](desktop-initial.json) · [Firefox 재편집본 첫 시험](desktop-firefox-initial.json) · [LÖVE 재시험](desktop.json) · [계측 코드](../../tests/desktop/m4.mjs)
- 독립 검토에서 반복 끝에만 놓인 음표의 제외와 정지 후 뒤늦은 재생 요청의 폐기를 확인했다. 두 탭 충돌에서 DB에 먼저 기록한 편집은 137 BPM, 충돌한 탭의 백업은 60 BPM을 보존했다. 같은 탭에선 90→170 BPM의 편집이 저장됐다. Lua 제안의 중복 이벤트 이름은 D가 수정했고, 내보내기 대기 중 편집은 E에서 수정해 브라우저 시험에 추가했다. 잘못된 백업 원본과 에셋 ID 충돌은 복원 시험에서 거부를 확인했다. [PCM·복원 시험](../../tests/m4.test.ts) · [정지·재생 시험](../../tests/e2e/m4-port.mjs) · [고정 출력 재시험](chrome.json) · [Lua 시험](../../tests/effect-usage.test.ts)

## 재현과 보관 파일

`app/`에서 `npm test`, `npm run build`, `npm run test:m4`, `npm run test:m4:interactions`, 두 브라우저의 `npm run test:m4:port`, `npm run test:m4:desktop -- <love>`를 실행한다. M4 브라우저 시험은 `M4_RESULTS`로 출력 폴더를 지정한다. Firefox 이식은 `M4_BROWSER=firefox`와 `M4_RESTORE_FROM=<Chrome의 walk.backup.zip>`을 지정한 `npm run test:m4`를 사용한다. Playwright 브라우저 경로는 `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/m0-inspect/pw`, 네이티브 실행 파일은 `/private/tmp/m0-inspect/love.app/Contents/MacOS/love`를 사용했다. [등록 명령](../../package.json) · [편집 및 이식](../../tests/e2e/m4.mjs) · [조작](../../tests/e2e/m4-interactions.mjs) · [포트](../../tests/e2e/m4-port.mjs) · [데스크톱](../../tests/desktop/m4.mjs)

회귀 명령은 `test:e2e`, `test:transfer`, `test:desktop`, Chrome·Firefox의 `test:recipes`, `test:packages`, `test:port`, `test:m3`, `test:m3:transfer`, `test:m3:desktop`이다. `test:packages`에는 Chrome 레시피 출력 경로를 `M2_PROJECT_RESULTS`로 넘겼다. 데스크톱 명령에는 같은 LÖVE 경로를 사용했다. [M1 Chrome](m1.log) · [M1 Firefox](m1-transfer.log) · [M1 데스크톱](m1-desktop.log) · [M2 Chrome](m2.log) · [M2 Firefox](m2-firefox.log) · [M2 데스크톱](packages.log) · [M3 좌표 포트](m3-port.log)

- Chrome 산책 출력 · [편집 백업](walk.backup.zip) · [프로젝트 ZIP](walk.zip) · [LÖVE](walk.love) · [미리보기](spark-preview.png) · [좁은 화면](chrome-narrow.png)
- Firefox 복원·재편집 출력 · [편집 백업](firefox-restored/walk.backup.zip) · [프로젝트 ZIP](firefox-restored/walk.zip) · [LÖVE](firefox-restored/walk.love)
- 내보낸 PCM WAV · [코인](coin.wav) · [점프](jump.wav) · [클릭](click.wav) · [음악](meadow_loop.wav)
- 보관 파일 SHA-256 · [해시](hashes.txt)

## 작업별 기록

아래 모델·추론은 서브에이전트 호출에 지정한 설정이다. 하위 세션에 과금과 토큰 집계가 표시되지 않아 비용을 비교하지 않았다.

| 작업 ID | 실제 모델·추론 | 입력·캐시·출력 토큰 | 소요 시간·재시도 | 확인된 비용과 출처 | 판정·결함·증거 |
|---|---|---|---|---|---|
| M4-A | GPT-6.3 Astra · xhigh | 미측정 | 미측정 | 미측정 | PCM·이벤트·복원 계약 및 독립 기대값 검토 |
| M4-B | GPT-6.2 Sol · high | 미측정 | 약 5분 | 미측정 | 합성·생성·복원 구현과 실패 주입 [단위 로그](unit.log) |
| M4-C | GPT-6.2 Sol · high | 미측정 | 약 7분 · 좁은 화면 재시험 | 미측정 | 미리 듣기·음표 조작 및 PCM 대조 [조작 기록](interactions.json) |
| M4-D | GPT-6.2 Sol · high | 미측정 | 최초 포트 재시험까지 약 7분 · 이후 Lua 재검증 | 미측정 | Lua 중복 이름 수정, 포트 스트리밍·정지 확인 [Chrome 포트](port-chrome.json) · [Firefox 포트](port-firefox.json) |
| M4-E | Codex GPT-6 통합 세션 · 추론 수준 미표시 | 미측정 | 미측정 · Chrome·M3 재시험 | 미측정 | 편집 탭 연결, 접근 가능한 레이블·프레임 갱신·내보내기 경합 수정 [Chrome](chrome.json) · [M3 재시험](m3-recheck.log) |
| M4-F | GPT-6.2 Sol · medium | 미측정 | 미측정 · 데스크톱 계측 재시험 | 미측정 | 로컬 증거 정리, 실제 청취와 외부 환경은 미실시 [LÖVE](desktop.json) |
| M4-G | GPT-6.3 Astra · xhigh | 미측정 | 미측정 | 미측정 | 독립 검토에서 샘플 끝 경계, 지연 재생, 탭 충돌과 복원 반례 확인 [단위 로그](unit.log) |

## 남은 완료 조건

- Chrome·Firefox와 대상 LÖVE의 실제 출력 장치에서 코인·점프·클릭을 각각 듣는다. 1~3박 음악을 두 주기 이상 듣고 초원·숲을 세 번 왕복한 뒤 정지와 첫 샘플 재실행을 확인한다. 장치·브라우저·LÖVE 버전과 청취 결과를 남긴다. [M4-05·09·10 절차](../../../docs/M4_EFFECTS_AUDIO.md#71-시험-목록)
- M3 선행 판정에 필요한 실제 터치스크린·네이티브 창 마우스 입력과 한글 IME 조합을 확인한다. 외부 HTTPS 하위 경로와 선행 단계의 네이티브 구성·재배포 고지를 검증한다. [M3 남은 검증](../2026-12-18-m3-chrome/report.md#남은-실기기배포-검증) · [M2 선행 판정](../../../docs/M2_RECIPES_PACKAGES.md#72-결과-기록과-m3-진입)
