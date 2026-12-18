import { defineConfig } from 'vite';

// 複数ページ：index.html（本体）と gallery.html（部品の確認ページ）。
// 単一HTML化（file:// 用）は P-1 が vite.single.config.ts で行う。ここには viteSingleFile を入れない。
export default defineConfig({
  server: { host: '127.0.0.1' },
  build: {
    target: 'es2022',
    rollupOptions: { input: ['index.html', 'gallery.html'] },
  },
});
