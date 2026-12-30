import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' so the built site runs from any folder (python -m http.server, etc.)
// Dev server on its own port (5180) so it never collides with another project on 5173; it opens the browser itself.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5180, strictPort: true, open: '/#/' },
  build: { outDir: process.env.CI ? 'dist' : '../site', emptyOutDir: true }   // CI publishes dist; here serve.bat serves site/
});
