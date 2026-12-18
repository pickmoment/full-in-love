# P0-03 · P0-13 · T7 성능 표시와 걷기 시트 재사용

## 브라우저 측정

macOS 26.5.2 arm64의 로컬 정적 편집기 `http://localhost:4174/m1/`와 별도 출처 실행기 `http://localhost:4175/runner/`에서 Chrome 159.0.8154.108과 Firefox 159.0을 헤드리스로 실행했다. 고정 love.js 런타임은 11.4.1 compat다. 측정 대상은 기본 산책의 640×360 Fit 초원이다. 입력이나 효과 난수를 발동시키지 않고 전경 조건을 확인했다.

매 실행을 새 Worker로 시작해 첫 완료 이후 120프레임을 준비하고 600간격을 기록했다. 두 모드는 같은 독립 시계로 `postMainLoop` 진입·반환 시간을 기록했다. 각 보고의 FPS·중앙값·P95를 독립 관측값이 허용하는 범위와 대조했다. 두 브라우저에서 켜기와 끄기를 각각 세 번 측정했다. 아래 수치는 600간격 전체에서 계산한 값이다. 실제 화면 주사율이나 GPU 렌더링 시간으로 해석할 수 없다.

| 브라우저 | 계측 | 반복 | FPS | 중앙값 (ms) | P95 (ms) |
|---|---|---:|---:|---:|---:|
| Chrome | 끄기 | 1 | 59.9982 | 16.7 | 17.6 |
| Chrome | 끄기 | 2 | 60.0036 | 16.7 | 17.4 |
| Chrome | 끄기 | 3 | 60.0084 | 16.7 | 17.4 |
| Chrome | 켜기 | 1 | 60.0006 | 16.7 | 17.5 |
| Chrome | 켜기 | 2 | 60.0030 | 16.7 | 17.6 |
| Chrome | 켜기 | 3 | 60.0012 | 16.7 | 17.0 |
| Firefox | 끄기 | 1 | 120.0720 | 8.0 | 10.0 |
| Firefox | 끄기 | 2 | 120.0961 | 8.0 | 9.0 |
| Firefox | 끄기 | 3 | 120.0240 | 8.0 | 10.0 |
| Firefox | 켜기 | 1 | 120.0961 | 8.0 | 9.0 |
| Firefox | 켜기 | 2 | 120.0000 | 8.0 | 9.0 |
| Firefox | 켜기 | 3 | 120.0000 | 8.0 | 9.0 |

측정 구간 내 켜기 모드에서 Chrome의 보고 33개와 Firefox의 보고 15개가 모두 독립 시계의 범위에 들었다. 끄기 모드에는 성능 보고가 없었고 Ready·Heartbeat와 오디오 예약·해제가 양쪽 모드에서 동작했다. 실행기에 전달한 파일의 경로별 SHA-256은 모드별 ZIP·.love의 전체 파일과 일치했다. 두 브라우저 및 계측 모드의 ZIP·.love 바이트는 모두 SHA-256 `d61be24f34d5a08a89359b052706b63add1a1b8561be04fe3b78756edb05b021`로 일치했다. [Chrome 원자료와 파일 해시](performance-chrome/browser.json) · [Firefox 원자료와 파일 해시](performance-firefox/browser.json)

## 계측 수명과 오류

보고는 현재 프로젝트·실행 ID·revision·epoch가 맞고 완료 프레임이 진행했을 때만 반영됐다. 실제 크기 보고, 같은 revision의 새 실행, 실행 중 코드 편집에서도 표시 revision, 비정상 정지, 360px 폭에서 게임 입력과 정지에 대한 확인을 포함했다. 루틴의 가시성 시험은 헤드리스 탭 전환에서 전경 상태가 바뀌지 않아 편집기의 `document.hidden`과 `visibilitychange`를 제어했다.

실패한 실행에서 눌린 포인터가 다음 실행까지 남던 문제를 편집기 Controller의 종료 처리에서 수정했다. 최종 편집기 번들 `index-DFJpiWXC.js`를 사용해 두 브라우저에서 마우스를 누른 상태로 Lua 오류를 내고, 다음 실행이 동일한 캔버스의 누름·놓기를 받았음을 확인했다. 고정 반복의 편집기 번들은 `index-Bc1bhL6D.js`였고, 두 편집기 빌드는 동일한 실행기 Worker `runner.worker-Bd7quxRO.js`의 SHA-256 `cbbf2f7c6b96c17df0df64ca1de059610d621ffcd0ce7396522507488cdda4ed`를 기록했다. [최종 Chrome 수명 시험](performance-lifecycle-chrome/browser.json) · [최종 Firefox 수명 시험](performance-lifecycle-firefox/browser.json)

Chrome은 Lua를 통해 실제 출력 800×600으로 바꿨다. Firefox에서 같은 Lua 호출이 고정 포트의 WebGL 컨텍스트 생성 오류를 내는 것을 보존했다. Firefox의 수명 시험에서는 별도 시험 코드로 Worker가 소유한 캔버스의 크기를 바꿔 제품 어댑터가 보낸 `Size`를 확인했다. 양쪽 브라우저에서 편집기 출력 설정을 고른 뒤 새로 실행하면 1024×768의 실제 `Size`와 새 epoch가 관찰됐다. [첫 실패 및 재시험 설명](performance-debug/README.md)

고정 포트에서 드로우콜·텍스처 메모리의 신뢰 가능한 연결점이 확인되지 않아 두 값은 각각 실행기 미지원으로 표시했다. Lua 로그의 성능 수치 모방은 콘솔에서만 보였다. 별도의 UI 시험에서 테스트 실행·epoch에 유효한 0과 잘못된 텍스처 메모리 값을 주입해 각 표시 상태를 확인했다. [포트 그래픽 조사](assessment.md)

## 데스크톱 재사용

LÖVE 11.4에서 시드 4205와 프레임마다 0.0625초의 고정 입력을 사용했다. 기본 산책, 수정 산책, 끝 프레임이 투명한 수정 산책과 기본 R05를 각 두 번 별도로 시작했다. 산책의 각 실행은 초원과 숲을 세 번 왕복했다. 실제 드로우 호출의 Quad 식별자와 그리기 기준점, 시트 각 칸의 RGBA 해시, 이동·정지·반복 끝, 대사와 목적지를 확인했다.

| 시험 사본 | 실행당 그리기 | 초기 시트·Quad | 초기화 이후 추가 |
|---|---:|---:|---:|
| 기본 산책 | 142 | 1 · 4 | 0 · 0 |
| 수정 산책 | 96 | 1 · 4 | 0 · 0 |
| 마지막 칸이 투명한 산책 | 96 | 1 · 4 | 0 · 0 |
| 기본 R05 | 33 | 1 · 4 | 0 · 0 |

계측 Lua는 시험 사본에만 붙였다. 반복 후 생성한 게임 파일의 해시와 잠금 목록을 원본과 대조했다. [네이티브 호출, 입력과 파일 해시](performance-desktop/desktop.json)

## 명령

```sh
node --test tests/controller.test.ts tests/performance.test.ts
M5_BROWSER=chrome M5_RESULTS=results/2026-12-18-m5-local/performance-chrome node tests/e2e/m5-performance.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/m0-inspect/pw M5_BROWSER=firefox M5_RESULTS=results/2026-12-18-m5-local/performance-firefox node tests/e2e/m5-performance.mjs
M5_RESULTS=results/2026-12-18-m5-local/performance-desktop node tests/desktop/m5-performance.mjs /private/tmp/m0-inspect/love.app/Contents/MacOS/love
M5_SMOKE=lifecycle M5_BROWSER=chrome M5_RESULTS=results/2026-12-18-m5-local/performance-lifecycle-chrome node tests/e2e/m5-performance.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/m0-inspect/pw M5_SMOKE=lifecycle M5_BROWSER=firefox M5_RESULTS=results/2026-12-18-m5-local/performance-lifecycle-firefox node tests/e2e/m5-performance.mjs
```
