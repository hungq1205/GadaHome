import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { serveCollected } from './server/collected.ts'

const collected = { name: 'collected-posts', configureServer: (s: ViteDevServer) => { s.middlewares.use(serveCollected()) }, configurePreviewServer: (s: PreviewServer) => { s.middlewares.use(serveCollected()) } }

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), collected],
  // this computer only; a port in use is an error, not a reason to move to another
  server: { host: '127.0.0.1', port: 3000, strictPort: true },
  preview: { host: '127.0.0.1', port: 3000, strictPort: true },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
