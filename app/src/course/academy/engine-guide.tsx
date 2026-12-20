import type { AcademyId } from '../../project/model.ts'
import { academy } from './index.ts'
import { ports } from './transfer.ts'

const checklist = [
  '조작 한 가지와 끝나는 조건을 적어요. 3D라면 축과 한 칸의 크기, 카메라 위치도 정해요.',
  '입력과 판정, 화면 표시를 나눠요. 프레임 속도가 달라도 같은 거리인지 확인하세요.',
  '문과 벽, 모서리에서 동시에 조건이 맞을 때 어느 사건이 먼저인지 정하세요. 재시작할 때 카메라와 AI도 초기화해요.',
  '빠르게 움직여도 목표가 보이는지 확인하세요. 3D에서는 가까운 면과 멀리 있는 면의 가림도 살피세요.',
  '같은 입력에서 변경 전후를 비교하세요. 버전별 백업이나 Git 커밋으로 되돌릴 지점을 만들어요.',
  '배포본을 열어 파일 누락과 초기 상태를 점검하고 다른 엔진에서도 비교할 입력과 예상 결과를 세 가지 남기세요.',
]
export function GraduationGuide({ index }: { index: number }) {
  return (
    <details className="courseWhy">
      <summary>2D와 3D 졸업작 점검</summary>
      <p>{checklist[index]}</p>
      {index === 4 && (
        <>
          <p>
            팀 실습에서는 한 사람이 조작하고 한 사람이 재현 순서를 적은 뒤 역할을 바꿔요. 혼자라면 다음 날
            기록만 읽고 같은 문제를 찾아보세요.
          </p>
          <p>
            버전 관리 실습은 프로젝트 ZIP을 별도 폴더에 풀고 진행해요. Git이 설치되어 있다면 그 폴더에서 아래
            명령으로 첫 버전을 기록하세요.
          </p>
          <pre>{'git init\ngit add -- main.lua\ngit commit -m "첫 조작 구현"'}</pre>
          <p>
            main.lua에서 한 가지 규칙을 고친 뒤 git diff로 변경된 줄을 확인하세요. 같은 입력으로 재시험하고
            결과를 기록한 뒤 변경을 별도 커밋으로 남기세요. 다른 소스와 사용 권한이 있는 에셋도 팀과 공유할 때
            함께 관리하세요.
          </p>
        </>
      )}
    </details>
  )
}

export function EngineGuide({ id }: { id: AcademyId }) {
  return (
    <>
      <details className="courseWhy">
        <summary>다른 엔진에서는 어떻게 쓸까요?</summary>
        {academy[id].engines.map((text, i) => (
          <p key={text}>
            <strong>{['Unity', 'Godot', 'Unreal Engine'][i]}</strong> · {text}
          </p>
        ))}
      </details>
      {id === 'transfer' && (
        <details className="courseWhy">
          <summary>세 엔진의 이동 코드와 실습 방법</summary>
          <p>
            외부 엔진에서 실행하는 예제예요. 시작 위치 0에서 오른쪽 입력을 계속 준 경우를 가정해요. 2초에는
            8m, 2.5초부터 10m예요. 한 프레임 차이는 허용하세요.
          </p>
          {ports.map((p) => (
            <details key={p.engine} className="courseHint">
              <summary>{p.engine}</summary>
              <p>{p.setup}</p>
              <pre>{p.code}</pre>
            </details>
          ))}
          <p>
            2초 뒤 Unity는 8단위, Godot은 400픽셀, Unreal은 800cm인지 비교하세요. 실제 입력을 연결한 다음에는
            멈춤과 반대 방향도 시험하세요.
          </p>
        </details>
      )}
    </>
  )
}
