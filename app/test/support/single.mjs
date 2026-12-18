// 単一HTML（vite.single.config.ts）をビルドする道具。ブラウザテスト（test/browser/single-file.test.mjs）が使う。
import { build } from 'vite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appRoot } from './browser.mjs';

/** 同じ設定で別の入口をビルドするときは環境変数で渡す（vite.single.config.ts の fromEnv）。順番に1つずつ呼ぶこと */
export async function buildSingle({ entry = 'index.html', outName = 'dj-anatomy.html', outDir } = {}) {
  outDir ??= fs.mkdtempSync(path.join(os.tmpdir(), 'dj-anatomy-single-'));
  const keep = { ...process.env };
  Object.assign(process.env, { DJ_SINGLE_ENTRY: entry, DJ_SINGLE_OUT_DIR: outDir, DJ_SINGLE_OUT_NAME: outName });
  try {
    await build({ root: appRoot, configFile: path.join(appRoot, 'vite.single.config.ts'), logLevel: 'warn', clearScreen: false });
  } finally {
    for (const k of ['DJ_SINGLE_ENTRY', 'DJ_SINGLE_OUT_DIR', 'DJ_SINGLE_OUT_NAME']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; }
  }
  return { outDir, file: path.join(outDir, outName), cleanup: () => fs.rmSync(outDir, { recursive: true, force: true }) };
}
