import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const base = process.env.PAGES_BASE_PATH || '/';
if (!base.startsWith('/') || !base.endsWith('/') || base.includes('..') || /[?#\\]/.test(base)) {
  throw new Error('PAGES_BASE_PATH 必须是以 / 开头和结尾的网站路径。');
}
export default defineConfig({
  base,
  appType: 'mpa',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
