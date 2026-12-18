import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// JS・signalsmith-stretch（WASM込み）・CSS をすべて listen.html の中に埋め込んで、dist/listen.html の1ファイルにする
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { rollupOptions: { input: 'listen.html' }, target: 'es2022', assetsInlineLimit: 100000000, cssCodeSplit: false },
});
