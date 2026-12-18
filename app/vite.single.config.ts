// 渡す形（P-1）：index.html から、JS・CSS・signalsmith-stretch（WASM込み）・解析 Worker・worklet を
// 全部1つに埋め込んだ単一HTML `dist-single/dj-anatomy.html` を作る。ダブルクリック（file://）で動く。
//   npm run build:single
// 通常の vite.config.ts（開発・複数ページ）には何も足さない。ソースは1行も変えず、このファイルの中で次の2つをする：
//  1. 解析 Worker：load.ts の `new Worker(new URL('../analysis/worker.ts', import.meta.url), { type: 'module' })` を、
//     `?worker&inline`（Worker のコードを文字列として埋め込む）に差し替える。file:// からは別ファイルの
//     module Worker を作れないため。load.ts がその形でなくなったらビルドを失敗させる（黙って壊れた版を出さない）。
//  2. worklet：file:// では Blob URL の addModule ができないので、single/file-shim.js を head の先頭に差し込む。
import { defineConfig, type Plugin, type UserConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

/** load.ts の new Worker(...) を、埋め込み Worker に差し替える */
function inlineAnalysisWorker(): Plugin {
  const PATTERN = /new Worker\(\s*new URL\(\s*(['"])\.\.\/analysis\/worker\.ts\1\s*,\s*import\.meta\.url\s*\)\s*,\s*\{[^}]*\}\s*\)/;
  return {
    name: 'dj-anatomy:inline-analysis-worker',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      if (!/[\\/]src[\\/]track[\\/]load\.ts$/.test(file)) return null;
      if (!PATTERN.test(code)) {
        this.error('src/track/load.ts に `new Worker(new URL(\'../analysis/worker.ts\', import.meta.url), { type: \'module\' })` が見つかりません。' +
          'vite.single.config.ts の inlineAnalysisWorker を、新しい書き方に合わせてください（file:// 用に Worker を埋め込めなくなります）');
      }
      return {
        code: `import InlineAnalysisWorker from '../analysis/worker.ts?worker&inline';\n` + code.replace(PATTERN, 'new InlineAnalysisWorker()'),
        map: null,
      };
    },
  };
}

/** file:// 用の差し込み（head の先頭に古典スクリプトとして） */
function fileUrlShim(): Plugin {
  const code = fs.readFileSync(path.join(appRoot, 'single/file-shim.js'), 'utf8');
  return {
    name: 'dj-anatomy:file-url-shim',
    transformIndexHtml: () => [{ tag: 'script', children: code, injectTo: 'head-prepend' }],
  };
}

/** 出力の HTML を、決めた名前で outDir の直下に置く（入口が index.html 以外のときの入れ子も解く） */
function placeOutput(entry: string, outDir: string, outName: string): Plugin {
  return {
    name: 'dj-anatomy:place-output',
    apply: 'build',
    closeBundle: {
      order: 'post',
      handler() {
        const from = path.join(outDir, entry);
        const to = path.join(outDir, outName);
        if (!fs.existsSync(from)) throw new Error(`出力が見つかりません：${from}`);
        if (from !== to) fs.renameSync(from, to);
        // 入れ子のディレクトリが空になったら消す
        for (let d = path.dirname(from); d !== outDir && d.startsWith(outDir); d = path.dirname(d)) {
          if (fs.readdirSync(d).length === 0) fs.rmdirSync(d); else break;
        }
        const extra = fs.readdirSync(outDir).filter((f) => f !== outName);
        if (extra.length) throw new Error(`単一HTML以外のファイルが出力に残っています：${extra.join('、')}`);
      },
    },
  };
}

export interface SingleOptions {
  /** app/ からの相対で、入口の HTML（既定 index.html。環境変数 DJ_SINGLE_ENTRY） */
  entry?: string;
  /** 出力先ディレクトリ（絶対パス。既定 app/dist-single。DJ_SINGLE_OUT_DIR） */
  outDir?: string;
  /** 出力のファイル名（既定 dj-anatomy.html。DJ_SINGLE_OUT_NAME） */
  outName?: string;
}

// テストが、試験用の入口を同じ設定でビルドするための環境変数（test/support/single.mjs）。普段は使わない
const fromEnv: SingleOptions = {
  entry: process.env.DJ_SINGLE_ENTRY, outDir: process.env.DJ_SINGLE_OUT_DIR, outName: process.env.DJ_SINGLE_OUT_NAME,
};

export function createSingleConfig(opts: SingleOptions = {}): UserConfig {
  const entry = opts.entry ?? 'index.html';
  const outDir = opts.outDir ?? path.join(appRoot, 'dist-single');
  const outName = opts.outName ?? 'dj-anatomy.html';
  return {
    root: appRoot,
    plugins: [inlineAnalysisWorker(), fileUrlShim(), viteSingleFile(), placeOutput(entry, outDir, outName)],
    build: {
      target: 'es2022',
      outDir, emptyOutDir: true,
      rollupOptions: { input: path.join(appRoot, entry) },
      // 画像・WASM・フォントなどを全部 data: URL にして埋め込む
      assetsInlineLimit: 100_000_000, cssCodeSplit: false,
    },
  };
}

export default defineConfig(createSingleConfig(fromEnv));
