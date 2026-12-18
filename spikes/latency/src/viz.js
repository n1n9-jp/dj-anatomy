// デッキごとの波形（時間領域）とスペクトルを Canvas 2D に描く。E4 の負荷の測定と、試作のページで使う。
// 色は設計書 4章の生成り（背景）と墨色（文字）。A は青、B はオレンジ。

const COLORS = { bg: '#F3EEE4', ink: '#22201C', grid: '#d8d0c2', A: '#2a6fb0', B: '#d0702a' };

export function createViz(canvas, mixer, { A, B }) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const ans = mixer.channels.map((c) => c.analyser);
  const time = ans.map((a) => new Float32Array(a.fftSize));
  const freq = ans.map((a) => new Float32Array(a.frequencyBinCount));
  const sr = mixer.out.context.sampleRate;
  const rowH = H / 2;
  // 対数周波数の横位置を前もって計算しておく
  const fx = freq[0].map((_, i) => {
    const f = Math.max(20, (i * sr) / (2 * freq[0].length));
    return (Math.log10(f / 20) / Math.log10(20000 / 20)) * (W / 2);
  });

  function draw({ offsetMs = null } = {}) {
    g.fillStyle = COLORS.bg;
    g.fillRect(0, 0, W, H);
    ans.forEach((an, k) => {
      const col = k ? COLORS.B : COLORS.A;
      const y0 = k * rowH;
      an.getFloatTimeDomainData(time[k]);
      an.getFloatFrequencyData(freq[k]);
      // 波形（左半分）
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
      const t = time[k], n = t.length, w = W / 2;
      for (let i = 0; i < n; i += 2) {
        const x = (i / n) * w, y = y0 + rowH / 2 - t[i] * rowH * 0.45;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      // スペクトル（右半分、−100〜0 dB）
      g.beginPath();
      const f = freq[k];
      for (let i = 1; i < f.length; i++) {
        const x = W / 2 + fx[i], v = Math.max(-100, Math.min(0, f[i]));
        const y = y0 + rowH - ((v + 100) / 100) * rowH;
        if (i > 1) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      g.fillStyle = COLORS.ink; g.font = '12px system-ui';
      g.fillText(k ? 'B' : 'A', 6, y0 + 14);
    });
    g.strokeStyle = COLORS.grid; g.beginPath(); g.moveTo(0, rowH); g.lineTo(W, rowH); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    if (offsetMs !== null && offsetMs !== undefined) {
      g.fillStyle = COLORS.ink; g.font = '16px ui-monospace, monospace';
      g.fillText(`A→B ${offsetMs >= 0 ? '+' : ''}${offsetMs.toFixed(1)} ms`, W / 2 - 150, 18);
    }
  }
  return { draw, clear() { g.clearRect(0, 0, W, H); } };
}
