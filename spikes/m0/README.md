# Full in Love · M0

브라우저에서 편집한 `main.lua`를 실제 LÖVE 11.4.0으로 실행한다. 게임이 멈춰도 정지와 편집은 계속 가능하다. **편집은 메모리에만 남는다.** 새로고침 전에 원하는 버전을 실행하고 해당 실행본을 내려받는다.

[구현 명세](../../docs/M0_SPIKE.md) · [Chrome 및 데스크톱 결과](results/2026-12-18-lovejs-compat-chrome/report.md) · [Firefox 결과](results/2026-12-18-lovejs-compat-firefox/report.md) · [Safari 관찰](results/2026-12-18-lovejs-compat-safari/report.md)

![실행 화면](results/2026-12-18-lovejs-compat-chrome/running.png)

## 로컬 실행

Node.js 22.18 이상이 필요하다. 측정 환경은 Node.js 22.23.1, npm 10.9.8, macOS 26.5.2, Google Chrome 안정판이다. 저장소 루트에서 아래 순서로 실행한다.

```sh
cd spikes/m0
npm ci
npm run prepare:runtime
npm test
npm run build
npm run serve:static
```

[http://localhost:4173/m0/](http://localhost:4173/m0/)에서 **실행**을 누른다. 서버는 `dist/`의 파일만 읽는다. Vite의 개발 서버, API, 외부 CDN은 사용하지 않는다. 정적 서버의 캐시 수명은 300초다. 재빌드 직후 같은 브라우저에서 시험할 때는 캐시를 비운다. 게임의 논리 크기는 640×360이고 좁은 화면에서는 CSS로 축소한다.

별도 터미널에서 같은 폴더로 이동해 자동 시험을 실행한다.

```sh
cd spikes/m0
npm run test:e2e
```

기본값은 설치된 Google Chrome의 별도 헤드리스 프로필이다. 다른 브라우저는 아래처럼 Playwright용 바이너리를 설치해 선택한다.

```sh
npx playwright install chromium firefox
M0_BROWSER=chromium M0_RESULTS=test-output/chromium npm run test:e2e
M0_BROWSER=firefox M0_RESULTS=test-output/firefox npm run test:e2e
```

기본 출력 폴더는 `test-output/`이다. `measurements.json`에 실행·네트워크·콘솔 기록과 메모리 표본, `hashes.json`에 웹 입력 및 ZIP 파일의 SHA-256이 남는다. 정상본 `m0.love`와 화면 캡처도 보관한다. 같은 경로로 반복하면 해당 시험 파일을 갱신한다. `node scripts/source-hash.mjs`는 문서와 결과를 제외한 구현·시험·고정 자산의 소스 해시를 출력한다.

## 수동 시험

1. 정상 실행에서 한글 ‘별을 모아요’, 투명 배경의 토끼, 위치와 속도를 확인한다. 방향키를 누른 채 편집기를 클릭하고 이동이 멈추는지 본다. 게임 화면 클릭으로 입력을 되찾고 Esc로 편집기로 돌아온다.
2. `local speed = 120`을 240으로 바꾼다. **변경 사항 있음**이 뜨며 현재 화면에는 120이 남아야 한다. 다운로드 버튼의 실행 번호와 버전을 확인한다. 다시 실행하면 속도는 240, 로그의 `step`은 160에서 220으로 바뀐다.
3. Space를 길게 눌러 0.25초 효과음이 한 번만 들리는지 확인한다. L로 반복음을 켜고 정지·연속 재실행 시 즉시 사라지는지 듣는다. S 두 번으로 색 반전과 복귀를 확인한다. F는 게임의 `probe.txt`만 쓰고 읽는다. [다른 저장 영역](http://localhost:4173/m0/?saveScope=other)의 초기 로그는 `probe=absent`다.
4. 오류 발생 모드의 원문에 [game/move.lua](fixture/game/move.lua) 6행과 `M0_ERROR`가 보이는지 확인한다. 정상으로 바꿔 다시 실행한다. 아래 로그 선택기로 이전 오류를 다시 볼 수 있다.
5. 초기화, 갱신, 그리기 무한 반복을 각각 3회 실행한다. `ENTER hang-…` 이후 소스를 수정하고 정지한다. 초기화는 첫 프레임 전에, 나머지는 첫 화면 후에 멈춘다. 전경에서 2초간 진행이 없으면 정지를 안내한다. 약 500ms 후 강제 종료 기록이 남고 정상 재실행 시 편집값이 유지되어야 한다.
6. 데스크톱에는 **정상 실행본**을 내려받는다. 다운로드 로그에서 파일별 SHA-256을 펼친다. [LÖVE 11.4 공식 배포본](https://github.com/love2d/love/releases/tag/11.4)의 실행 파일을 사용한다. macOS 설치 예시는 `/Applications/love.app/Contents/MacOS/love`이고, 이번 시험은 임시 폴더에 푼 앱을 사용했다.

```sh
LOVE=/Applications/love.app/Contents/MacOS/love
"$LOVE" --version
"$LOVE" test-output/m0.love
GAME=$(mktemp -d)
unzip -q test-output/m0.love -d "$GAME"
(cd "$GAME" && find . -type f -exec shasum -a 256 {} +)
"$LOVE" "$GAME"
```

두 형식에서 1~3번의 화면, 키, 소리를 비교한다. 데스크톱은 같은 게임 저장 이름을 재사용한다. 웹은 실행 종료와 함께 게임의 가상 파일 시스템을 버린다. 무한 반복 시험본을 데스크톱에서 열면 브라우저의 정지 버튼을 사용할 수 없다.

## 런타임과 범위

- [runtime.lock.json](runtime.lock.json)에 원본 URL, 커밋, 빌드 옵션, 라이선스와 해시를 기록했다. `vendor/`에는 [love.js 11.4.1](https://registry.npmjs.org/love.js/-/love.js-11.4.1.tgz)의 `package/src/compat/love.js`, `love.wasm`, [MIT 원문](vendor/love.js.LICENSE) 및 [LÖVE 11.4와 의존성 고지](vendor/love.LICENSE)를 보관한다. `prepare:runtime`은 이 파일들과 글꼴, 수정한 로더의 해시를 확인한 후 정적 자산을 준비한다. 빌드 전에도 같은 검증을 실행한다.
- 네이티브 WASM은 원본 그대로 사용한다. [로더 처리](src/adapters/prepare-love.mjs)는 자동 IDBFS 연결과 동적 JS 평가를 제거하고 실행별 HOME을 지정한다. [Worker 어댑터](src/adapters/love.ts)는 SDL이 요구하는 캔버스·키 이벤트를 연결한다. Emscripten의 `postMainLoop`에서 첫 프레임과 이후 약 250ms 간격의 진행 신호를 보낸다. LÖVE 기본 오류 처리기의 traceback을 원문으로 전달한다. 일반 출력은 실행당 1,000줄까지 표시한다.
- [오디오 어댑터](src/adapters/audio.ts)는 포트의 OpenAL이 디코딩한 정적 PCM을 편집기의 Web Audio로 전달한다. 실행별 GainNode와 소스를 끊어 멈춘 Worker의 소리도 차단한다. 이 실험의 단발음·반복음에 맞춘 구현으로 스트리밍, 공간 음향, 모든 OpenAL 옵션은 검증하지 않았다.
- [실행 관리자](src/controller.ts)는 요청 번호와 편집 버전을 분리한다. [실행본](src/bundle.ts)은 루트의 `main.lua`를 포함한 9개 파일이다. 모드 변경은 `mode.lua`에만 반영한다. Worker에는 구조화 복사한 파일을 전달하고, 같은 바이트를 ZIP에 담는다. 게임의 일시 저장은 매번 새 MEMFS의 `/home/<saveScope>/love/full-in-love-m0`에 둔다. 사용자 프로젝트 영구 저장과 임의 코드에 대한 브라우저 전체 격리는 M0에서 보장하지 않는다.
- 토끼 PNG, 배경 PNG, PCM WAV는 이 실험용으로 제작했다. 글꼴은 [Galmuri 2.40.3](https://registry.npmjs.org/galmuri/-/galmuri-2.40.3.tgz)의 `package/dist/Galmuri11.ttf`에서 예제 한글과 ASCII를 추려 FullInLoveM0로 이름을 바꿨다. 원본 [SIL OFL 1.1](fixture/licenses/Galmuri.txt)을 게임에 포함한다. 재생성이 필요한 경우 Python 3.9, fontTools 4.60.2에서 `python3 scripts/subset.py /path/to/Galmuri11.ttf`를 사용한다. 임의의 한글 문장을 모두 포함하는 글꼴은 아니다.
