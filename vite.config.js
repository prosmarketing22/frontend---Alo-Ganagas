import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend local al que el servidor de desarrollo reenvía las peticiones.
// Desde otro equipo de la red local el navegador solo habla con Vite
// (http://<IP-de-esta-PC>:3024) y Vite reenvía /api, /socket.io y /uploads
// a este backend: no hace falta abrir CORS ni poner una IP fija en el .env.
const BACKEND_URL = 'http://localhost:4024'

export default defineConfig({
  plugins: [react()],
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
