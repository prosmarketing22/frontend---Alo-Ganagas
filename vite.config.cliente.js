// ============================================================
// Vite config para el build del APK Cliente (Capacitor)
// Genera bundle en dist-cliente/ desde index-cliente.html -> main-cliente.jsx
// ============================================================
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { CHUNK_SIZE_WARNING_LIMIT_KB } from './vite.config.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // Rutas relativas para que funcionen desde file:// o https://localhost en Capacitor
  base: './',
  build: {
    outDir: 'dist-cliente',
    emptyOutDir: true,
    // Mismo umbral que la web (ver vite.config.js)
    chunkSizeWarningLimit: CHUNK_SIZE_WARNING_LIMIT_KB,
    rollupOptions: {
      input: resolve(__dirname, 'index-cliente.html'),
    },
  },
  // Vite escribe el HTML en dist-cliente/index-cliente.html.
  // Capacitor espera index.html en webDir, por eso lo renombramos via plugin abajo.
  // Solución simple: renombrar tras build con script (ver package.json: build:cliente).
});
