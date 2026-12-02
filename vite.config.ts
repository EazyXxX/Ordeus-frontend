import { cpSync, createReadStream, existsSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Excalidraw loads its fonts at run time, from a CDN unless told otherwise. This
// serves them from the app itself, in development and in the build, so drawing
// asks no third party for anything.
const EXCALIDRAW_ASSETS = '/excalidraw-assets/'
const excalidrawFonts = path.resolve(import.meta.dirname, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts')

function excalidrawAssets(): Plugin {
  let outDir = 'dist'
  return {
    name: 'excalidraw-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use(`${EXCALIDRAW_ASSETS}fonts`, (request, response, next) => {
        const file = path.join(excalidrawFonts, decodeURIComponent((request.url ?? '').split('?')[0]))
        if (!file.startsWith(excalidrawFonts) || !existsSync(file)) return next()
        response.setHeader('Content-Type', 'font/woff2')
        createReadStream(file).pipe(response)
      })
    },
    writeBundle() {
      cpSync(excalidrawFonts, path.join(outDir, EXCALIDRAW_ASSETS, 'fonts'), { recursive: true })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), excalidrawAssets()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    proxy: { '/api': process.env.ORDEUS_API_URL ?? 'http://127.0.0.1:8080' },
  },
})
