import { step, type Lab } from './lesson.ts'
export const transfer: Lab = {
  title: '같은 레이스, 세 엔진',
  topic: '다른 엔진으로 확장',
  controls: 'Space 출발 · ← → 이동 · R 초기화',
  goal: '졸업작에서 한 가지 규칙을 골라 다른 엔진으로 옮길 준비를 해요. 연습판에서는 같은 입력을 주고 결과를 비교하는 유령 레이스를 만들어요.',
  reuse:
    '단위와 입력, 물리 갱신, 도착 사건을 분리해요. 수업의 엔진별 코드에서 2초 뒤 같은 위치가 되는지 비교하세요.',
  play: [
    'Space로 출발해 →를 누르세요. 위쪽은 내 차, 아래는 지연된 기록이에요.',
    '도착 후 R을 누르세요. 시간과 좌표를 바꿔도 같은 규칙인지 확인하세요.',
  ],
  challenge:
    '졸업작의 한 기능을 선택해 다른 엔진에서 같은 입력 세 가지를 재현하세요. 시작, 경계 직전, 경계 도달 결과를 표로 비교하고 변경 전후를 각각 Git 커밋으로 남기세요.',
  engines: [
    'Update에서 입력을 읽고 FixedUpdate에서 Rigidbody를 갱신해요. 시각적 이동만 필요하면 Update와 Time.deltaTime을 사용해요.',
    '입력 맵으로 조작을 분리하고 _physics_process에서 물리를 갱신해요. CharacterBody2D.velocity에는 초당 속도를 지정해요.',
    'Enhanced Input의 축을 읽고 Tick의 DeltaSeconds로 시간에 따른 변화를 계산해요. 1미터는 기본 100 Unreal 단위예요.',
  ],
  lessons: [
    step(
      'meters(px,scale)',
      '공간 단위를 먼저 맞춰요',
      '픽셀과 월드 단위 사이의 환산 기준을 정하고 규칙에는 미터를 사용해요.',
      [
        '100픽셀은 항상 1미터일까요?',
        '프로젝트의 미터당 픽셀 수에 따라 달라져요.',
        '이 레이스의 50픽셀은 1미터예요. Unity에서 1단위를 1미터로 약속하면 500픽셀은 10단위예요.',
      ],
      'px를 미터당 픽셀 수 scale로 나눠 미터를 반환하세요. scale은 양수예요.',
      '기준선 왼쪽은 음수도 허용해요.',
      '결승선 거리가 10m로 표시돼요.',
      'return px',
      'return px/scale',
      `expect("도착",meters(500,50),10) expect("음수",meters(-75,100),-0.75)`,
    ),
    step(
      'axis(left,right)',
      '장치에서 행동을 분리해요',
      '키 이름을 직접 처리하는 부분과 규칙에 들어가는 방향 값을 구분해요.',
      [
        '양쪽을 한꺼번에 누르면?',
        '오른쪽은 +1, 왼쪽은 -1을 더해요.',
        '키보드와 컨트롤러가 같은 축 값을 주면 이후 계산은 공통이에요.',
      ],
      'left,right 두 참·거짓 값에서 왼쪽 -1, 오른쪽 1, 둘 다 누르거나 떼면 0을 반환하세요.',
      'true는 숫자 1과 달라요. and 1 or 0으로 바꿀 수 있어요.',
      '좌우 입력에 따라 방향 표시가 바뀌어요.',
      'return 0',
      'return (right and 1 or 0)-(left and 1 or 0)',
      `expect("양쪽",axis(true,true),0) expect("왼쪽",axis(true,false),-1) expect("오른쪽",axis(false,true),1) expect("정지",axis(false,false),0)`,
    ),
    step(
      'advance(x,dir,dt)',
      '서로 다른 FPS에서 같은 거리를 가요',
      '엔진의 프레임 콜백은 다르지만 이동 거리는 속도와 시간으로 정해요.',
      [
        '3초면 결승선을 넘을까요?',
        '초속 4m로 2초 달리면 8m예요. 3초면 12m지만 결승선은 10m예요.',
        '구간을 0부터 10까지로 제한하면 다음 프레임에도 안전해요.',
      ],
      '위치 x에서 초속 4m로 dir 방향에 dt초만큼 이동한 뒤 0~10으로 제한한 값을 반환하세요.',
      '먼저 이동하고 마지막에 math.max, math.min을 적용해요.',
      'Space 후 오른쪽을 누르면 차가 움직여요.',
      'return x',
      'return math.max(0,math.min(10,x+dir*4*dt))',
      `for _,fps in ipairs({30,60,120}) do local x=0 for i=1,2*fps do x=advance(x,1,1/fps) end expect(fps.." FPS",x,8) end expect("후진",advance(1,-1,1),0) expect("도착",advance(9,1,1),10)`,
    ),
    step(
      'crossed(before,after,goal)',
      '도착 이벤트를 한 번만 보내요',
      '상태가 바뀌는 순간에만 도착 처리를 해요.',
      [
        '매 프레임 점수가 오르면?',
        '도착선 위에 계속 있을 때는 새 사건이 없어요.',
        '선 아래에서 선 위로 넘어가는 순간을 비교하면 중복을 막아요.',
      ],
      'before가 goal 미만이고 after가 goal 이상일 때만 true를 반환하세요.',
      '경계에 정확히 도달한 경우도 포함하세요.',
      '도착 기록이 한 번만 생겨요.',
      'return false',
      'return before<goal and after>=goal',
      `expect("경계",crossed(9,10,10),true) expect("통과",crossed(1,3,2),true) expect("중복",crossed(10,10,10),false) expect("역방향",crossed(8,2,4),false)`,
    ),
    step(
      'accept(last,incoming)',
      '늦게 온 기록을 걸러요',
      '지연과 순서 뒤바뀜을 로컬에서 재현해요. 외부 연결 없이 번호가 있는 위치 기록을 전달해요.',
      [
        '오래된 위치가 나중에 오면?',
        '유령 차가 뒤로 튀어 보일 수 있어요.',
        '순서 번호 seq를 비교하고 가장 새로운 정보만 유지해요.',
      ],
      'last가 nil이거나 incoming.seq가 더 크면 incoming, 아니면 last를 돌려주세요.',
      '같은 번호는 중복이에요.',
      '0.2초마다 도착한 새 기록 번호가 늘어나요.',
      'return last',
      `if not last or incoming.seq>last.seq then return incoming end
return last`,
      `local a,b={seq=4},{seq=3} expect("최초",accept(nil,b),b) expect("역순",accept(a,b),a) expect("중복",accept(a,{seq=4}),a) expect("최신",accept(b,a),a)`,
    ),
    step(
      'sample(a,b,t)',
      '유령의 위치를 보간해요',
      '한 주기 늦게 그리면 두 기록 사이의 위치를 부드럽게 보여줄 수 있어요.',
      [
        '새 기록이 늦으면 어디에 그릴까요?',
        '이 실습에서는 마지막 값에 멈추고 다음 기록을 기다려요.',
        '두 시각이 같으면 나누지 말고 새 위치를 택해요.',
      ],
      'a와 b의 time, x로 시각 t의 x를 구하세요. 구간 밖은 양 끝으로 제한하고 시간이 같으면 b.x를 반환하세요.',
      '비율은 (t-a.time)/(b.time-a.time)이에요.',
      '두 차가 10m에서 멈춰요. 엔진별 예제와 2초의 8m를 대조하세요.',
      'return a.x',
      `if a.time==b.time then return b.x end
local k=math.max(0,math.min(1,(t-a.time)/(b.time-a.time)))
return a.x+(b.x-a.x)*k`,
      `local a,b={time=1,x=2},{time=3,x=8} expect("보간",sample(a,b,1.5),3.5) expect("끝",sample(a,b,4),8) expect("처음",sample(a,b,0),2) expect("동시",sample(a,{time=1,x=5},1),5)
love.keypressed("space") for i=1,32 do simulate(1,0.1) end expect("도착 기록",finished,true) expect("유령 도착",ghost,10) love.keypressed("r") expect("초기화",x,0)`,
    ),
  ],
}

export const ports = [
  {
    engine: 'Unity · C#',
    setup:
      'Race.cs에 넣고 빈 GameObject에 붙여요. 월드 X를 미터로 보고 Play 후 Inspector에서 위치를 확인해요.',
    code: `using UnityEngine;
public class Race : MonoBehaviour {
    float x;
    void Update() {
        x = Mathf.Clamp(x + 4f * Time.deltaTime, 0f, 10f);
        transform.position = Vector3.right * x;
    }
}`,
  },
  {
    engine: 'Godot 4 · GDScript',
    setup: 'Node2D에 연결하고 실행 중 원격 트리에서 position.x를 확인해요. 1m를 50픽셀로 표시해요.',
    code: `extends Node2D
var x := 0.0
func _process(delta):
    x = clampf(x + 4.0 * delta, 0.0, 10.0)
    position.x = x * 50.0`,
  },
  {
    engine: 'Unreal Engine 5 · C++',
    setup:
      'ARace 액터에 float XMetres = 0.f; 필드와 Tick 오버라이드를 선언하세요. 생성자에서 PrimaryActorTick.bCanEverTick = true;로 켜고 이동 가능한 루트 컴포넌트를 추가해요.',
    code: `void ARace::Tick(float DeltaSeconds) {
    Super::Tick(DeltaSeconds);
    XMetres = FMath::Clamp(XMetres + 4.f * DeltaSeconds, 0.f, 10.f);
    SetActorLocation(FVector(XMetres * 100.f, 0.f, 0.f));
}`,
  },
]
