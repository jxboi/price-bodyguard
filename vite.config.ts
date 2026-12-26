import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Relative addresses, so the build also works in a subfolder, as on GitHub Pages.
  base: './',
  // Vite allows one dev server per cache folder. The tests get their own, so
  // they can run while `npm run dev` is open.
  cacheDir: mode === 'test' ? 'node_modules/.vite-test' : 'node_modules/.vite',
}))
