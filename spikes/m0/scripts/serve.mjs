import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'

const root = resolve('dist')
const mime = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
}
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(root, path.slice(4) || 'index.html')
    if (!path.startsWith('/m0/') || !file.startsWith(root + '/')) throw Error()
    const data = await readFile(file)
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=300',
      'Content-Length': data.length,
    })
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(4173, 'localhost', () => console.log('http://localhost:4173/m0/'))
