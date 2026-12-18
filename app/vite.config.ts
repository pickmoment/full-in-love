import { defineConfig } from 'vite'
export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist/editor',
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
