import { defineConfig } from 'vitest/config';

// 単体テスト：Node で回る純関数だけ。DOM や AudioContext が要るものは test/browser/ に置く（jsdom は入れていない）。
export default defineConfig({
  test: {
    include: ['test/unit/**/*.test.ts'],
    environment: 'node',
  },
});
