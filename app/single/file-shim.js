// file:// で開いたときだけ動く、head の先頭に入れる小さな古典スクリプト（vite.single.config.ts が差し込む）。
//
// 問題：file:// のページはオリジンが null で、Blob URL の worklet を addModule できない（Chrome で確認。spikes/listen、
// spikes/laptop-check と同じ）。signalsmith-stretch は worklet のコードを Blob にして
// `audioWorklet.addModule(URL.createObjectURL(blob))` で読み込む（SignalsmithStretch.mjs）。
// 対策：JavaScript の Blob だけ中身を覚えておき、createObjectURL に渡されたら data: URL を返す。
// http(s) で開いたときは何もしない。
(function () {
  if (location.protocol !== 'file:' && location.origin !== 'null') return;
  var RealBlob = window.Blob;
  var made = new WeakMap();
  window.Blob = class extends RealBlob {
    constructor(parts, opts) {
      super(parts, opts);
      var type = (opts && opts.type) || '';
      if (/javascript/.test(type)) made.set(this, parts);
    }
  };
  var realCreate = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (obj) {
    var parts = made.get(obj);
    if (parts) return 'data:text/javascript;charset=utf-8,' + encodeURIComponent(parts.join(''));
    return realCreate(obj);
  };
})();
