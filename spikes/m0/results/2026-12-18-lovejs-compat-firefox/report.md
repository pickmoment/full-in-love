# M0 결과 · Firefox · 2026-12-18

**로컬 M0-01~07 자동 시험 통과.** Playwright 전용 Firefox 159.0 (v1572) 헤드리스, macOS 26.5.2 arm64, Apple M5 Pro 48 GiB. 정식 배포판의 지원 확정은 보류한다. 기준 기기, [포트 버전·소스 해시와 채택 조건](../2026-12-18-lovejs-compat-chrome/report.md)은 Chrome 시험과 같다.

- [재현 절차](../../README.md) 후 `M0_BROWSER=firefox M0_RESULTS=results/2026-12-18-lovejs-compat-firefox npm run test:e2e`. 측정 당시 Playwright 브라우저 폴더는 임시 경로로 지정했다.
- 전경 탭 1360×830, `http://localhost:4173/m0/`, COOP·COEP 없음, `crossOriginIsolated=false`, Worker·OffscreenCanvas 지원. `application/wasm` 4,720,726 B, 로더 325,066 B. 웹 LÖVE 11.4.0, 데스크톱 11.4.0. [실행별 파일 해시, 환경, 콘솔·네트워크 로그](measurements.json)와 [정상본 비교](hashes.json).
- 첫 시도에서 멈춘 OffscreenCanvas를 포함한 Playwright 캡처가 시간 초과됐다. 진입 로그와 무응답 안내를 확인한 후 정지하고 캡처하는 순서로 바꿔 전체 시험을 다시 실행했다.

| 시험 | 실행과 관찰 | 판정 |
|---|---|---|
| M0-01 | #1 하위 경로 200, 콘솔 오류 없음, [한글과 투명 PNG](running.png) | 로컬 통과 |
| M0-02 | #6→7 step 160→220, 포커스 이탈 후 x=124 유지. Space 1회, PCM 0.25초. [수정 화면](edited.png) | 자동 통과, 청취 미실시 |
| M0-03 | #8→9 [모듈 오류 6행](error.png)에서 정상 복귀. other #2→3 문법 오류도 복구 | 통과 |
| M0-04a | #10,12,14 진입 후 Ready 없이 정지, 241~243으로 복귀 | 3/3 통과 · [초기화](hang-load-stopped.png) |
| M0-04b | #16,18,20 첫 화면 뒤 갱신 정지, 244~246으로 복귀 | 3/3 통과 · [갱신](hang-update-stopped.png) |
| M0-04c | #22,24,26 첫 화면 뒤 그리기 정지, 247~249로 복귀 | 3/3 통과 · [그리기](hang-draw-stopped.png) |
| M0-05 | #27→30 최신 요청 310만 반영, 음원 종료 및 출력 차단, 이전 이벤트 폐기, #31 시작 취소 | 자동 통과, 잔음 청취 미실시 |
| M0-06 | #32 probe 일치, other #1 파일 없음, 편집기 표식과 소스 보존 | 게임 파일 API 범위 통과 |
| M0-07 | other #1 (201,118,166) → [반전](inverted.png) (54,137,89) → [복귀](restored.png) | 통과 |
| M0-08 | [정상본](m0.love)은 Chrome 다운로드와 동일. 데스크톱은 [공통 시험](../2026-12-18-lovejs-compat-chrome/desktop.log) 참조 | 별도 재실행·청취 미실시 |

| 측정 (performance.now, ms) | 개별 값 | 중앙값 | 최대 |
|---|---|---:|---:|
| 페이지 → 실행 활성화 | 126, 29, 46 | 46 | 126 |
| 새 컨텍스트 첫 실행 | 182, 102, 113 | 113 | 182 |
| 캐시 있는 재실행 | 89, 89, 90, 89, 89 | 89 | 90 |
| 강제 종료 | 499, 500, 501 / 501, 501, 501 / 500, 499, 500 | 500 | 501 |
| 종료 뒤 정상 실행 | 94, 96, 97 / 97, 96, 97 / 91, 97, 98 | 97 | 98 |

Firefox의 메모리는 CDP 측정 대상에서 제외했다. 실제 HTTPS 배포 시험은 미실시다.
