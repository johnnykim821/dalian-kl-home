import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so the same static build works on both
// GitHub Pages (/dalian-kl-home/) and Tencent Cloud EdgeOne Pages (/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
