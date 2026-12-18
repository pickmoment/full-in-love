import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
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
function serve(dir, prefix, port, ancestors) {
  const root = resolve('dist', dir)
  createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const file = resolve(root, path.slice(prefix.length) || 'index.html')
      if (!path.startsWith(prefix) || !file.startsWith(root + '/')) throw Error()
      const data = await readFile(file)
      res.writeHead(200, {
        'Content-Type': mime[extname(file)] || 'application/octet-stream',
        'Content-Security-Policy': 'frame-ancestors ' + ancestors,
        'Cache-Control': path.includes('/runtime/') ? 'public, max-age=300' : 'no-cache',
        'Content-Length': data.length,
      })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  }).listen(port, 'localhost', () => console.log('http://localhost:' + port + prefix))
}
const editorPort = 4174
const editorAncestors = "'none'"
if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite')
  const editor = await createViteServer({
    server: {
      host: 'localhost',
      port: editorPort,
      strictPort: true,
      headers: { 'Content-Security-Policy': 'frame-ancestors ' + editorAncestors },
    },
  })
  await editor.listen()
  editor.printUrls()
} else {
  serve('editor', '/', editorPort, editorAncestors)
}
serve('runner', '/runner/', 4175, 'http://localhost:' + editorPort)
