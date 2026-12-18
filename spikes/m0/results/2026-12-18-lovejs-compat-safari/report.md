# Safari 부분 확인 · 2026-12-18

Safari 26.5.2, macOS 26.5.2, Apple M5 Pro, 로컬 [정적 사이트](http://localhost:4173/m0/). Chrome 자동 시험과 동일한 love.js 11.4.1 compat WASM과 [정상 게임 파일](../2026-12-18-lovejs-compat-chrome/hashes.json)을 사용했다. 최종 로그 처리 보완 전 빌드의 전경 창에서 화면과 실행 로그를 확인했다. 당시 앱 전체 소스 해시는 수집하지 않았다.

| 실행 | 확인한 값 |
|---|---|
| #1 정상 | LOVE 11.4.0, 첫 화면 415ms, step=160, 한글 제목과 토끼 표시, 오른쪽 이동 x=149, tone=play, probe match=true M0 120, shader=true 및 false |
| #2 초기화 반복 | ENTER hang-load, 첫 프레임 없이 강제 종료 501ms |
| #3 정상 | 새로고침 없이 첫 화면 109ms, probe=absent, step=160 |

첫 화면, 입력, 저장, 반전과 초기화 복구를 1회 관찰했다. 전체 자동 시험, 갱신·그리기 정지, 반복 측정, 메모리, 음향 청취 및 HTTPS 배포는 미실시다. Safari는 지원 확정 대상에서 제외한다. [기준 판정](../2026-12-18-lovejs-compat-chrome/report.md)
