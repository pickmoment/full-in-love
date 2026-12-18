# M5 구현과 로컬 검증 · 2026-12-18

**M5 로컬 구현 검증 통과, 첫 출시는 보류다.** M4까지의 공식 완료, 대상 HTTPS 배포, 실제 입력 장치·한글 IME 조작과 청취, 런타임 구성 및 재배포 확인이 남았다. T8 관찰에는 참가자 실행 기록이 필요하다. [독립 검토](assessment-final.md) · [M5 명세](../../../docs/M5_INTEGRATION_RELEASE.md#6-재현과-완료-판정) · [품질 기준](../../../docs/QUALITY_GATES.md#3-m5-통합과-출시) · [선행 M4 판정](../2026-12-18-m4-local/report.md)

## 환경

macOS 26.5.2 (25F84) arm64, Node.js 22.23.1, Chrome 159.0.8154.108, Firefox 159.0, LÖVE 11.4.0, love.js 11.4.1 compat. 로컬 정적 편집기는 `http://localhost:4174/m1/`, 중계 페이지는 `http://localhost:4175/runner/`에서 실행했다. 자동 브라우저는 새 임시 프로필을 사용했다. [런타임 잠금](../../runtime.lock.json) · [재현 명령](../../README.md#재현-시험)

대상 빌드에서 단위 시험 54개와 TypeScript/Vite 편집기·실행기 빌드가 통과했다. 로컬 두 출처에서 내려받은 정적 파일 51개의 SHA-256을 빌드 파일과 대조했다. 준비한 로더와 WASM은 고정 런타임 해시와 일치했다. 네이티브 LÖVE 11.4 macOS ZIP도 런타임 잠금의 SHA-256과 일치했다. [단위 시험](unit.log) · [빌드](build.log) · [소스 해시](source.sha256) · [정적 파일 해시](build-files.sha256) · [응답 헤더와 해시](static-responses.json)

## 시험별 증거

| ID | 입력과 기대값 | 관측과 판정 |
|---|---|---|
| M5-01 · P0-03·13, T1·7 | 같은 실행 ID/리비전과 epoch, 중복·지연 보고, 숨김·복귀·크기 변경·정지·실패 | 이전 실행·epoch·프레임 보고를 버렸고, 실행 중 편집해도 실행 당시 버전을 표시했다. 헤드리스의 가시성 전환은 합성 이벤트로 확인했다. Chrome에서 Lua로 실행 중 출력 크기를 바꿨다. Firefox에서 시험용 실제 `OffscreenCanvas` 크기 변경으로 `Size`와 epoch 초기화를 확인했고, 편집기에서 1024×768 선택 후 새 실행도 검증했다. 두 브라우저의 최종 빌드에서 눌린 포인터가 오류 후 재실행에서 해제되는지 확인했다. [Chrome](performance-lifecycle-chrome/browser.json) · [Firefox](performance-lifecycle-firefox/browser.json) |
| M5-02 · P0-13, T7 | FPS·프레임 시간, 드로우콜·텍스처 메모리, 0과 미지원, 보고 위조 차단 | 고정 포트는 Worker 완료 간격을 제공한다. Lua 진단 사본에서는 빈 프레임 0, RGBA8 16×8 텍스처 512바이트, 같은 이미지 8회 그리기에서 1 드로우콜·7 배칭을 관찰했다. `present` 뒤 드로우콜은 0이었다. 제품 어댑터에 이 시점의 그래픽 값에 대한 검증된 연결점이 없어 두 칸을 각각 **측정 불가 · 실행기 미지원**으로 표시한다. [독립 포트·네이티브 원자료](assessment.md) |
| M5-03 · P0-13, T7 | 시트·Quad 재사용 및 계측 켜기·끄기 비교 | LÖVE에서 기본 산책, 편집 산책, 투명 마지막 프레임, R05를 각각 두 번 시작했다. 매 실행 시트 1장·Quad 4개가 초기화됐고 반복과 장면 재진입에서 추가 생성은 0회였다. 시드 4205, 논리·출력 640×360 Fit, 0.0625초 입력 간격을 사용했다. 프레임 ID·RGBA·피벗과 좌우 이동, 정지, 마지막 프레임, 산책 왕복 3회를 대조했다. [LÖVE 원자료](performance-desktop/desktop.json) |
| M5-04 · P0-04~12, T3·4·6 | 제품의 정적 카탈로그와 고정 anim8, 사용자 제작 에셋을 연결한 기본 레시피 9개의 변경 전후 실행 | Chrome·Firefox·LÖVE 각 40건을 실행했다. 세 환경의 게임 파일 해시·Lua·설정·잠금·리소스 연결이 일치했다. 투명 PNG·128×32 걷기 시트·반짝임·WAV의 해시와 RGBA·PCM을 대조했다. 48kHz 코인과 클릭은 5,760·3,840샘플, 음악은 96,000샘플이었다. 고정 anim8과 MIT·글꼴/OFL 및 코드 검토·취소·적용·한 번 실행 취소를 확인했다. 각 환경에서 바인딩·스냅샷·카탈로그 반례 16건을 거부했다. 로컬 자동 통과. [상세 기록](recipes.md) · [Chrome](recipes-chrome/browser.json) · [Firefox](recipes-firefox/browser.json) · [LÖVE](recipes-desktop/desktop.json) |
| M5-05 · P0-01·02·06~12·14·15, T2~6 | Chrome vA 편집·재열기, 새 Firefox에 복원해 vB 재편집, 웹·ZIP·`.love` 전수 해시 비교 | 이동 속도 240→180, 걷기 4 FPS·A/C/B/D, 장면 배치 (100, 220), 알파 128, 별당 24개, 코인 660→720Hz와 5,760샘플, 1~3박 음악 48,000→96,000샘플, 마지막 대사 ‘초원에 남자.’와 목적지 `meadow`. 웹 실행과 ZIP·`.love`의 파일별 SHA-256이 일치했다. 두 네이티브 출력의 계측에서 x=100→190, 실제 draw에서 0·0.25·0.5·0.75·1초에 A/C/B/D/A, 초원·숲 3회 왕복, 효과음과 동일 음악 소스 수명을 확인했다. 로컬 자동 통과. [Chrome](story-chrome/story.json) · [Firefox](story-firefox/story.json) · [LÖVE](story-firefox/desktop.json) |
| M5-06 · P0-14·15, T2 | 쿼터·PCM 합성 동시 실패, M1~M4 백업, 손상·누락 출력과 원본, 선행 탭과 생성 대기 중 편집·취소 | 137 BPM 변경에서 저장과 합성이 실패해 137 BPM 원본이 들어 있는 백업을 받았다. 새 프로필에서 복원, 60 BPM으로 수정해 96,000샘플과 실행·출력 해시를 확인했다. M1~M4의 원본과 게임 파일 8·11·11·17개를 대조했고, M4의 누락·손상 출력은 재생성하고 원본 손상은 거부했다. 최종 빌드에서 두 탭 충돌, 출력 고정·취소를 재시험했다. [실패·복구](story-chrome/story.json) · [과거 백업](history.json) · [두 탭·쿼터](regression-final/m1.log) · [고정 출력·취소](regression-final/m4.log) |
| M5-07 · P0 회귀, T1~7 | 단위·빌드, M1~M4 명령, 네 화면 크기·두 Fit 정책, M4 PCM·오디오 수명 | 최종 빌드의 명령 17개가 통과했다. M1 실행·Firefox 이식·LÖVE, M2 기본 레시피의 Chrome·Firefox·이식·LÖVE, M3 좌표 포트·Chrome Fit/정수 Fit 네 크기·Firefox 복원·LÖVE, M4 Chrome 편집·Firefox 복원·조작·LÖVE·두 포트의 오디오를 반복했다. M4 Chrome에서 48,000·96,000·38,627샘플을 확인했다. M0 재측정은 아래에 기록했다. [M1](regression-final/m1.log) · [M2](regression-final/m2-desktop.log) · [M3](regression-final/m3.log) · [M4](regression-final/m4.log) · [전체 회귀 원자료](regression-final/) |
| M5-08 · 출시 환경 | 실제 HTTPS 하위 경로에서 다른 두 출처, 헤더와 정적 파일, 재배포, 실물 입력과 청취 | 로컬 HTTP 두 출처에서 실행기 `frame-ancestors`가 편집기만 허용하고 편집기에는 `'none'`이 설정됐다. WASM은 `application/wasm`, 로더는 `text/javascript`로 전달됐다. 실제 HTTPS 대상, 재배포, 한글 IME·터치·장치 청취는 미실시. [로컬 응답과 SHA-256](static-responses.json) · [입력과 출처 검사](regression-final/m1/measurements.json) · [외부 검증 조건](../../../docs/M5_INTEGRATION_RELEASE.md#61-시험-목록) |
| M5-09 · T8 | 참가자가 첫 예제 실행·속도 편집, 에셋 연결, 경로 오류 복구를 수행 | 참가자·소요 시간·막힌 위치는 미측정. [T8 관찰 절차](../../../docs/TEST_PLAN.md#3-성공-지표-제안) |

### 고정 장면에서 계측 켜기·끄기

전경 상태의 헤드리스 브라우저에서 1400×900 창과 640×360 Fit 게임 출력을 사용했다. 시작 초원에서 정지해 조작과 무작위 효과가 없는 조건을 고정했다. 각 브라우저에서 첫 완료 루프 뒤 120프레임을 준비에 사용하고, 독립 시계로 같은 완료 콜백의 전후 시각과 600개 간격을 기록했다. 켜기·끄기 각각 새 실행 3회의 결과를 기록했다. 실물 모니터 주사율은 측정 범위에서 제외했다. 계측 여부에 따른 웹 입력과 ZIP·`.love`의 SHA-256이 일치했고 음악 예약과 정지를 양쪽에서 확인했다. 아래 표의 빌드에서 수집된 Chrome 33건·Firefox 15건의 보고를 독립 표본으로 검증했다. 최종 빌드에서는 측정에 쓰인 Worker 해시가 동일하며, 편집기의 포인터 정리 변경을 두 브라우저에서 별도로 반복 시험했다. [Chrome](performance-chrome/browser.json) · [Firefox](performance-firefox/browser.json) · [계측 상세](performance.md)

| 브라우저 | 계측 | 1회 fps · 중앙값 / P95(ms) | 2회 fps · 중앙값 / P95(ms) | 3회 fps · 중앙값 / P95(ms) |
|---|---|---|---|---|
| Chrome | 끔 | 59.998 · 16.70 / 17.60 | 60.004 · 16.70 / 17.40 | 60.008 · 16.70 / 17.40 |
| Chrome | 켬 | 60.001 · 16.70 / 17.50 | 60.003 · 16.70 / 17.60 | 60.001 · 16.70 / 17.00 |
| Firefox | 끔 | 120.072 · 8.00 / 10.00 | 120.096 · 8.00 / 9.00 | 120.024 · 8.00 / 10.00 |
| Firefox | 켬 | 120.096 · 8.00 / 9.00 | 120.000 · 8.00 / 9.00 | 120.000 · 8.00 / 9.00 |

### M0 실행·종료 관측

Chrome에서 원래 M0 게임 파일을 가져와 첫 실행 3회, 웜 5회, 무한 반복 콜백별 강제 종료 3회씩을 반복했다. 첫 화면과 종료까지의 밀리초 범위를 기록했다. 두 관측의 출처, 편집기 번들, 준비 경로가 다르며 M5 회귀 시험은 다른 기능 회귀와 병렬로 실행했다. [M0](../../../spikes/m0/results/2026-12-18-lovejs-compat-chrome/measurements.json) · [M5의 M0 재현](regression-final/m1/measurements.json)

| 환경 | 콜드 3회 (ms) | 웜 5회 (ms) | 초기화 종료 3회 (ms) | 갱신 종료 3회 (ms) | 그리기 종료 3회 (ms) |
|---|---:|---:|---:|---:|---:|
| M0 Chrome | 113.9–258.5 | 90.8–93.6 | 499.8–501.1 | 500.8–501.9 | 499.7–500.1 |
| M5 Chrome | 122.2–132.9 | 101.0–113.3 | 501.8–502.4 | 501.6–502.0 | 501.4–502.2 |

M0 Chrome의 `Runtime.getHeapUsage.usedSize`는 3,280,600·3,548,008·12,046,564바이트였다. M5에서 M1 회귀를 실행하면서 강제 GC를 포함한 편집기 CDP 표본 8개는 5,073,680–11,361,444바이트였다. 두 측정에서 사용한 편집기와 수집 시점이 다르며 표본은 편집기 힙을 기록한다. [M0 원자료](../../../spikes/m0/results/2026-12-18-lovejs-compat-chrome/measurements.json) · [M5 원자료](regression-final/m1/measurements.json)

## 실패 원인과 재검증

- 360px에서 게임 영역의 포커스가 풀릴 때 헤더의 입력 상태 문구 폭이 바뀌면서 정지 버튼이 마우스 업 전에 이동했다. 상태 요소 폭을 고정하고 좁은 화면에서 정지, 입력 포커스, 숫자 갱신을 재시험했다. [실패 시 화면](performance-debug/stop-before-fix.png) · [재시험 화면](performance-chrome/narrow.png)
- 스트리밍 음악이 재생 중일 때 Lua 예외 뒤 고정 포트의 `alSourceStopv`가 먼저 오류로 전달됐다. Worker가 이미 수집된 Lua 스택을 먼저 보내도록 수정했다. 계측 켜기·끄기와 음악 없음에서 Lua 오류, 정지 후 오디오, 재실행을 비교했다. [초기 실패](performance-debug/smoke-failures.json) · [Chrome 재시험](performance-chrome/browser.json) · [Firefox 재시험](performance-firefox/browser.json)
- 오류 시 눌려 있던 포인터 ID가 남아 같은 리비전의 다음 실행이 새 누름을 거부했다. 정지 정리에서 포인터 ID를 비우고 단위 시험에 이전 포인터 거부와 새 포인터 수용을 추가했다. Chrome과 Firefox에서 누름을 유지한 채 Lua 오류를 내고 다음 실행의 누름과 뗌을 확인했다. [단위 시험](unit.log) · [Chrome](performance-lifecycle-chrome/browser.json) · [Firefox](performance-lifecycle-firefox/browser.json)
- Firefox 고정 포트의 실행 중 `love.window.setMode`는 GL 컨텍스트 생성 예외가 남아 있다. 기본 편집기 흐름은 다음 실행의 출력 크기를 정하며 Firefox에서 이 흐름과 별도 시험의 실제 캔버스 크기 변경 수신을 확인했다. [Firefox 원자료](performance-firefox/browser.json)
- 레시피의 초기 시험에서 음악 건반 옥타브, 복원 후 새 프로젝트 ID와 슬롯 이름을 잘못 가정했다. 입력과 검증식을 수정했다. 오디오 진단의 직접 `seek`도 실패해 재현용 사본을 남겼다. 레시피의 Space 재생 경로에서 두 WAV가 0부터 다시 예약되는지를 확인했다. [레시피 사례별 기록](recipes.md)

## 출시 재판정

- 기술 검증 1은 대상 HTTPS에서 Worker 로드·모듈·PNG·WAV·한글 표시와 콜백별 강제 정지를 반복한다. 별도 출처·하위 경로, 실제 `frame-ancestors`, 준비된 로더와 WASM의 MIME·SHA-256, 카탈로그 응답을 기록한다. [배포 재현 조건](../../../docs/M5_INTEGRATION_RELEASE.md#61-시험-목록)
- 기술 검증 2와 T5·T6은 대상 기기의 터치와 키보드·마우스, 한글 조합, 음원 재생·반복·정지를 실제 장치에서 확인한다. 자동 시험에서 확보한 출력의 소리와 화면을 비교한다. [선행 M3 실기기 조건](../2026-12-18-m3-chrome/report.md#남은-실기기배포-검증) · [선행 M4 청취 조건](../2026-12-18-m4-local/report.md#남은-완료-조건)
- 기술 검증 3은 고정 anim8·MIT와 런타임의 빌드 내역, 호스팅의 고지 제공 및 재배포 조건을 확인한다. 기술 검증 4와 P0 통합 산책은 로컬 자동 증거를 사용해 동일 배포 후보에서 복원·재출력을 반복한다. [기술 검증과 P0](../../../docs/TEST_PLAN.md#1-첫-출시-조건)

## 작업별 모델과 비용

권장은 M5 명세 5장의 역할 배치를 따른다. 독립 실행이 같은 기기의 성능 표본에 영향을 주는 동안에는 성능 측정을 우선했다. 세션별 입력·캐시·출력 토큰과 과금은 제공된 도구 결과에서 확인되지 않았다. [작업 분리](../../../docs/M5_INTEGRATION_RELEASE.md#5-작업-분리와-인계) · [비용 규격](../../../docs/MODEL_STRATEGY.md#4-비용을-비교하는-방법)

| 작업 | 실제 호출 모델·추론 | 입력·캐시·출력 토큰 | 소요 시간·재시도 | 확인 비용과 출처 | 판정·근거 |
|---|---|---|---|---|---|
| M5-A | GPT-6.3 Astra · xhigh | 미측정 | 1차 검토 약 3분 · 초기 가정 재시험 | 미측정 | 독립 포트 관찰, 신뢰 가능한 그래픽 조회 경로 및 오류 순서 판단. [원자료](assessment.md) |
| M5-B | GPT-6.2 Sol · high | 미측정 | 고정 비교 Chrome 87.442초·Firefox 52.346초, 최종 수명 14.738초·16.468초 · 정지·스트림·포인터 재시험 | 미측정 | Worker 통계, 미리보기 표시, 수명 검증. [계측 기록](performance.md) · [실패 원자료](performance-debug/smoke-failures.json) |
| M5-C | GPT-6.2 Sol · high | 미측정 | 최종 Chrome 33.3초·Firefox 40.6초·LÖVE 37.8초 · 옥타브·프로젝트 ID·슬롯·오디오 진단 재시험 | 미측정 | 사용자 에셋 제작 및 레시피 실행. [상세 기록](recipes.md) |
| M5-D | Codex GPT-6 통합 세션 · 추론 수준 미표시 | 미측정 | 미측정 · 독립 검토 뒤 장면 좌표와 실제 ZIP 폴더 재시험 | 미측정 | 서브에이전트 동시 실행 슬롯 제한으로 통합 담당자가 구현 및 실행. [Chrome](story-chrome/story.json) · [Firefox와 LÖVE](story-firefox/desktop.json) |
| M5-E | GPT-6.2 Sol · medium 및 Codex GPT-6 통합 세션 | 미측정 | 미측정 | 미측정 | Sol이 로컬 증거와 미실시 범위를 독립 확인했고 통합 담당자가 재현 명령과 이 보고서를 갱신했다. |
| M5-F | GPT-6.3 Astra · xhigh | 미측정 | 재개 후 약 5분 · 속도 제한 재시도 1회 | 미측정 | 포인터 재현과 수정, 최종 포트 그래픽 probe 5건, 레시피·복원·타이밍 원자료를 독립 검토했다. [검토 기록](assessment-final.md) |
