import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  return {
    // GitHub Pages sirve el proyecto bajo /<repositorio>/.
    base: env['VITE_BASE_PATH'] ?? '/',
    plugins: [react(), tailwindcss()],
    build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  };
});
