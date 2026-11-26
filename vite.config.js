import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so it works under any sub-path (e.g. GitHub Pages)
export default defineConfig({
  plugins: [react()],
  base: './',
});
