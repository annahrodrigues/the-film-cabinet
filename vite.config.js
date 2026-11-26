import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' para funcionar em qualquer subcaminho (ex.: GitHub Pages)
export default defineConfig({
  plugins: [react()],
  base: './',
});
