# M5-F 독립 출시 검토 · 2026-12-18

**로컬 구현과 자동 시험은 통과했다. 첫 출시는 보류한다.** M4까지의 공식 완료와 M5-08의 실제 배포·기기 검증이 남았다. M5-09의 T8은 별도 관찰 항목이다. [시험 계획](../../../docs/TEST_PLAN.md#1-첫-출시-조건) · [품질 기준](../../../docs/M5_INTEGRATION_RELEASE.md#62-증거와-출시-조건) · [단계 판정](../../../docs/ROADMAP.md#1-p0-개발-순서와-완료-조건)

구현과 분리된 검토 세션에서 소스와 실패 기록을 읽고 최종 정적 빌드의 그래픽 진단과 포인터 오류를 재현했다. [독립 검산 코드](assessment-review.py)는 제품의 집계·압축 해제 코드를 호출하지 않고 Python 표준 라이브러리와 Pillow로 원자료를 읽는다. [초기 검산](assessment-review-initial.json)과 [최종 검산](assessment-review.json)을 구분해 보관했다.

## 실행·계측의 판정

- **M5-01 · P0-03, T1** — [Controller](../../src/runtime/controller.ts)는 실행과 revision, epoch, 마지막 완료 프레임을 검사한다. 성능 보고를 받는 분기는 멈춤 감시 시각을 갱신하지 않는다. [Worker](../../src/runtime/runner.worker.ts)는 고정 포트의 OpenAL 정리 오류가 겹칠 때 대기 중인 Lua 스택을 먼저 보낸다. 두 브라우저에서 수집을 켜거나 꺼도 `main.lua:265`의 원래 오류가 한 번 기록됐다. 별도 Lua 오류, 오디오 정지, 강제 종료 후 해제도 확인했다. 이 수정은 고정 포트 내부의 오디오 오류를 제거하지 않는다. [초기 실패](performance-debug/README.md) · [최종 Chrome](performance-lifecycle-chrome/browser.json) · [최종 Firefox](performance-lifecycle-firefox/browser.json)
- **실패 후 입력** — 독립 재현에서 640×360 실행 중 터치 ID 23을 누르고 `Error`, `Stopped(released=true)`를 보낸 뒤 같은 revision을 재시작했다. 수정 전에는 ID 24의 누름이 거절되고 이전 ID 23의 이동이 전달됐다. 실패 상태에서는 포인터 취소가 일찍 반환해 ID가 남았다. 종료 시 ID를 비운 뒤 같은 입력에서 새 누름은 전달되고 이전 이동은 거절됐다. [단위 회귀](../../tests/controller.test.ts)와 최종 두 브라우저의 `pointerAfterFailure`에서도 오류 뒤 새 입력을 확인했다.
- **숨김·크기·초점** — 헤드리스 환경이 탭 전환 뒤에도 전경으로 보고해 두 시험 모두 편집기의 `document.hidden`과 `visibilitychange`를 제어했다. 처음·숨김·복귀·크기 변경의 epoch는 2·3·4·5였다. Chrome에서는 Lua `setMode`로 800×600이 됐다. Firefox에서 같은 호출은 WebGL 컨텍스트 생성 오류를 냈다. 이 포트의 실행 중 Lua 크기 변경은 지원 판정을 보류한다. Firefox에서는 시험 코드로 Worker의 실제 캔버스 크기를 바꿔 제품이 보낸 `Size`와 새 보고 창을 확인했다. 다음 실행의 1024×768 선택은 양쪽 모두 실제 출력과 일치했다. 360×800에서 숫자 갱신 뒤 초점이 유지됐고 가로 넘침 없이 실행·정지를 조작했다. [Chrome 화면](performance-lifecycle-chrome/narrow.png) · [Firefox 화면](performance-lifecycle-firefox/narrow.png)
- **M5-02 · P0-13, T7** — [최종 진단 5회](assessment-final.json)에서 Chrome·Firefox와 LÖVE 11.4의 빈 장면은 0회·0바이트였다. RGBA8 16×8 텍스처로 512바이트가 증가했고 8회 그리기는 1회 제출·7회 배칭으로 집계됐다. `present` 직후 호출 수가 0으로 초기화됐고 그 뒤에 Worker 완료 콜백이 왔다. [고정 어댑터](../../src/runtime/adapters/love.ts)에는 같은 프레임의 두 값을 신뢰할 수 있게 읽는 경로가 없어 각각 ‘측정 불가 · 실행기 미지원’이 타당하다. 유효한 0과 잘못된 텍스처 표본의 UI 분리는 시험 메시지로 확인했다. Lua에서 인쇄한 999는 콘솔에만 남았다.
- **M5-03 · P0-13, T7** — [고정 측정](performance.md)의 두 브라우저 × 두 설정 × 세 실행에서 준비 후 600간격씩 다시 계산했다. Chrome 33건과 Firefox 15건의 시간·중앙값·P95가 독립 시계의 상하한 안에 들었다. 수집을 끄면 보고가 없었고 두 모드에서 실행당 Ready 한 번과 Heartbeat, 오디오 시작·정지가 유지됐다. 기본 산책의 15개 파일과 모드별 ZIP·`.love`의 파일 해시가 일치했다. [데스크톱 8회](performance-desktop/desktop.json)에서 시트 로드와 Quad 생성은 실행당 1회·4회였고 반복·재진입의 추가 생성은 없었다.

고정 측정의 편집기는 `index-Bc1bhL6D.js`, 포인터 정리 후 최종 편집기는 `index-DFJpiWXC.js`다. 두 측정과 최종 진단의 Worker는 모두 `runner.worker-Bd7quxRO.js`이며 SHA-256은 `cbbf2f7c6b96c17df0df64ca1de059610d621ffcd0ce7396522507488cdda4ed`다. 최종 편집기에서 입력과 상태 전이를 다시 시험했다. 고정 수치는 수정 전 편집기에서 얻은 Worker 완료 간격으로, 실제 기기 주사율과 성능 보장값은 미측정이다. [최종 빌드 해시](build-files.sha256)

## 통합과 잔여 조건

| 요구사항 | 로컬 근거와 재시험 조건 |
|---|---|
| M5-04 · P0-04~12 · T3·4·6 | [레시피](recipes.md)의 9개 기본 예제와 R05 패키지 변형에서 고정·제작 에셋, 기본·변경을 조합한 40건씩을 대조했다. Chrome·Firefox·데스크톱의 설정, 바인딩, Lua 및 파일 해시가 일치했다. 환경마다 바인딩 반례 11건과 카탈로그 반례 3건을 거부했다. |
| M5-05 · P0-01·02·06~12·14·15 · T2~6 | [vA](story-chrome/story.json)와 [vB](story-firefox/story.json)의 웹 실행·백업·ZIP·`.love`에서 각 게임 파일 17개가 일치했다. 두 버전에서 달라진 게임 파일은 `main.lua`, 코인과 음악 WAV로 한정됐다. 시트 A/C/B/D의 RGBA, 피벗, 4 FPS, 마지막 대사와 목적지가 유지됐다. [데스크톱](story-firefox/desktop.json)의 원본 두 형식과 계측 사본 두 형식이 정상 종료했다. |
| M5-06 · P0-14·15 · T2 | 저장·합성 동시 실패 후 백업에는 137 BPM 원본이 남고 미완성 음악만 빠졌다. 재출력한 16개 기존 파일은 동일했고 복원한 음악은 96,000샘플이었다. [M1~M4 기록](history.json)의 게임 해시는 보관 백업·게임 ZIP의 8·11·11·17개와 각각 일치한다. M4의 누락·손상 출력 재생성과 손상 원본 거부를 구분했다. |
| M5-07 · P0 전체 · T1~7 | [단위 54건](unit.log)과 [빌드](build.log), [최종 회귀](regression-final/)의 실행·복원, 패키지 취소, 네 크기와 두 Fit 정책, PCM과 소스 수명을 대조했다. [M0 비교](report.md)는 편집기와 GC 조건 차이 때문에 힙 개선율을 추정할 근거가 없다. |
| M5-08 · 선행 단계와 기술 검증 1~4 | **출시 보류.** [M4 완료 조건](../2026-12-18-m4-local/report.md#남은-완료-조건)을 닫고, 대상 HTTPS의 서로 다른 출처·하위 경로에서 헤더, MIME·해시, 카탈로그, 재배포 고지와 런타임 구성을 확인한다. 동일 후보로 입력·실행·정지·저장·복원·출력을 반복한다. 실제 키보드·터치와 한글 조합, 웹·데스크톱 음원 청취가 남았다. [재판정 절차](report.md#출시-재판정) |
| M5-09 · T8 | 참가자 시험은 미실시다. 세 과제별 성공 인원, 시간과 막힌 위치를 별도로 기록한다. |

## 재현

`app/`에서 [정적 서버와 고정 시험](../../README.md#재현-시험)을 준비한 뒤 실행한다. 독립 검산은 Python 3.9.6과 Pillow 11.3.0, 최종 진단은 Node.js 24.21.0으로 실행했다. 진단은 성능 고정 반복을 마친 뒤 별도로 실행했다.

```sh
RESULT=results/2026-12-18-m5-local
python3 "$RESULT/assessment-review.py"
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/m0-inspect/pw \
M5_ASSESSMENT_OUTPUT=/private/tmp/m5-graphics-recheck.json \
node "$RESULT/assessment.mjs" /private/tmp/m0-inspect/love.app/Contents/MacOS/love
```
