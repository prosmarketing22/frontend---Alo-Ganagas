import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend local al que el servidor de desarrollo reenvía las peticiones.
// Desde otro equipo de la red local el navegador solo habla con Vite
// (http://<IP-de-esta-PC>:3024) y Vite reenvía /api, /socket.io y /uploads
// a este backend: no hace falta abrir CORS ni poner una IP fija en el .env.
const BACKEND_URL = 'http://localhost:4024'

// Aviso "Some chunks are larger than 500 kB": la app se empaqueta a propósito
// en un solo archivo JS (~2,5 MB minificado / ~675 kB gzip el 2026-12-02)
// porque las rutas no se cargan diferidas. No es un error. Separar librerías
// con manualChunks se probó y rompe el arranque (recharts se evaluaba antes
// que React: "reading 'forwardRef'"), así que no se usa. Si algún día se
// supera este umbral, el camino es React.lazy por ruta, no subir el número.
export const CHUNK_SIZE_WARNING_LIMIT_KB = 3000

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: CHUNK_SIZE_WARNING_LIMIT_KB
  },
  server: {
    // 0.0.0.0: accesible desde la red local, no solo desde localhost
    host: true,
    port: 3024,
    // Si el puerto está ocupado, fallar en vez de saltar a otro: los
    // dispositivos de la red tienen guardada la URL con :3024
    strictPort: true,
    proxy: {
      '/api': {
        target: BACKEND_URL,
        changeOrigin: true
      },
      '/socket.io': {
        target: BACKEND_URL,
        changeOrigin: true,
        ws: true
      },
      '/uploads': {
        target: BACKEND_URL,
        changeOrigin: true
      }
    }
  }
})
