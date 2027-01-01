import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

// La vista previa usa las mismas cabeceras de seguridad que producción.
const cabeceras = Object.fromEntries(vercel.headers[0]!.headers.map((h) => [h.key, h.value]));

// base './' permite publicar la tienda en cualquier carpeta o subruta.
export default defineConfig({
  base: './',
  plugins: [react()],
  preview: { headers: cabeceras },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
  },
});
