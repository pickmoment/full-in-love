import './asset-library.css'
import { useState } from 'react'
import type { Project, Files } from '../project/model.ts'
import { packAtlas } from '../project/atlas.ts'
import { zip } from '../archive/backup.ts'
import { Picture } from './picture.tsx'
import { luaValue } from '../project/kit-utils.ts'
export function AtlasExport({ p }: { p: Project }) {
  const files = p.files.filter((f) => f.owner !== 'source' && /\.png$/i.test(f.path))
  const [selected, select] = useState<string[]>([])
  const [output, setOutput] = useState<Files>()
  const [error, fail] = useState('')
  function pack() {
    try {
      setOutput(packAtlas(files.filter((f) => selected.includes(f.path))))
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }
  function download(files: Files) {
    const link = document.createElement('a')
    link.download = 'atlas.zip'
    link.href = URL.createObjectURL(new Blob([zip(files)], { type: 'application/zip' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  return (
    <>
      <h2>아틀라스 내보내기</h2>
      <p>
        선택한 PNG를 한 장에 모아 좌표와 그리기 함수가 담긴 Lua 모듈을 함께 받습니다. 애니메이션 시트는 통째로
        들어갑니다. 프로젝트 원본과 코드는 유지됩니다.
      </p>
      {!files.length && <p className="warning">먼저 그림을 만들거나 PNG를 추가하세요.</p>}
      <div className="atlasList">
        {files.map((f) => (
          <label key={f.id}>
            <input
              type="checkbox"
              checked={selected.includes(f.path)}
              onChange={(e) => {
                select(e.target.checked ? [...selected, f.path] : selected.filter((s) => s !== f.path))
                setOutput(undefined)
                fail('')
              }}
            />
            {f.path}
          </label>
        ))}
      </div>
      {output && (
        <>
          <div className="atlasSheet checker">
            <Picture bytes={output['assets/atlas.png']} />
          </div>
          <pre>
            {'local atlas = require("assets.atlas")\n-- love.load\natlas:load()\n-- love.draw\natlas:draw(' +
              luaValue(selected[0]) +
              ', 0, 0)'}
          </pre>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button disabled={!selected.length} onClick={pack}>
          배치 미리보기 · {selected.length}장
        </button>
        {output && (
          <button className="primary" onClick={() => download(output)}>
            아틀라스 ZIP 저장
          </button>
        )}
      </div>
    </>
  )
}
