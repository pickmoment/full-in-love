import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { hasPngSignature } from 'fast-png'
import { dimensions, maxEdge, maxPixels, raster, type Raster } from '../project/png.ts'
import {
  longSide,
  proportionalSize,
  resample,
  resizeStrip,
  type Sampling,
  type Size,
} from '../project/resample.ts'
import type { Strip } from '../project/art.ts'
import type { Controls } from './studio.tsx'
import { Modal } from './panels.tsx'

type SourceImage = Raster & { originalSize?: Size }

async function decodeImage(file: File): Promise<SourceImage> {
  const header = new Uint8Array(await file.slice(0, 33).arrayBuffer())
  if (header.length >= 33 && hasPngSignature(header)) {
    const view = new DataView(header.buffer)
    const w = view.getUint32(16),
      h = view.getUint32(20)
    // Preserve exact RGBA, including RGB values in transparent pixels, for editable PNGs.
    if (w <= maxEdge && h <= maxEdge && w * h <= maxPixels)
      return raster(new Uint8Array(await file.arrayBuffer()))
  } else if (
    !(header[0] === 0xff && header[1] === 0xd8) &&
    String.fromCharCode(...header.slice(8, 12)) !== 'WEBP'
  ) {
    throw Error('PNG, JPEG, WebP 이미지를 선택하세요.')
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('이미지를 읽을 수 없습니다. 파일 형식과 손상 여부를 확인하세요.')
  })
  try {
    const { width, height } = bitmap
    const scale = Math.min(1, maxEdge / width, maxEdge / height, Math.sqrt(maxPixels / (width * height)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.floor(width * scale))
    canvas.height = Math.max(1, Math.floor(height * scale))
    dimensions(canvas.width, canvas.height)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return {
      width: canvas.width,
      height: canvas.height,
      data: new Uint8Array(pixels.data.buffer),
      originalSize: scale < 1 ? { width, height } : undefined,
    }
  } finally {
    bitmap.close()
  }
}

function Preview({ image, label }: { image: Raster; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { width, height } = image
  useLayoutEffect(() => {
    ref
      .current!.getContext('2d')!
      .putImageData(new ImageData(new Uint8ClampedArray(image.data.buffer), width, height), 0, 0)
  }, [image, width, height])
  return (
    <div>
      <div className="checker">
        <canvas ref={ref} width={width} height={height} aria-label={label} />
      </div>
      {label} · {width}×{height}
    </div>
  )
}

export function useImageSizing(initial?: SourceImage, count = 1) {
  const [image, setImage] = useState(initial)
  const [size, setSize] = useState<Size>({ width: initial?.width ?? 32, height: initial?.height ?? 32 })
  const [linked, setLinked] = useState(true)
  const [sampling, setSampling] = useState<Sampling>('auto')
  const [levels, setLevels] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { result, issue } = useMemo(() => {
    try {
      dimensions(size.width, size.height, count)
      return { result: image && resample(image, size, sampling, levels) }
    } catch (e) {
      return { issue: String(e) }
    }
  }, [image, size, count, sampling, levels])
  function reset(source?: SourceImage, canvas?: Size) {
    setError('')
    setImage(source)
    setSize(
      canvas ??
        (source
          ? longSide(source, Math.min(64, Math.max(source.width, source.height)))
          : { width: 32, height: 32 }),
    )
    setLinked(!canvas || !source || canvas.width * source.height === canvas.height * source.width)
    setSampling('auto')
    setLevels(0)
  }
  async function load(file: File, canvas?: Size) {
    setBusy(true)
    setError('')
    try {
      reset(await decodeImage(file), canvas)
      return true
    } catch (e) {
      setError(file.name + ' · ' + e)
      return false
    } finally {
      setBusy(false)
    }
  }
  return {
    image,
    size,
    setSize,
    linked,
    setLinked,
    sampling,
    setSampling,
    levels,
    setLevels,
    busy,
    load,
    reset,
    result,
    loadError: error,
    issue: error || issue,
  }
}

type Sizing = ReturnType<typeof useImageSizing>
export function ImagePicker({
  sizing,
  canvas,
  loaded,
}: {
  sizing: Sizing
  canvas?: Size
  loaded?: (file: File) => void
}) {
  return (
    <label className="imagePicker">
      이미지 불러오기 · PNG, JPEG, WebP
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={sizing.busy}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          if (file && (await sizing.load(file, canvas))) loaded?.(file)
        }}
      />
      {sizing.busy && <span role="status">이미지를 읽고 있어요…</span>}
    </label>
  )
}

export function ImageSizing({
  sizing,
  importing,
  canvas,
}: {
  sizing: Sizing
  importing?: boolean
  canvas?: Size
}) {
  const { image, result, size, setSize, linked, setLinked, sampling, setSampling, levels, setLevels, issue } =
    sizing
  return (
    <div className="imageSizing">
      {image && (
        <>
          {image.originalSize && (
            <p>
              {image.originalSize.width}×{image.originalSize.height} 파일을 편집 가능한 크기로 먼저 줄였어요.
            </p>
          )}
          <div className="recolorPreview" data-photo={Math.max(image.width, image.height) > 160}>
            <Preview image={image} label={image.originalSize ? '편집용 이미지' : '원본'} />
            {result && <Preview image={result} label="변환 결과" />}
          </div>
          <div className="sizeChoices">
            긴 변
            {[16, 32, 64, 128].map((n) => (
              <button key={n} type="button" onClick={() => setSize(longSide(image, n))}>
                {n}px
              </button>
            ))}
            <button type="button" onClick={() => setSize({ width: image.width, height: image.height })}>
              {image.originalSize ? '편집용 크기' : '원본 크기'}
            </button>
            {canvas && (
              <button
                type="button"
                onClick={() => {
                  setSize(canvas)
                  setLinked(canvas.width * image.height === canvas.height * image.width)
                }}
              >
                현재 캔버스
              </button>
            )}
          </div>
        </>
      )}
      <div className="dimensions">
        {(['width', 'height'] as const).map((axis) => (
          <label key={axis}>
            {axis === 'width' ? '너비' : '높이'} (px)
            <input
              type="number"
              min={1}
              max={maxEdge}
              required
              value={size[axis] || ''}
              onChange={(e) => {
                const value = Number(e.target.value)
                setSize(
                  image && linked && value > 0
                    ? proportionalSize(image, axis, value)
                    : { ...size, [axis]: value },
                )
              }}
            />
          </label>
        ))}
        {image && (
          <label className="ratioLock">
            <input
              type="checkbox"
              checked={linked}
              onChange={() => {
                if (!linked && size.width) setSize(proportionalSize(image, 'width', size.width))
                setLinked(!linked)
              }}
            />
            비율 고정
          </label>
        )}
      </div>
      {image && (
        <>
          {!linked && <p>원본 비율을 유지하고 남는 공간은 투명하게 채워요.</p>}
          <div className="sizeChoices">
            <label>
              축소 방식
              <select value={sampling} onChange={(e) => setSampling(e.target.value as Sampling)}>
                <option value="auto">부드럽게 · 윤곽 유지</option>
                <option value="nearest">선명하게 · 픽셀 선택</option>
              </select>
            </label>
            {importing && (
              <label>
                색상 수
                <select value={levels} onChange={(e) => setLevels(Number(e.target.value))}>
                  <option value={0}>제한 없음</option>
                  {[8, 4, 3, 2].map((n) => (
                    <option key={n} value={n}>
                      최대 {n ** 3}색
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </>
      )}
      {issue && (
        <p className="error" role="alert">
          {issue}
        </p>
      )}
    </div>
  )
}

export function ImageDialog({
  doc,
  current,
  selected,
  importing,
  commit,
  close,
}: {
  doc: Strip
  current: Raster
  selected: number
  importing: boolean
  commit: Controls['commit']
  close: () => void
}) {
  const animation = doc.kind === 'animation'
  const [insert, setInsert] = useState(importing && animation)
  const sizing = useImageSizing(importing ? undefined : current, doc.frames.length + Number(insert))
  const { result, size, sampling, busy, issue } = sizing
  const canvas = { width: doc.w, height: doc.h }
  const changed = size.width !== doc.w || size.height !== doc.h
  const [error, setError] = useState('')
  const disabled = !!issue || busy || !result || (!importing && !changed)
  return (
    <Modal close={close} labelledBy="imageTitle">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (disabled || !result) return
          try {
            const next = resizeStrip(
              doc,
              size,
              sampling,
              importing ? { image: result, index: selected, insert } : undefined,
            )
            if (commit(next, next.frames[selected + Number(insert)].id)) close()
            else setError('변경을 적용하지 못했어요. 편집기의 오류를 확인하세요.')
          } catch (e) {
            setError(String(e))
          }
        }}
      >
        <h2 id="imageTitle">{importing ? '이미지 픽셀화' : '크기 조절'}</h2>
        {importing && (
          <>
            <ImagePicker sizing={sizing} canvas={canvas} />
            {animation ? (
              <label className="presetPicker">
                가져올 위치
                <select
                  value={insert ? 'insert' : 'replace'}
                  onChange={(e) => setInsert(e.target.value === 'insert')}
                >
                  <option value="insert">{selected + 1}번 뒤에 새 프레임 추가</option>
                  <option value="replace">현재 프레임 교체</option>
                </select>
              </label>
            ) : (
              <p>적용하면 현재 그림을 교체해요. 실행 취소로 되돌릴 수 있어요.</p>
            )}
          </>
        )}
        {(sizing.image || issue) && (
          <ImageSizing sizing={sizing} importing={importing} canvas={importing ? canvas : undefined} />
        )}
        {animation && (!importing || (changed && sizing.image)) && (
          <p>기존 프레임 {doc.frames.length}장의 크기를 함께 바꿔요. 각 그림의 비율과 중심을 유지해요.</p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" onClick={close}>
            취소
          </button>
          <button disabled={disabled} className="primary">
            {importing ? (insert ? '프레임 추가' : '그림 교체') : '크기 적용'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
