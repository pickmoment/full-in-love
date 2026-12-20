import { defineConfig, type Connect } from 'vite'

const local = { port: 4174, strictPort: true, cors: false }
function pages({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use((req, res, next) => {
    // Vite's public directory middleware only matches explicit filenames.
    if (req.url === '/runner/') req.url = '/runner/index.html'
    const relay = req.url?.startsWith('/runner/')
    res.setHeader('Content-Security-Policy', relay ? "frame-ancestors 'self'" : "frame-ancestors 'none'")
    next()
  })
}

export default defineConfig({
  base: './',
  appType: 'mpa',
  optimizeDeps: { include: ['@audio/encode-ogg'] },
  server: local,
  preview: local,
  plugins: [{ name: 'local-pages', configureServer: pages, configurePreviewServer: pages }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@codemirror/') || id.includes('/node_modules/@lezer/'))
            return 'codemirror'
          if (id.includes('/node_modules/react')) return 'react'
        },
      },
    },
  },
  worker: { format: 'iife' },
})
