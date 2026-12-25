import { type FrameInfo, type Strip } from '../project/art.ts'
import { NumberField } from './number.tsx'

export type Mark = 'pivot' | 'hitbox' | 'attackBox'
export function FrameGeometry({
  doc,
  selected,
  mark,
  choose,
  apply,
}: {
  doc: Strip
  selected: number
  mark?: Mark
  choose: (mark?: Mark) => void
  apply: (info: FrameInfo, all?: boolean) => void
}) {
  const { pivot, hitbox, attackBox } = doc.frames[selected]
  const anchor = pivot ?? { x: doc.w / 2, y: doc.h }
  return (
    <div className="frameGeometry">
      <div className="artRow">
        <button
          aria-pressed={mark === 'pivot'}
          onClick={() => choose(mark === 'pivot' ? undefined : 'pivot')}
        >
          기준점 찍기
        </button>
        {(['x', 'y'] as const).map((key) => (
          <NumberField
            key={key}
            label={'기준점 ' + key.toUpperCase()}
            value={anchor[key]}
            save={(value) => apply({ pivot: { ...anchor, [key]: value } })}
          />
        ))}
        <button disabled={!pivot} onClick={() => apply({ pivot: undefined })}>
          발 중앙으로
        </button>
        <button onClick={() => apply({ pivot, hitbox, attackBox }, true)}>모든 프레임에 복사</button>
      </div>
      <div className="artRow">
        <button
          aria-pressed={mark === 'hitbox'}
          onClick={() => choose(mark === 'hitbox' ? undefined : 'hitbox')}
        >
          판정 영역 그리기
        </button>
        {hitbox &&
          (['x', 'y', 'w', 'h'] as const).map((key) => (
            <NumberField
              key={key}
              label={'영역 ' + key.toUpperCase()}
              value={hitbox[key]}
              save={(value) => apply({ hitbox: { ...hitbox, [key]: value } })}
            />
          ))}
        {hitbox && <button onClick={() => apply({ hitbox: undefined })}>영역 지우기</button>}
        <button
          aria-pressed={mark === 'attackBox'}
          onClick={() => choose(mark === 'attackBox' ? undefined : 'attackBox')}
        >
          공격 영역 그리기
        </button>
        {attackBox && <button onClick={() => apply({ attackBox: undefined })}>공격 영역 지우기</button>}
        <small>
          {mark === 'pivot'
            ? '그림에서 기준점을 클릭하세요.'
            : mark === 'hitbox' || mark === 'attackBox'
              ? '캔버스에서 사각형을 드래그하세요.'
              : '민트 · 피격 hitbox, 주황 · 공격 attackBox'}
        </small>
      </div>
    </div>
  )
}
