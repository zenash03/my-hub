import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base works on any host with HashRouter. Set per host once hosting is decided.
  base: './',
})
