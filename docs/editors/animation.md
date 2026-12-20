# 애니메이션 편집기

M3 · P0-07, P0-13 · T4, T7

[요구사항](../../PRD.md) · [공통 조작](../UX.md) · [저장 형식](../DATA_MODEL.md) · [시험 계획](../TEST_PLAN.md)

## 걷기 프레임 추가하기

중앙에 현재 그림, 아래에 번호가 붙은 프레임 목록, 오른쪽에 FPS·반복·이전 그림 겹치기를 둔다. 편집 중인 프레임과 재생 중인 프레임을 각각 테두리와 재생 표시로 구분한다.

| 조작 | 편집 결과 |
|---|---|
| 새 동작 만들기 | 첫 그림의 크기로 셀을 정한다. 빈 동작은 투명 프레임 한 장으로 시작한다 |
| 추가·복제 | 선택한 항목 다음에 추가하고 새 ID를 선택한다. 복제본을 [픽셀 편집기](pixel.md)에서 고쳐도 원본은 유지된다 |
| 순서 변경 | 드래그 또는 앞·뒤 이동 버튼으로 순서를 바꾼다. 선택은 ID를 따라가고 취소하면 이전 순서로 돌아간다 |
| 이전 그림 겹치기 | 직전 그림을 반투명으로 표시한다. 첫 장에는 겹칠 그림이 없다. 재생과 출력에서는 숨긴다 |
| 삭제 | 다음 항목 또는 남은 마지막 항목을 선택한다. 한 장만 남으면 삭제를 막는다 |

**이미지로 추가**에서 PNG·JPEG·WebP를 [픽셀로 변환](pixel.md#이미지-픽셀화와-크기-조절)해 선택한 프레임 뒤에 삽입하거나 그 자리에 교체한다. 크기가 다른 그림은 현재 셀에 비율을 유지해 맞춘다. **크기 조절**이나 가져오기에서 셀 크기를 바꾸면 모든 프레임을 함께 변환한다. 기존 프레임 ID와 순서, FPS와 반복 설정은 유지한다. 한 번에 실행 취소할 수 있다.

재생 중 프레임을 수정하면 재생을 멈추고 편집 대상을 표시한다. FPS가 0 이하이거나 숫자가 아니면 마지막 유효값을 유지한다.

## 재생과 출력

재생은 첫 장에서 시작한다. 경과 시간에 FPS를 곱해 내림한 값을 0부터 세는 순번으로 쓴다. 반복하면 프레임 수로 나눈 나머지를 사용하고, 한 번 재생하면 마지막 장의 표시 시간이 끝날 때 정지한다. 빈 그림도 시간을 차지한다.

[프레임 계약](../DATA_MODEL.md) 2장에 맞춰 시트와 Lua 표를 함께 생성한다. P0의 한 동작은 예시에서 `walk`라 부른다. 아래는 균일 셀 전용 코드 조각이다. 실제 경로와 동작 이름을 사용하며 선언과 초기화는 [Lua 편집기](lua.md)에서 나눠 적용한다.

```lua
-- 공통 선언
local sheet, clip, quads, elapsed

-- love.load 내부
local data = require("assets.hero_frames")
sheet = love.graphics.newImage(data.pages[1])
clip, quads, elapsed = data.clips.walk, {}, 0
for i, f in ipairs(data.frames) do
    quads[i] = love.graphics.newQuad(f.x, f.y, f.w, f.h, sheet:getDimensions())
end

-- love.update(dt) 내부
elapsed = elapsed + dt

-- love.draw 내부
local n = #clip.frames
local k = math.floor(elapsed / clip.frames[1].duration)
local index = (clip.loop and k % n or math.min(k, n - 1)) + 1
local frame = clip.frames[index].frame
love.graphics.draw(sheet, quads[frame], 100, 100, 0, 1, 1, 16, 32)
```

그리기 예시는 32×32 캐릭터의 발을 (100, 100)에 둔다. 실제 코드에는 선택한 기준점을 반영한다. 변환 실패 시 이전 PNG와 새 표를 조합하지 않는다. P1의 가변 표시 시간과 잘린 아틀라스에는 별도 재생 코드를 제안한다.

## 확인 사례

- **T4** · 32×32 그림 세 장을 A·C·B 순서로 배치한다. 4 FPS에서 0초, 0.25초, 0.5초에 A·C·B가 표시된다. 0.75초에는 반복 시 A, 단발 시 B다. 시트는 96×32다.
- **T7** · 한 실행에서 100회 그려도 시트 로드는 한 번, Quad 생성은 세 번이다. 재실행과 동시에 바뀐 프레임 수가 반영된다.
