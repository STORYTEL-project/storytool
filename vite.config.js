import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// L'API LAC e lo storage dei video rispondono con
// "cross-origin-resource-policy: same-origin": il browser rifiuta di caricare
// il video da http://localhost. In sviluppo quindi passiamo tutto dal proxy di
// Vite, così per il browser le risposte arrivano dalla stessa origine.
const LAC_ORIGIN = 'https://lac.uni-koeln.de'
const LAC_STORAGE_ORIGIN = 'https://rdsp.fds.uni-koeln.de'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // /lac-api/... -> https://lac.uni-koeln.de/api/v2/...
      '/lac-api': {
        target: LAC_ORIGIN,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/lac-api/, '/api/v2'),
        configure: (proxy) => {
          // /resources/{id}/stream/ risponde con un redirect (302) verso lo
          // storage: riscriviamo il Location perché passi anch'esso dal proxy.
          proxy.on('proxyRes', (proxyRes) => {
            const location = proxyRes.headers.location
            if (location?.startsWith(LAC_STORAGE_ORIGIN)) {
              proxyRes.headers.location =
                '/lac-storage' + location.slice(LAC_STORAGE_ORIGIN.length)
            }
          })
        },
      },
      // /lac-storage/... -> https://rdsp.fds.uni-koeln.de/...
      '/lac-storage': {
        target: LAC_STORAGE_ORIGIN,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/lac-storage/, ''),
      },
    },
  },
})
