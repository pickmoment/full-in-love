import { defineConfig } from 'vite'
export default defineConfig({
  root: 'runner',
  base: '/runner/',
  build: { outDir: '../dist/runner', emptyOutDir: true },
  worker: { format: 'iife' },
})
