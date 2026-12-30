import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { gt7TelemetryPlugin } from './server/vitePlugin.ts'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    gt7TelemetryPlugin({ defaultPsIp: '192.168.1.172' }),
  ],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
})
