# 반짝임 효과 편집기

M4 · P0-10 · T6

[요구사항](../../PRD.md) · [공통 조작](../UX.md) · [저장 형식](../DATA_MODEL.md) · [시험 계획](../TEST_PLAN.md)

## 별 획득 효과 조정하기

반짝임 프리셋을 열면 중앙에 별과 배경을 표시한다. 배경 클릭은 그 위치에서 한 번 방출하고 ‘다시 보기’는 이전 입자를 비운 뒤 같은 위치에서 재생한다. 게임의 별 수나 점수는 바뀌지 않는다.

| 속성 | 조작과 표시 | 확인할 변화 |
|---|---|---|
| 색 | 색 선택과 알파 슬라이더 | 시작 색에서 같은 색의 투명 상태로 사라진다 |
| 개수 | 한 번에 방출할 입자 수를 정수로 입력 | 단일 방출에 요청한 수가 달라진다 |
| 속도 | 초당 이동할 논리 픽셀 수 입력 | 0이면 제자리에서 사라진다 |
| 수명 | 초 단위 입력 | 마지막 입자가 사라지는 시점이 달라진다 |

잘못된 값은 해당 필드 옆에 단위와 범위를 표시한다. 현재 입력을 고칠 때까지 마지막 유효 설정으로 재생한다는 사실을 알린다. 빠른 미리보기와 실제 게임에서 난수에 따른 개별 입자 위치는 달라질 수 있다.

## Lua로 연결하기

‘Lua로 사용’에서 입자 이미지와 설정 파일 경로를 확인한다. 아래 예시는 설정 모듈이 [원본 필드](../DATA_MODEL.md) 1.4절과 같은 이름으로 값을 반환하고 흰색 입자 PNG를 함께 출력하는 방식이다. 파일 경로는 예시다.

```lua
-- 공통 선언
local spark, cfg

-- love.load 내부
cfg = require("assets.spark")
local texture = love.graphics.newImage("assets/spark.png")
spark = love.graphics.newParticleSystem(texture, cfg.count * 4)
spark:setParticleLifetime(cfg.lifetimeSec)
spark:setSpeed(cfg.speedPxPerSec)
spark:setSpread(2 * math.pi)
local c = cfg.colorRGBA
spark:setColors(c[1], c[2], c[3], c[4], c[1], c[2], c[3], 0)

-- love.update(dt) 내부
spark:update(dt)

-- love.draw 내부, 게임과 같은 좌표계
love.graphics.draw(spark)
```

예시 버퍼는 한 번에 네 묶음을 담는다. 다음 코드는 [효과음](audio.md)의 `coinSound`가 준비된 상태에서 사용자가 선택한 충돌 처리 위치에만 넣는다. 새 방출 위치로 옮길 때 기존 입자는 그대로 둔다.

```lua
if touching and not star.collected then
    star.collected = true
    score = score + 1
    spark:setPosition(star.x, star.y)
    spark:emit(cfg.count)
    coinSound:stop()
    coinSound:play()
end
```

## 확인 사례 · T6

- 별 하나에 10프레임 연속 닿아도 점수 증가, 방출 요청, 효과음 재생 요청은 각각 한 번이다. 두 번째 별에 닿으면 각 요청이 한 번씩 추가된다.
- 속도 0, 수명 0.5초로 한 번 방출한다. 입자는 원점에서 사라지고 0.6초 후 남지 않는다. 수명 0은 적용되지 않는다.
- 입자 버퍼가 가득 차도 수집 상태와 점수는 유지된다. P1의 카메라·시간 효과를 사용하지 않고도 획득 결과를 확인할 수 있다.
