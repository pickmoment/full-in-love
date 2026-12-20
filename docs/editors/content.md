# 게임 UI, 대화·컷신과 게임 데이터

에셋에서 **새 에셋 만들기**를 열고 원하는 용도를 선택한다. 각 문서의 편집 정보는 프로젝트와 편집용 백업에 저장한다. **Lua 저장**은 해당 모듈 한 개를 내려받는다. 함께 쓰는 그림·글꼴·소리까지 옮길 때는 게임 전체를 내보낸다.

게임에 적용하려면 **Lua로 사용**에서 변수 이름과 콜백 변경을 확인한다. 아래 예제는 기본 경로와 변수 이름을 사용한다. 각 모듈은 한 번 불러온 뒤 `love.load`에서 `:load()`를 호출한다. ID는 영문 또는 밑줄로 시작하고 영문, 숫자, 밑줄, 하이픈으로 구성한다. ID를 바꾼 뒤에는 직접 작성한 Lua에 이전 ID가 남아 있는지 확인한다.

## 상태 표시줄, 메뉴와 인벤토리

상태 표시줄에는 체력과 마나 게이지, 점수가 들어 있다. 메뉴에는 패널과 버튼, 인벤토리에는 그림을 연결할 수 있는 슬롯 10개가 들어 있다.

1. **추가할 위젯**에서 게이지, 버튼, 글자, 패널, 아이콘을 선택하고 **위젯 추가**를 누른다.
2. 640×360 미리보기에서 끌어 놓거나 X·Y, 너비와 높이를 입력한다. 겹친 위젯은 **편집할 위젯** 목록에서 선택한다. 목록의 마지막 항목이 가장 위에 보인다.
3. 문구와 색, 글자 크기, 글꼴을 고른다. 게이지에는 현재값과 최댓값을 입력하고 다른 위젯에는 PNG를 연결할 수 있다. 버튼이나 패널에 PNG를 연결한 후 **9분할 테두리(px)**에 모서리 너비를 입력한다. 예를 들어 4px이면 네 모서리의 4×4 영역은 그대로 두고 가장자리와 가운데만 늘린다. 그림이나 위젯이 작으면 가운데가 최소 1픽셀 남도록 보정한다. 0이면 그림 전체를 늘린다.
4. 게임에서는 장면을 그린 뒤 같은 논리 좌표계에서 UI를 그린다. 버튼이나 아이콘을 눌렀을 때 일어날 동작은 Lua로 작성한다.

```lua
local hud = require("assets.hud")
function love.load()
    hud:load()
end
function love.draw()
    hud:setValue("health", 58)
    hud:setValue("score", "SCORE   0030")
    hud:draw()
end
```

메뉴 모듈을 연결했다면 게임의 출력 크기와 여백을 고려해 포인터를 논리 좌표로 바꾼 다음 `menu:hit(x, y)`를 호출한다. 클릭한 위치에서 가장 위에 있는 버튼 또는 아이콘의 ID를 돌려준다. 해당 항목이 없으면 `nil`이다.

## 대화와 선택지, 컷신

- **대화와 선택지**는 두 갈래 분기로 시작한다. **컷신**은 두 장면이 2.5초와 3초 후 자동으로 넘어간다.
- 화자와 대사를 편집하고 PNG 초상화·배경, WAV 또는 OGG 시작 소리, TTF 글꼴을 연결한다. 한글 대사에는 한글 글리프가 있는 글꼴을 선택한다. 연출에서 밝아지기 또는 배경 이동을 고를 수 있다.
- **장면 추가**를 누르면 현재 장면에 다음 장면과 선택지가 모두 없을 때 새 장면으로 연결한다. 기존 장면으로 되돌아가는 연결도 만들 수 있다. ID를 바꾸면 문서 안의 목적지도 바뀌고 장면을 삭제하면 그곳을 가리키던 연결은 끝내기로 바뀐다.
- 선택지가 하나라도 있으면 입력을 기다린다. 선택지는 장면당 최대 4개다. 선택지가 없을 때 자동 진행 시간을 0초로 두면 직접 넘길 수 있다.
- **처음부터 재생** 또는 **이 장면 재생**으로 순서와 분기를 확인하고 **편집으로 돌아가기**를 누른다. 긴 대사는 여러 장면으로 나누고 게임에서 실제 글자 크기와 줄바꿈을 확인한다.

```lua
local story = require("assets.dialogue")
function love.load()
    story:load() -- 첫 장면부터 재생
end
function love.update(dt)
    story:update(dt)
end
function love.draw()
    story:draw()
end
function love.keypressed(key)
    if key == "return" or key == "space" then
        story:advance(1)
    elseif key:match("^[1-4]$") then
        story:advance(tonumber(key))
    end
end
```

특정 장면에서 시작하려면 `story:start("forest")`를 사용한다. 대화가 끝나면 `story.current`가 `nil`이 된다. 진행 중에는 `story.current.id`로 현재 장면을 확인할 수 있다.

## 캐릭터·몬스터 능력치, 아이템, 스킬과 퀘스트

캐릭터 능력치는 기사와 궁수 예시로 시작한다. 기본 경로라면 `local heroes = require("assets.character")`로 불러오고 `heroes:load()`를 호출한 뒤 `heroes:get("knight").cost`로 기사의 체력을 읽는다.

표에서 행을 선택해 아래에서 이름·설명, 숫자 세 개, PNG와 WAV 또는 OGG를 편집한다. 행을 복제해 변형을 만들거나 순서를 바꿀 수 있다. 문서 한 개에는 같은 분류의 행이 최대 512개 들어간다.

| 분류 | `power` | `cost` | `amount` |
|---|---|---|---|
| 캐릭터 | 공격력 | 체력 | 이동 속도 |
| 몬스터 | 공격력 | 체력 | 이동 속도 |
| 아이템 | 회복량 | 가격 | 최대 소지량 |
| 스킬 | 위력 | 마나 소비 | 재사용 시간(초) |
| 퀘스트 | 목표 수 | 보상 금화 | 보상 경험치 |

```lua
local records = require("assets.monster")
function love.load()
    records:load()
    local slime = records:get("slime")
    print(slime.name, slime.power, slime.cost, slime.amount)
end
function love.draw()
    records:draw("slime", 100, 180)
end
function love.keypressed(key)
    if key == "space" then records:play("slime") end
end
```

`records.rows`는 표와 같은 순서의 배열이다. `records:get(id)`는 ID가 없으면 `nil`을 돌려준다. 그림이나 소리가 비어 있으면 해당 그리기나 재생 요청을 건너뛴다. PNG는 한 장 전체를 그리므로 애니메이션 시트에서 특정 프레임을 재생하려면 애니메이션 모듈을 별도로 연결한다. 데미지 처리와 보상 지급은 게임이 담당한다.
