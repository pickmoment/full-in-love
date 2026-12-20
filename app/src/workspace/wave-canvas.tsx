import { useLayoutEffect, useRef } from 'react'

export function WaveCanvas({
  samples,
  label = 'PCM 파형',
  fit = false,
}: {
  samples?: Int16Array
  label?: string
  fit?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')
    if (!ctx) return
    function draw(ctx: CanvasRenderingContext2D) {
      if (fit) node.width = Math.max(1, Math.round(node.getBoundingClientRect().width))
      const { width, height } = node
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#333346'
      ctx.fillRect(0, height / 2, width, 1)
      if (!samples) return
      ctx.beginPath()
      const scale = (height / 2 - 2) / 32768
      for (let x = 0; x < width; x++) {
        const start = Math.floor((x * samples.length) / width)
        const end = Math.floor(((x + 1) * samples.length) / width)
        let low = samples[start]
        let high = low
        for (let i = start + 1; i < end; i++) {
          low = Math.min(low, samples[i])
          high = Math.max(high, samples[i])
        }
        const top = height / 2 - high * scale
        const bottom = height / 2 - low * scale
        ctx.moveTo(x + 0.5, top)
        ctx.lineTo(x + 0.5, Math.max(top + 1, bottom))
      }
      ctx.strokeStyle = getComputedStyle(node).color
      ctx.stroke()
    }
    draw(ctx)
    if (!fit) return
    const observer = new ResizeObserver(() => draw(ctx))
    observer.observe(node)
    return () => observer.disconnect()
  }, [samples, fit])
  return <canvas ref={canvas} width={640} height={90} role="img" aria-busy={!samples} aria-label={label} />
}
