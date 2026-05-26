import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
    'process.env': process.env,
    // ✅ Buffer polyfill
    Buffer: 'globalThis.Buffer'
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      buffer: 'buffer'
    }
  },
  optimizeDeps: {
    include: ['mssql', 'buffer']
  },
  server: {
    port: 3000,
  },
})