export const sizes = ['640×360', '1280×720', '1024×768', '3440×1440', '360×800']
export type Display = { width: number; height: number; integer: boolean }
export const initialDisplay: Display = { width: 640, height: 360, integer: false }
export function viewport({ width, height, integer }: Display) {
  const fit = Math.min(width / 640, height / 360)
  const scale = integer && fit >= 1 ? Math.floor(fit) : fit
  const left = (width - 640 * scale) / 2,
    top = (height - 360 * scale) / 2
  return {
    scale,
    left,
    top,
    fallback: integer && fit < 1,
    logical(x: number, y: number) {
      if (!(scale > 0 && x >= left && x < left + 640 * scale && y >= top && y < top + 360 * scale)) return
      return { x: (x - left) / scale, y: (y - top) / scale }
    },
  }
}

// object-fit: contain may leave space outside the canvas content.
export function windowPoint(rect: DOMRect, size: Display, x: number, y: number) {
  const scale = Math.min(rect.width / size.width, rect.height / size.height)
  if (!(scale > 0)) return
  return {
    x: (x - rect.left - rect.width / 2) / scale + size.width / 2,
    y: (y - rect.top - rect.height / 2) / scale + size.height / 2,
  }
}
