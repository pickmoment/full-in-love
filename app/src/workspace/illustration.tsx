import { useMemo } from 'react'
import { subjects, themes, type Design } from '../project/illustration.ts'
import { png, type Raster } from '../project/png.ts'
import { Picture } from './picture.tsx'

export function DesignPreview({
  value,
  set,
  image,
}: {
  value: Design
  set: (value: Design) => void
  image: Raster
}) {
  const { purpose, palette, style, seed, scale } = value
  const subject = subjects[purpose]
  const bytes = useMemo(() => png(image), [image])
  const repeat = purpose === 'texture'
  return (
    <div className="designSetup">
      <div
        className="designPreview checker"
        data-purpose={purpose}
        role="img"
        aria-label={subject.name + ' 생성 미리보기'}
      >
        {Array.from({ length: repeat ? 9 : 1 }, (_, i) => (
          <Picture key={i} bytes={bytes} />
        ))}
      </div>
      <div className="designOptions">
        <label>
          형태
          <select aria-label="형태" value={style} onChange={(e) => set({ ...value, style: +e.target.value })}>
            {subject.styles.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          색감
          <select
            aria-label="색감"
            value={palette}
            onChange={(e) => set({ ...value, palette: +e.target.value })}
          >
            {themes.map((name, i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          출력 크기
          <select
            aria-label="출력 크기"
            value={scale}
            onChange={(e) => set({ ...value, scale: +e.target.value })}
          >
            {subject.sizes.map((n) => (
              <option key={n} value={n}>
                {image.width * n}×{image.height * n} px
              </option>
            ))}
          </select>
        </label>
        <div className="designSeed">
          <label htmlFor="design-seed">시드</label>
          <span>
            <input
              id="design-seed"
              type="number"
              min={0}
              max={9999}
              value={seed}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                set({ ...value, seed: Math.max(0, Math.min(9999, Math.round(+e.target.value))) })
              }
            />
            <button
              type="button"
              aria-label="다음 시드"
              onClick={() => set({ ...value, seed: (seed + 1) % 10000 })}
            >
              +1
            </button>
          </span>
        </div>
        {purpose === 'character' && (
          <label>
            장비
            <select
              aria-label="장비"
              value={value.gear ?? 'auto'}
              onChange={(e) =>
                set({ ...value, gear: e.target.value === 'auto' ? undefined : +e.target.value })
              }
            >
              <option value="auto">시드로 선택</option>
              {['지팡이', '방패', '검', '맨손'].map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <small>
        {repeat
          ? '3×3 반복 미리보기 · 한 칸만 저장해요.'
          : purpose === 'tileset'
            ? '한 칸 ' + 16 * scale + 'px · 왼쪽 위부터 풀밭, 흙길, 물, 숲, 바위, 돌길, 벽, 깊은 물'
            : purpose === 'character'
              ? '장비를 고정하거나 시드로 바꿔 보세요. 생성 후 애니메이션으로 만들 수 있어요.'
              : '그림을 만든 뒤 픽셀 단위로 고칠 수 있어요.'}
      </small>
    </div>
  )
}
