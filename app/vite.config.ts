import { bundleBudget } from './scripts/bundle-budget.ts'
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
  plugins: [bundleBudget(), { name: 'local-pages', configureServer: pages, configurePreviewServer: pages }],
  build: {
    rollupOptions: {
      output: {
        // Isolate the modules which contain dynamic imports. Otherwise a change to one editor
        // also invalidates the cached chunks that import shared workspace components.
        onlyExplicitManualChunks: true,
        hoistTransitiveImports: false,
        chunkFileNames(chunk) {
          if (chunk.moduleIds.some((id) => id.endsWith('/src/workspace/layout.tsx')))
            return 'assets/workspace-shared-[hash].js'
          return 'assets/[name]-[hash].js'
        },
        manualChunks(id) {
          if (id.endsWith('/src/workspace/workspace.tsx') || id.endsWith('/src/workspace/editors.ts'))
            return 'workspace'
          if (id.endsWith('/src/workspace/wave-canvas.tsx')) return 'wave-canvas'
          if (id.includes('/src/course/academy/') && id.endsWith('.ts')) return 'academy'
          if (id.endsWith('/src/storage/database.ts') || id.endsWith('/src/runtime/saves.ts'))
            return 'storage'
          if (
            id.endsWith('/runtime.lock.json') ||
            id.endsWith('/src/course/course-index.json') ||
            /\/src\/(?:course\/records\.ts|runtime\/integrity\.ts|modal\.tsx|feature\.tsx)$/.test(id)
          )
            return 'shared'
          if (id.includes('/node_modules/lucide-react/')) return 'icons'
          if (id.includes('vite/preload-helper')) return 'preload'
          if (/\/node_modules\/(?:@codemirror|@lezer|@marijn|crelt|style-mod|w3c-keyname)\//.test(id))
            return 'codemirror'
          if (/\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)) return 'react'
        },
      },
    },
  },
  worker: { format: 'iife' },
})
