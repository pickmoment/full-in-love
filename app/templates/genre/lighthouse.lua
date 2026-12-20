local game = {levels=6, goal="여섯 사건의 단서를 조사하고 근거가 맞는 결론을 고르세요.", controls="카드 터치 또는 숫자 1 / 2 / 3"}
local cases={
  {
    name="꺼진 등불", question="등불이 꺼진 원인은?",
    evidence={"기름통에는 새 기름이 가득하다.","렌즈는 온전하지만 심지는 물을 먹었다.","배터리를 쓰는 장비가 아니다."},
    answers={"기름 부족","젖은 심지","깨진 렌즈"}, answer=2, keys={1,2},
    why="연료는 충분했고 렌즈는 온전했어요. 젖은 심지를 교체하면 불을 밝힐 수 있어요."
  },
  {
    name="낯선 신호", question="자정에 세 번 울린 것은?",
    evidence={"신호종 추는 바닥에 내려놓았다.","바람이 셀 때만 빈 부표가 기둥을 두드린다.","새벽 순찰표에는 자정 작업이 없다."},
    answers={"순찰 교대","신호종","떠밀린 부표"}, answer=3, keys={1,2},
    why="종에 추가 없었고 자정 순찰도 없었어요. 떠밀린 빈 부표가 기둥을 세 번 쳤어요."
  },
  {
    name="바뀐 기록", question="등대 점검 기록이 어긋난 까닭은?",
    evidence={"벽시계가 정각보다 20분 느리다.","기록의 간격은 매번 정확히 60분이다.","두 근무자의 서명은 원본과 일치한다."},
    answers={"느린 벽시계","누락된 교대","바뀐 서명"}, answer=1, keys={1,2},
    why="점검은 한 시간 간격으로 진행됐어요. 느린 시계가 기록 전체에 같은 차이를 만들었어요."
  },
  {
    name="빈 선착장", question="묶어 둔 보트는 어디로 갔을까?",
    evidence={"계선 밧줄의 끝은 오래 닳아 풀어졌다.","창고 열쇠는 당직자 주머니에 있다.","썰물 때 떠내려간 물건은 모두 서쪽 만에 닿는다."},
    answers={"창고 안","서쪽 만","동쪽 암초"}, answer=2, keys={1,3},
    why="닳은 밧줄이 끊어졌어요. 썰물의 흐름을 따라 서쪽 만에서 보트를 찾았어요."
  },
  {
    name="지워진 발자국", question="젖은 발자국이 사라진 이유는?",
    evidence={"당직자는 밤새 계단을 오르내렸다.","바닥에 평행한 솔 자국이 남았다.","청소 일지에 새벽 두 시 물청소가 적혀 있다."},
    answers={"바닥 청소","창문으로 들어온 비","교대 취소"}, answer=1, keys={2,3},
    why="일지의 물청소 시각과 바닥에 남은 솔 자국이 일치해요."
  },
  {
    name="마지막 불빛", question="바다 건너 등불이 두 개로 보인 까닭은?",
    evidence={"해도에는 건너편 등대가 하나뿐이다.","두 불빛은 정확히 같은 간격으로 깜박였다.","잔잔한 수면을 가리면 아래쪽 불빛만 사라졌다."},
    answers={"새 등대","어선의 구조 신호","수면에 비친 빛"}, answer=3, keys={2,3},
    why="빛의 간격이 같고 수면을 가리면 하나가 사라져요. 반사된 빛까지 기록하고 교대를 마칩니다."
  }
}

function game.inspect(s, index)
  return false
end

function game.ready(s)
  return false
end

function game.deduce(s, answer)
  return false
end

function game.hint(s)
  return nil
end

function game.new(level)
  local case=cases[level]
  return {case=case,seen={},message="기록을 조사해 사건의 원인을 찾으세요."}
end
function game.press(s,key,x,y,ui)
  local index=key=="return" and 4 or tonumber(key)
  if x and x>=36 and x<=604 then
    if y>=102 and y<222 then index=math.floor((y-102)/40)+1 end
    if y>=260 and y<=298 then index=4 end
  end
  if not index then return end
  if index==4 then
    s.verdict=not s.verdict
    if s.verdict and game.ready(s) then
      ui.reward(563,78,true)
    elseif s.verdict then
      s.verdict=false
      local nextClue=game.hint(s)
      s.message=nextClue and "근거 부족  ·  "..nextClue.."번 카드를 먼저 살펴보세요." or "결론을 내려면 핵심 단서 두 개를 먼저 조사하세요."
    end
    return
  end
  if index<1 or index>3 then return end
  if s.verdict then
    local correct=game.deduce(s,index)
    s.message=correct and s.case.why or "선택한 결론이 핵심 단서와 맞지 않아요."
    s.outcome=correct and "win" or "lose"
  else
    if game.inspect(s,index) then ui.impact(54,119+(index-1)*40) end
    s.message=s.case.evidence[index]
  end
end
function game.update() end
function game.draw(s,ui)
  ui.motion(590,78,42)
  ui.sprite(563,78,45)
  ui.text(s.case.name.."  ·  "..s.case.question,39,62,460)
  for i=1,3 do
    local y=102+(i-1)*40
    ui.box(36,y,568,34,0.19,s.seen[i] and not s.verdict and 0.38 or 0.25,0.36)
    local label=s.verdict and s.case.answers[i] or (s.seen[i] and s.case.evidence[i] or "단서 "..i.." 조사")
    ui.prop(54,y+17,26)
    ui.text(i.."  ·  "..label,72,y+6,519)
  end
  ui.text(s.message,39,226,560)
  ui.box(36,260,568,38,0.35,0.27,0.43)
  ui.text(s.verdict and "Enter / 터치로 조사로 돌아가기" or "Enter / 터치로 결론 내리기",36,269,568,"center")
end
function game.summary(s) return s.message end
return game
