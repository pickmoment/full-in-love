import { viewport, sizes } from '../../src/runtime/viewport.ts'

export const vectors = sizes.slice(1).flatMap((size) =>
  [false, true].flatMap((integer) => {
    const [width, height] = size.split('×').map(Number)
    const v = viewport({ width, height, integer })
    const { left, top, scale } = v
    const right = left + 640 * scale,
      bottom = top + 360 * scale
    return [
      [width / 2, height / 2],
      [left, top],
      [right - 0.01, top],
      [left, bottom - 0.01],
      [right - 0.01, bottom - 0.01],
      [left - 0.01, top],
      [left, top - 0.01],
      [right, top],
      [left, bottom],
      [0, 0],
    ].map(([x, y]) => ({ width, height, integer, x, y, result: v.logical(x, y) }))
  }),
)
