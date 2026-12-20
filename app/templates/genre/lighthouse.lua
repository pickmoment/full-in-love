-- 당신은 오늘 퇴직하는 등대지기입니다. 해오름호 선장 해진은 당신의 딸이에요.
local watch=require("watch")
local game={levels=6,story=true,goal="암초에 닿기 전에 딸 해진과 바다에서 신호를 보낸 사람을 찾으세요.",
  controls="Enter로 교신과 조사 전환 · 숫자 또는 터치로 조작 · J 교신 다시 보기 · H 도움 · R 초기화"}
game.cues={knock="assets/knock.wav"}
game.titleScreen,game.header,game.buttons,game.practiceAt=watch.titleScreen,watch.header,watch.buttons,watch.practiceAt

-- 각 장의 교신은 순서대로 읽습니다. 세 번째 물건은 주인공이 직접 쓴 옛 일지예요.
local cases={
  {
    name="똑, 똑, 똑",time="00:00",task="비상등 켜기",keys={1,2},order={2,1,3},
    call={
      {"keeper","정전이다. 퇴직하는 날까지 말썽이구나. 해진아, 어디니?"},
      {"daughter","등대 앞이야. 아빠 데리러 왔는데… 잠깐. 엔진 좀 끌게."},
      {"daughter","들려? 똑, 똑, 똑. 누가 자꾸 배 밑을 두드려."}
    },
    story="등대에 전기가 끊겼다. 기름으로 켜는 비상등을 찾자.",
    labels={"유리 덮개","기름통","옛 일지 1"},
    evidence={"불을 붙이기 직전에 덮개를 닫는다.","덮개를 열어 둔 채 기름부터 채운다.","열 살 해진이와 정한 약속. 집에 오면 문을 세 번 두드리기."},
    actions={"덮개 닫기","급유","점화"},guide="수첩의 순서대로 비상등을 켜세요. 세 번 누르면 점검합니다.",
    hint="기름을 채우고 덮개를 닫은 뒤 불을 붙이세요.",
    result="안개 속에 불이 하나 더 켜졌다",
    why="해진  “아빠, 우리 배 옆에 뭐가 뒤집혀 있어. 저기서 빛이 나.”"
  },
  {
    name="물 위의 암호",time="00:01",task="빛으로 답하기",keys={2},signal={1,2,2,1,2},
    call={
      {"daughter","뒤집힌 고깃배에 사람이 매달려 있어! 손전등으로 내 배를 치고 있어."},
      {"keeper","불빛이 짧게, 길게, 길게… 저거 우리 섬에서 쓰던 구조 신호야!"},
      {"daughter","저 사람한테 우리가 봤다고 알려 줘. 불이 점점 약해져."}
    },
    story="구조를 요청한 사람에게 빛으로 답하자. 암호 쪽지에 답신 방법이 있다.",
    labels={"신호표","암호 쪽지","옛 일지 2"},
    evidence={"짧은 빛은 점, 긴 빛은 선이다.","받은 신호를 끝에서부터 거꾸로 보내면 ‘봤다’는 뜻.","폭풍이 온 밤, 세 번의 노크를 기다렸다. 해진이는 오지 않았다."},
    actions={"짧게","길게","한 칸 취소"},guide="위쪽의 점과 선을 읽고 아래쪽에 다섯 번의 빛으로 답하세요.",
    hint="오른쪽부터 길게, 짧게, 길게, 길게, 짧게 누르세요.",
    result="상대가 손전등을 크게 흔들었다",
    why="해진  “내가 옆에 있을게. 두 배가 같이 암초 쪽으로 밀려가고 있어.”"
  },
  {
    name="암초까지 몇 분",time="00:03",task="시각 계산",keys={1,2},logged=23*60+40,offset=20,drift=30,
    call={
      {"guard","해경 구조정입니다. 두 배가 암초에 닿기까지 얼마나 남았죠?"},
      {"daughter","엔진을 끈 건 내 시계로 밤 11시 40분. 그때부터 떠밀렸어."},
      {"keeper","그 시계 아직도 느리잖아. 시보랑 비교한 기록이 여기 있다."}
    },
    story="엔진을 끈 시각을 바로잡고, 떠밀리는 시간을 더해 암초 도착 시각을 알리자.",
    labels={"시보 기록","해류 표","옛 일지 3"},
    evidence={"해진의 시계는 실제보다 20분 느리다.","엔진을 끈 지점에서 암초까지 30분 걸린다.","그날 만복이 혼자 배를 띄웠다. 나더러 여기서 불을 비추랬다."},
    actions={"-10분","+10분","시각 확정"},guide="해진의 시계에서 시작해요. 오차와 이동 시간을 반영한 뒤 확정하세요.",
    hint="기록에 20분과 30분을 더하세요. 자정을 넘깁니다.",
    result="오전 0시 30분까지, 남은 시간은 27분",
    why="해경  “북쪽으로 갑니다. 우리 배가 바닥에 걸리지 않게 길을 짚어 주세요.”"
  },
  {
    name="북쪽 물길",time="00:06",task="항로 그리기",keys={1},start=16,buoy=6,port=5,
    reefs={[2]=true,[9]=true,[12]=true,[19]=true},fuel=7,
    call={
      {"guard","안개가 짙습니다. 중간 부표를 지나야 구조정이 갈 수 있어요."},
      {"daughter","아빠, 저 사람 모자 좀 봐. 만복 아저씨가 늘 쓰던 노란색이야."},
      {"keeper","열 살 때 물에 빠진 널 건져 준… 그 만복이 말이냐?"}
    },
    story="해경 구조정의 길을 그리자. 청록색 부표를 거쳐 깃발까지 가야 한다.",
    labels={"바닷길 지도","연료 계기","옛 일지 4"},
    evidence={"빨강은 암초, 청록 고리는 길을 표시한 중간 부표다.","수색에 쓸 연료를 남기려면 일곱 칸 안에 도착해야 한다.","만복의 노란 모자가 먼저 보였다. 그 아래 해진이가 매달려 있었다."},
    actions={"← 서","↑ 북","↓ 남","→ 동"},guide="배 옆 칸을 누르거나 방향키로 이동하세요. 청록 고리를 거쳐 깃발까지 가세요.",
    hint="북쪽 두 칸, 동쪽 두 칸, 북쪽 한 칸, 동쪽 두 칸.",
    result="해경이 도착하자 두 불빛이 갈라졌다",
    why="해진  “큰 파도가 왔어! 고깃배가 멀어져. 아저씨가 안 보여!”"
  },
  {
    name="사라진 노란 모자",time="00:13",task="무전 대조",keys={1,2},claim=2,proof=1,
    call={
      {"guard","북쪽에 깜박이는 불 하나, 남쪽에 흰 불 하나. 어느 쪽이 사람입니까?"},
      {"daughter","아빠, 나는 남쪽이야. 북쪽에서 아까 그 신호가 또 보여."},
      {"keeper","잠깐, 수색대 무전 하나가 기록과 안 맞는다. 그냥 지나치면 안 돼."}
    },
    story="잘못된 무전과 그 말을 반박할 증거를 하나씩 고르자.",
    labels={"부표 철거증","해진의 무전","옛 일지 5"},
    evidence={"수색 구역 북쪽의 낡은 부표는 오늘 낮에 철거했다.","“내 배는 남쪽에 있어. 흰 등을 켜 놨어.”","해진이가 그날 물었다. ‘아빠는 왜 나 찾으러 안 왔어?’"},
    claims={"남쪽 흰 등은 해진이 배다.","북쪽은 낡은 부표다. 지나가자.","북쪽 빛이 파도에 가려진다."},
    guide="기록과 모순되는 무전을 고른 뒤 그 말을 반박할 기록을 고르세요.",
    hint="2번 무전에서는 북쪽에 부표가 있다고 해요. 1번 철거증을 보세요.",
    result="북쪽에서 만복이 손을 흔들었다",
    why="해진  “아빠, 이번엔 내가 아저씨를 집에 데려갈 차례야.”"
  },
  {
    name="마지막 교대",time="00:24",task="갑판 비추기",keys={2},
    call={
      {"daughter","내가 아저씨 쪽으로 줄 달린 튜브를 던질게. 발밑만 밝혀 줘."},
      {"keeper","그날 널 찾으러 못 간 건… 내가 떠나면 등대 불이 꺼질까 봐서였다."},
      {"daughter","알아, 아빠. 그때도 그 불빛 보고 버텼어. 이번에도 부탁해."}
    },
    story="암초까지 6분. 해진이 튜브를 던질 수 있게 남쪽 배의 갑판을 비추자.",
    labels={"반사경 도면","해진의 부탁","옛 일지 6"},
    evidence={"반사경의 두 틈으로 빛이 들어오고 나간다.","남쪽 배가 내 배야. 갑판이 보이면 튜브를 던질게.","그날 새벽 문이 세 번 울렸다. 해진이의 작은 손이었다."},
    actions={"1번 회전","2번 회전","3번 회전"},guide="반사경을 눌러 두 틈을 맞추세요. 남쪽의 해진에게 빛을 보내세요.",
    hint="빛을 위로, 오른쪽으로, 아래로 꺾으세요."
  }
}

local decisions={
  [2]={question="저 사람이 신호를 받았다. 어느 배를 먼저 보낼까?",
    {"해경 구조정을 북쪽으로 보낸다","구조 장비가 있다. 배가 커서 깊은 길로 돌아가야 한다."},
    {"옥자 이모의 어선 두 척을 부른다","얕은 남쪽 길을 안다. 안개 속에서 두 배가 함께 움직여야 한다."}},
  [5]={question="“아빠, 만복 아저씨 맞아!” 한 곳만 비출 수 있다.",
    {"남쪽 갑판을 비춘다  ·  해진에게 맡긴다","아저씨와 가장 가깝다. 해진이 흔들리는 갑판에서 튜브를 던져야 한다."},
    {"북쪽 바다를 비춘다  ·  수색대가 접근한다","해진은 배 안에 머문다. 수색대가 암초 가까이 들어가야 한다."}}
}

local village={
  [3]={name="옥자 이모의 시계",logged=23*60+50,offset=10,drift=30,
    call={
      {"aunt","나 옥자야. 우리 두 척 다 나왔어. 암초에 닿기까지 얼마나 돼?"},
      {"aunt","해진이가 엔진 껐다고 무전했지. 내 시계로 밤 11시 50분이었어."},
      {"keeper","옥자 누나, 그 시계 느리잖아. 낮에 맞춰 본 기록부터 볼게."}
    },
    story="옥자 이모의 기록을 실제 시각으로 고치고, 떠밀릴 시간을 더하자.",
    labels={"시계 점검표","해류 표","옛 일지 3"},
    evidence={"옥자 이모의 시계는 실제보다 10분 느리다.",cases[3].evidence[2],cases[3].evidence[3]},
    guide="옥자 이모의 시계에서 시작해요. 오차와 이동 시간을 더한 뒤 확정하세요.",
    hint="기록에 10분과 30분을 더하세요.",
    why="옥자  “남쪽으로 가면 빨라. 두 배가 지날 길을 좀 찾아 줘.”"},
  [4]={name="남쪽의 샛길",buoy=18,reefs={[6]=true,[8]=true,[12]=true,[19]=true},
    call={{"aunt","우리 배는 작아서 남쪽으로 갈 수 있어. 청록 부표를 찾아 줘."},cases[4].call[2],cases[4].call[3]},
    story="옥자 이모의 어선들을 남쪽 부표로 안내하자. 부표를 찍고 깃발까지 가야 한다.",
    hint="동쪽 두 칸, 북쪽 한 칸, 동쪽 두 칸, 북쪽 두 칸.",
    result="어선 두 척이 도착하자 두 불빛이 갈라졌다"},
  [5]={call={{"aunt","북쪽은 빛이 깜박이고 남쪽은 흰 불이야. 저 중에 누가 해진이지?"},cases[5].call[2],cases[5].call[3]},
    claim=3,proof=2,claims={"북쪽 빛이 물결을 따라 움직여.","남쪽에 흰 불이 보여.","북쪽이 해진이 배야. 남쪽을 수색해."},
    hint="3번 무전에서는 해진이 북쪽에 있대요. 2번 해진의 말을 확인하세요."}
}
local search={task="만복 비추기",
  call={
    {"daughter","내가 좀 더 다가가면 돼. 나한테 또 가만히 있으라고 할 거야?"},
    {"keeper","해진아, 계속 말을 걸어 줘. 네 목소리가 들리면 아저씨가 버틸 거야."},
    {"daughter","…아저씨! 나 해진이야! 눈 감지 마요. 지금 불이 갈 거예요!"}
  },
  story="암초까지 6분. 수색대가 만복을 볼 수 있게 북쪽 바다를 비추자.",
  labels={"반사경 도면","수색대 요청","옛 일지 6"},
  evidence={cases[6].evidence[1],"북쪽에서 깜박이는 불을 비춰 주세요. 우리가 다가갈게요.",cases[6].evidence[3]},
  guide="반사경을 눌러 두 틈을 맞추세요. 북쪽의 만복에게 빛을 보내세요.",
  hint="빛을 위로, 오른쪽으로, 다시 위로 꺾으세요."}

local function loadScene(s)
  local c={}
  for k,v in pairs(cases[s.level]) do c[k]=v end
  local variant=s.level==6 and s.rescue==2 and search or s.crew==2 and village[s.level]
  for k,v in pairs(variant or {}) do c[k]=v end
  s.case=c
  s.callOpen=true
end

function game.inspect(s,index)
  return false
end

function game.ready(s)
  return false
end

function game.sequence(input,pattern)
  return false
end

function game.hint(s)
  return nil
end

function game.reply(signal)
  return signal
end

function game.arrival(c)
  return c.logged
end

function game.neighbor(c,pos,dir)
  return pos
end

function game.docked(s)
  return false
end

function game.refute(c,claim,proof)
  return false
end

function game.outlet(turn,entry)
  return nil
end

function game.trace(turns,rescue)
  return 0
end

function game.ending(s)
  return "교대 기록"
end

local function reset(s)
  s.input,s.minutes,s.route,s.claim,s.turns={},s.case.logged,{s.case.start},nil,{3,3,1}
  s.beam=game.trace(s.turns,s.rescue)
  s.message=s.case.guide
end

function game.new(level,beat,practice)
  local path=not practice and love.filesystem.getInfo("rescue.txt") and love.filesystem.read("rescue.txt") or ""
  local crew=level>=3 and path:sub(1,1)=="2" and 2 or 1
  local rescue=level==6 and path:sub(2,2)=="2" and 2 or 1
  local saved=love.filesystem.getInfo("journal.txt") and love.filesystem.read("journal.txt") or ""
  local s={level=level,practice=practice,crew=crew,rescue=rescue,seen={},mistakes=0,clock=0,journal={},pages=0}
  loadScene(s)
  for i=1,#cases do
    if saved:find(tostring(i),1,true) then s.journal[i]=true s.pages=s.pages+1 end
  end
  reset(s)
  s.message=s.case.story
  return s
end

local function solve(s,ui)
  if decisions[s.level] and not s.choice then
    s.decision=decisions[s.level]
    return
  end
  s.outcome="win"
  if not s.practice then love.filesystem.write("rescue.txt",s.crew..s.rescue) end
  if s.seen[3] and not s.journal[s.level] then
    s.journal[s.level]=true
    s.pages=s.pages+1
    local pages={}
    for i=1,#cases do if s.journal[i] then pages[#pages+1]=i end end
    love.filesystem.write("journal.txt",table.concat(pages))
  end
  if s.level==6 and s.pages==6 then ui.cue("knock",1.08,0.55) end
  ui.reward(190,148,true)
end

local function retry(s,message)
  s.mistakes=s.mistakes+1
  reset(s)
  s.message=message
end

local function operate(s,i,ui)
  local c=s.case
  if s.level==1 or s.level==2 then
    if s.level==2 and i==3 then
      table.remove(s.input)
      s.message=c.guide
      return
    end
    local pattern=c.order or game.reply(c.signal)
    s.input[#s.input+1]=i
    if #s.input==#pattern then
      if game.sequence(s.input,pattern) then solve(s,ui)
      else retry(s,s.level==1 and "불이 꺼졌어요. 급유할 때 덮개 상태를 확인하세요." or "응답이 없어요. 암호 쪽지의 읽는 방향을 확인하세요.") end
    end
  elseif s.level==3 then
    if i<3 then s.minutes=(s.minutes+(i==1 and -10 or 10))%1440
    elseif s.minutes==game.arrival(c) then solve(s,ui)
    else retry(s,"시각이 어긋났어요. 시계의 오차를 어느 쪽으로 보정할까요?") end
  elseif s.level==4 then
    local pos=game.neighbor(c,s.route[#s.route],i)
    if not pos then s.message="해도 밖이나 암초로는 갈 수 없어요. 연료는 그대로예요." return end
    s.route[#s.route+1]=pos
    if game.docked(s) then solve(s,ui)
    elseif #s.route>c.fuel then retry(s,"연료가 부족해요. 청록 부표를 지나는 짧은 길을 찾아보세요.")
    else s.message=pos==c.port and "부표를 먼저 지나야 해요." or c.guide end
  elseif s.level==5 then
    if not s.claim then s.claim=i s.message="선택한 무전과 직접 모순되는 기록을 제시하세요."
    elseif not s.seen[i] then s.message="조사 화면으로 돌아가 그 기록을 먼저 읽으세요."
    elseif game.refute(c,s.claim,i) then solve(s,ui)
    else retry(s,"그 기록으로는 반박할 수 없어요. 깜박이는 빛을 확인하세요.") end
  else
    s.turns[i]=s.turns[i]%4+1
    s.beam=game.trace(s.turns,s.rescue)
    if s.beam==3 then solve(s,ui)
    else s.message=c.guide end
  end
end

function game.press(s,key,x,y,ui)
  if s.outcome then return end
  key=watch.input(s,key,x,y)
  if key=="l" then
    s.logOpen=not s.logOpen
  elseif s.logOpen then
    if key=="return" then s.logOpen=false end
  elseif key=="j" and not s.decision then
    s.callOpen=not s.callOpen
  elseif s.callOpen then
    if key=="return" or key=="space" then s.callOpen=false end
  elseif s.decision then
    if key~="1" and key~="2" then return end
    s.choice=tonumber(key)
    if s.level==2 then s.crew=s.choice else s.rescue=s.choice end
    s.decision=nil
    solve(s,ui)
  elseif key=="b" and s.practice and s.level>=3 and not s.working then
    if s.level==6 then
      s.rescue=3-s.rescue
      if s.rescue==1 then s.crew=3-s.crew end
    else s.crew=3-s.crew end
    loadScene(s)
    reset(s)
    s.seen,s.helped,s.mistakes={},false,0
    s.message=s.case.story
  elseif key=="h" then
    s.helped=true
    local i=game.hint(s)
    s.message=i and i.."번 "..s.case.labels[i].."부터 조사하세요." or s.case.hint
  elseif key=="return" then
    if s.working then s.working=false s.message=s.case.story
    elseif game.ready(s) then
      s.working=true
      s.message=s.claim and "무전과 모순되는 기록을 고르세요." or s.case.guide
      ui.reward(190,148,true)
    else s.message="아직 핵심 기록이 부족해요. H를 누르면 조사할 곳을 알려 줘요." end
  elseif key=="r" and s.working then reset(s)
  else
    local i=tonumber(key)
    if not i or i<1 or i>(s.working and s.level==4 and 4 or 3) then return end
    if s.working then
      operate(s,i,ui)
    else
      if game.inspect(s,i) then ui.impact(watch.spot(i)) end
      s.message=s.case.evidence[i]
      if game.ready(s) and i~=3 then s.message="기록을 확인했다.  "..s.case.task.." 버튼이나 Enter를 누르세요." end
    end
  end
end

function game.update(s,dt,ui)
  if s.logOpen then return end
  if s.level==1 and s.clock<1.1 and s.clock+dt>=1.1 then ui.cue("knock",0.88,0.65) end
  s.clock=s.clock+dt
end

function game.draw(s,ui)
  if s.logOpen then
    watch.journal(s,cases)
  else
    watch.draw(s,ui,game.ready(s))
  end
end

local endings={
  {
    {"해진이 던진 튜브를 만복이 잡았다. 해경이 두 사람을 끌어올렸다.",
     "만복  “이제 빚은 다 갚았다, 꼬마 선장.”"},
    {"빛이 노란 모자에 닿았다. 해경 대원이 물로 뛰어들어 만복을 안았다.",
     "만복  “해진아, 네 목소리 들으려고 눈을 뜨고 있었어.”"}
  },
  {
    {"옥자 이모가 파도를 막아 줬다. 해진이 튜브 줄을 당겨 만복을 건졌다.",
     "해진  “아저씨, 이번엔 제가 아저씨 모자까지 건졌어요.”"},
    {"빛을 따라 두 어선이 만복 양옆에 붙었다. 네 손이 동시에 그를 잡았다.",
     "옥자  “노란 모자 하나 건지겠다고 온 동네가 잠을 못 잤네.”"}
  }
}
function game.summary(s)
  if s.level==6 then
    local ending=endings[s.crew][s.rescue]
    local epilogue=s.pages==6 and "\n똑, 똑, 똑.  “아버지, 퇴근하셔야죠.”  문밖에 두 사람이 서 있었다." or ""
    return ending[1].."\n"..ending[2]..epilogue
  end
  return s.case.result.."\n"..s.case.why
end
function game.resultScreen(s,ui,clock)
  watch.result(s,ui,clock,game.ending(s),game.summary(s))
end
return game
