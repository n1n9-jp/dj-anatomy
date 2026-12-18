// 組み立て（I-1）。ドロップ → track/load → デッキ／ミキサー／パネル、rAF ごとに位置・ずれ・履歴 → 描画、最小限のキー操作。
//
// 守ること（docs/plan.md 1.4）：
//  - 時間の軸は2つ。音の予約とデッキの位置の表は AudioContext.currentTime、画面の描画とずれの計算は clock.outputNow()。
//    描画に currentTime は使わない（一時停止の位置の問い合わせだけ、表の側の軸として currentTime を使う）。
//  - 小節の線は viewBarLines、番号は barLabel（waveformView の中で +1）。拍は常に Grid.beats（間引いた後）。
//  - ピッチは％表示、内部は rate。beatMs は実時間の1拍＝beatLengthAt(g, pos) / rate。
//  - ずれが出せないときは noneReason。rAF ごとに endIfFinished。ユーザー操作の中で clock.resume() を await してから音を出す。
//  - 再生中のデッキには読み込ませない。一時停止からの再開は heldPositionAt の位置から（actions が止める時刻の位置を待機位置にする）。
//  - 自動合わせ（設計書 3.7、SY-1）は state/autoSync.ts。再生・ピッチ・ナッジの依頼はそこを通す。
import './app.css';
import { createClock } from './audio/clock';
import { createDeck, LEAD_CHANGE, LEAD_START, type Deck } from './audio/deck';
import { createMixer } from './audio/mixer';
import { offsetMs as computeOffsetMs, type OffsetSource } from './audio/offset';
import { installDebug, installPerf, isTestMode, type FramePerf } from './debug';
import { createActions, createInitialState, type LoadResult } from './state/actions';
import { createAutoSync, type Follow, type SyncView } from './state/autoSync';
import { createSetLog } from './state/setlog';
import { createStore } from './state/store';
import { planTempo } from './state/sync';
import { beatLengthAt, beatPhase, viewBarLines } from './track/grid';
import { isAbortError, loadTrack } from './track/load';
import type { AppState, DebugApi, DeckId, Grid, Ms, Sec, Track } from './types';
import { mountDeckPanel, isPlayable, type DeckPanelProps } from './ui/deckPanel';
import { installFocusModality } from './ui/focus';
import { createGuide, type GuideObs } from './ui/guide';
import type { UiHandle } from './ui/handle';
import { mountMixerPanel, type MixerPanelProps } from './ui/mixerPanel';
import { mountOffsetMeter, type OffsetHistoryPoint, type OffsetMeterProps, type OffsetNoneReason } from './ui/offsetMeter';
import { mountOverview, type OverviewPlay, type OverviewProps } from './ui/overview';
import { mountSyncLink } from './ui/syncLink';
import { mountSyncSwitch } from './ui/syncSwitch';
import { mountWaveformView, secToX, type WaveformViewProps } from './ui/waveformView';

/** ?test のときだけ window.__djPlays に置く、引きの区間の覗き窓（E2E 用。DebugApi には入れない） */
declare global { interface Window { __djPlays?: () => OverviewPlayRec[]; __djSync?: DjSyncPeek } }
/** ?test のときだけ window.__djSync に置く、自動合わせの覗き窓（E2E 用。DebugApi には入れない） */
interface DjSyncPeek {
  mode(): 'auto' | 'manual';
  setMode(m: 'auto' | 'manual'): void;
  follow(d: DeckId): Follow | null;
  /** 最後に予約した入り（取り消しても残る）と、そのときの基準の表の位置（入る時刻の位置＝小節の頭のはず） */
  lastEntry(): (Follow & { masterPosAtEntry: Sec | null }) | null;
  hint(): string;
  /** エンジンの表から、止まっていても位置（一時停止の待機位置の確かめ） */
  held(d: DeckId): Sec | null;
  audioNow(): Sec;
}
interface OverviewPlayRec { deck: DeckId; trackId: string; setStartSec: Sec; setEndSec: Sec | null; trackStartSec: Sec; rate: number }

const DECKS: readonly DeckId[] = ['A', 'B'];
/** 寄りの波形の幅（実時間の秒）。曲の中の秒では × rate（拍を合わせたら A と B の拍の間隔が画面で同じになる） */
const WINDOW_SEC = 16;
/** 履歴に残す拍の数（メーターは直近8拍を使う） */
const HISTORY_KEEP = 64;
/** ピッチのキー操作の刻み（%）。Shift で 10 倍（K3：0.01% 刻み） */
const KEY_PITCH_STEP = 0.01;

// ---------------------------------------------------------------------------------------------
// 画面の枠

const region = (name: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-region="${name}"]`);
  if (!el) throw new Error(`index.html に data-region="${name}" がない`);
  el.querySelector('.region-label')?.remove();
  return el;
};
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

installFocusModality();

const css = getComputedStyle(document.documentElement);
const deckColor: Record<DeckId, string> = {
  A: css.getPropertyValue('--deck-a').trim() || '#1F3A6E',
  B: css.getPropertyValue('--deck-b').trim() || '#4FCB74',
};

// ---------------------------------------------------------------------------------------------
// 起動

async function boot(): Promise<DebugApi> {
  const clock = createClock();
  const store = createStore<AppState>(createInitialState());
  const log = createSetLog();
  const [deckA, deckB] = await Promise.all([createDeck(clock, 'A'), createDeck(clock, 'B')]);
  const engines: Record<DeckId, Deck> = { A: deckA, B: deckB };
  const mixer = createMixer(clock, engines, { order: 8 });

  /** 解析の進み具合（デッキごと。読み込みの onProgress が書き、パネルが読む） */
  const progress: Record<DeckId, number | undefined> = { A: undefined, B: undefined };

  const actions = createActions({
    store, log, engines, mixer,
    audioNow: () => clock.ctx.currentTime,
    loadTrack: async (file, o) => {
      const d = o.deck;                 // どのデッキ向けかは actions が渡す（File では引かない：同じ File を A と B に落とせる）
      const r = await loadTrack(file, clock, {
        isCurrent: o.isCurrent,
        onProgress: (p) => {
          if (!o.isCurrent()) return;
          progress[d] = p.stage === 'analyzing' ? p.ratio : undefined;
          panelsDirty = true;
        },
      });
      return { ...r, track: distinctTrack(d, r.track) };
    },
    onError: (e, ctx) => { if (!isAbortError(e)) console.error(`[actions] ${ctx}`, e); },
  });
  actions.syncAll();

  /**
   * 【暫定】Track.id は音声部分のハッシュなので、音が同じでタグだけ違う曲（fx-128 と fx-notag／fx-128-retag）は同じ id になる。
   * AppState.tracks は id で引くので、もう片方のデッキがその id の曲を使っているときに読み込むと、そちらの Track（グリッド）を
   * 上書きしてしまう。そのときだけ、新しい側の id に「#デッキ名」を付けて別の項目にする（タグが同じなら同じ id のまま共有）。
   * 本来は state/actions（と types）で「デッキごとの Track」を持つ形に直すべきもの（I-1 の報告に記載）。
   */
  function distinctTrack(d: DeckId, track: Track): Track {
    const s = store.get();
    const existing = s.tracks[track.id];
    const usedByOther = DECKS.some((x) => x !== d && s.decks[x].trackId === track.id);
    if (!existing || !usedByOther) return track;
    const same = JSON.stringify(existing.tags?.raw ?? null) === JSON.stringify(track.tags?.raw ?? null);
    return same ? track : { ...track, id: `${track.id}#${d}` };
  }

  // ---- 一時停止と再開 ----
  /** 利用者が一時停止したデッキ（再開の前に、止める予約が表に入るのを待つ。CUE・読み込み・曲の終わりで解除） */
  const resumeHeld: Record<DeckId, boolean> = { A: false, B: false };

  /**
   * 止まっているデッキの位置（次の再生の開始位置）。曲がなければ null。
   * FIX-A から actions.stopDeck が「エンジンが止まる時刻 T の位置（heldPositionAt(T)）」を待機位置にし、stop が終わったら
   * 表で確かめ直すので、待機位置がそのまま本当の止まった位置。以前ここで表を聞き直していた分（旧エンジンの止める予約 now+70ms
   * を前提にした「1秒後の位置」）は要らなくなった。
   */
  function stoppedPosition(d: DeckId): Sec | null {
    return actions.parkedPosition(d);
  }

  /**
   * 再生の依頼（resume と、止める予約が表に入るのを待っているあいだ）。デッキごとに最新の1件だけが有効で、
   * あとから来た再生・一時停止がこれを取り消す。待っているあいだは store の playing がまだ false なので、
   * 取り消せないと、同じタスクの中のキーを3回で「止める・再生・再生」になり、再生が二重に始まる。
   */
  const pendingPlay: Record<DeckId, object | null> = { A: null, B: null };

  async function play(d: DeckId, fromSec?: Sec, at?: Sec): Promise<void> {
    const token = {};
    pendingPlay[d] = token;
    try {
      await clock.resume();
      if (pendingPlay[d] !== token) return;
      let from = fromSec;
      if (from === undefined && resumeHeld[d] && !store.get().decks[d].playing) {
        await actions.idle();                        // 止める予約が表に入るのを待つ
        if (pendingPlay[d] !== token) return;
        from = stoppedPosition(d) ?? undefined;
      }
      resumeHeld[d] = false;
      // 自動：ほかのデッキが鳴っていれば、その次の小節の頭に予約する（at を指定した再生は E2E の手での合わせなので、自動を通さない）
      if (at === undefined && !store.get().decks[d].playing) {
        const startPos = from ?? actions.parkedPosition(d);
        if (startPos !== null && sync.requestPlay(d, startPos) === 'scheduled') return;
      }
      actions.play(d, from, at);
    } finally {
      if (pendingPlay[d] === token) pendingPlay[d] = null;
    }
  }
  function pause(d: DeckId): void {
    pendingPlay[d] = null;                           // 待っている再生があれば取り消す
    if (sync.cancelWaiting(d)) return;               // 自動で小節の頭を待っている：予約を取り消す（押す前の位置に戻す）
    if (!store.get().decks[d].playing) return;
    actions.setPlaying(d, false);
    resumeHeld[d] = true;
  }
  async function togglePlay(d: DeckId): Promise<void> {
    if (store.get().decks[d].playing || pendingPlay[d]) pause(d);   // 再生を待っているあいだの押下は「止める」（取り消し）
    else await play(d);
  }
  async function cue(d: DeckId): Promise<void> {
    await clock.resume();
    resumeHeld[d] = false;
    actions.cue(d);
  }

  // ---- 読み込み ----
  async function loadInto(d: DeckId, file: File): Promise<LoadResult> {
    if (store.get().decks[d].playing) {
      say(`デッキ ${d} は再生中なので読み込めません。止めてからドロップしてください`, true);
      throw new Error(`デッキ ${d} は再生中（再生中のデッキには読み込まない）`);
    }
    // デコードは止まった AudioContext でもできるので、resume は待たない（音を出す操作だけが待つ）。拒否されても読み込みは続ける
    void clock.resume().catch(() => { /* 次のユーザー操作で clock が再試行する */ });
    progress[d] = undefined;
    resumeHeld[d] = false;
    resetHistory();
    const r = await actions.loadFile(d, file);
    if (r === 'loaded') say(defaultHint);
    return r;
  }
  const loadFromUi = (d: DeckId, f: File): void => { loadInto(d, f).catch(() => { /* say() 済み */ }); };

  // ---------------------------------------------------------------------------------------------
  // 部品

  const header = region('header');
  const overviewEl = region('overview');
  const zoom = region('zoom');
  const deckEls: Record<DeckId, HTMLElement> = { A: region('deckA'), B: region('deckB') };
  const mixerEl = region('mixer');
  const hintEl = region('hint');

  // ヘッダ
  const hTitle = h('div', 'app-title');
  hTitle.append(h('span', 'app-name', 'dj-anatomy'), h('span', 'app-set', '─ Set 01'));
  const hClock = h('span', 'mono');
  const hBpm: Record<DeckId, HTMLElement> = { A: h('b', 'mono'), B: h('b', 'mono') };
  const hRight = h('div', 'app-status');
  const setLabel = h('span', 'cap', 'SET');
  const bpmWrap = h('span', 'app-bpm');
  bpmWrap.append(h('span', 'deck-a-text', '● A '), hBpm.A, h('span', 'sep', ' / '), h('span', 'deck-b-text', '◆ B '), hBpm.B);
  hRight.append(setLabel, hClock, bpmWrap);
  const syncHost = h('div', 'sync-host');
  const hRightWrap = h('div', 'app-right');
  // 使い方の手順（ui/guide.ts）：帯はヘッダの中ほど、「使い方」ボタンは合わせ方の左
  const guideStripHost = h('div', 'guide-host');
  const guideButtonHost = h('div', 'guide-button-host');
  hRightWrap.append(guideButtonHost, syncHost, hRight);
  header.append(hTitle, guideStripHost, hRightWrap);
  const guide = createGuide({ strip: guideStripHost, button: guideButtonHost });

  // 寄り：A の波形、ずれ表示、B の波形（A が上、B が下。設計書 3.1）
  zoom.classList.add('zoom');
  const waveHost: Record<DeckId, HTMLElement> = { A: h('div', 'wave'), B: h('div', 'wave') };
  const waveEmpty: Record<DeckId, HTMLElement> = { A: h('div', 'wave-empty'), B: h('div', 'wave-empty') };
  for (const d of DECKS) {
    waveHost[d].dataset.deck = d;
    const tag = h('span', 'wave-tag', d === 'A' ? '● A' : '◆ B');
    waveHost[d].append(tag, waveEmpty[d]);
  }
  const meterRow = h('div', 'meter-row');
  const meterHost = h('div', 'meter-host');
  meterRow.append(meterHost);
  zoom.append(waveHost.A, meterRow, waveHost.B);
  const link = mountSyncLink(zoom);
  /** 寄りの大きさ（線の x と文の y に使う。毎フレーム読まない） */
  const zoomBox = { w: 0, aH: 0 };
  new ResizeObserver(() => { zoomBox.w = waveHost.A.clientWidth; zoomBox.aH = waveHost.A.offsetHeight; }).observe(zoom);

  const waves: Record<DeckId, UiHandle<WaveformViewProps>> = {
    A: mountWaveformView(waveHost.A, {}),
    B: mountWaveformView(waveHost.B, {}),
  };
  const meter = mountOffsetMeter(meterHost, {});
  const overview = mountOverview(overviewEl, {
    onViewMove: () => { /* M1 では寄りは常に再生位置に追従（枠のドラッグは第3波 O-1） */ },
    onJump: () => { /* 同上 */ },
    onFollow: () => { /* 常に追従中 */ },
  });

  const panels = {} as Record<DeckId, UiHandle<DeckPanelProps>>;
  for (const d of DECKS) {
    panels[d] = mountDeckPanel(deckEls[d], {
      onFile: (f) => loadFromUi(d, f),
      onPlayPause: () => { void togglePlay(d); },
      onCue: () => { void cue(d); },
      onNudge: (dir, down) => { if (!down) actions.nudgeEnd(d); else if (sync.allowNudge(d)) actions.nudgeStart(d, dir); },
      onPitch: (pct) => sync.changePitch(d, 1 + pct / 100),
      onPitchRange: (r) => sync.changePitchRange(d, r),
      onKeylock: (on) => actions.setKeylock(d, on),
    });
  }
  const mixerPanel: UiHandle<MixerPanelProps> = mountMixerPanel(mixerEl, {
    onEq: (d, band, pos) => actions.setEq(d, band, pos),
    onEqKind: (k) => actions.setEqKind(k),
    onFader: (d, v) => actions.setFader(d, v),
    onCrossfader: (x) => actions.setCrossfader(x),
  });

  // 一行（M1 ではキー操作の案内と、操作を断ったときの知らせ）
  const hintText = h('span', 'hint-text');
  hintEl.append(h('span', 'hint-dot', '●'), hintText);
  const defaultHint = 'キー　A：Q 再生／W CUE／E・R ナッジ（押している間）／D・F ピッチ −・+（Shift で 0.1%）'
    + '　B：U 再生／I CUE／O・P ナッジ／J・K ピッチ −・+';
  let hintTimer = 0;
  function say(text: string, warn = false): void {
    hintText.textContent = text;
    hintEl.classList.toggle('is-warn', warn);
    clearTimeout(hintTimer);
    if (warn) hintTimer = window.setTimeout(() => say(defaultHint), 6000);
  }
  say(defaultHint);

  // ---- 自動合わせ（設計書 3.7）----
  /** 手動で「合いました」（ずれ ±10ms 以内を 8拍）が出た回数。使い方の手順（nudgeB）が、autoSync の判定をそのまま使うための数え */
  let manualMatches = 0;
  const sync = createAutoSync({
    store, actions,
    positionAt: (d, t) => engines[d].positionAt(t),
    audioNow: () => clock.ctx.currentTime,
    gridOf: (s, d) => usableGrid(trackOf(s, d)),
    durationOf: (s, d) => trackOf(s, d)?.meta.durationSec ?? 0,
    say: (text, warn) => { say(text, warn); if (!warn && text.startsWith('合いました')) manualMatches++; },
    onEntryScheduled: (d, delay) => { entryDelay[d] = delay; },
    entryLead: LEAD_START + 0.1,                     // 頭出しの先読み 0.15 秒＋エンジンの順番待ちの余裕
    followLead: LEAD_CHANGE + 0.03,
  });
  /** 自動で予約した再生の、押してから鳴るまでの秒（引きの区間を入る時刻から始める。play イベントを読んだら消す） */
  const entryDelay: Record<DeckId, number | null> = { A: null, B: null };
  let lastEntry: Follow | null = null;
  const syncSwitch = mountSyncSwitch(syncHost, {
    onMode: (m) => { sync.setMode(m); renderSwitch(); panelsDirty = true; },
    onShowAnswer: (on) => { sync.setShowAnswer(on); renderSwitch(); panelsDirty = true; },
  });
  function renderSwitch(): void { syncSwitch.update({ mode: sync.mode(), showAnswer: sync.showAnswer() }); }
  renderSwitch();

  // ページへの落としもの：曲名の欄以外に落としてもブラウザがファイルを開かないように
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  // ---------------------------------------------------------------------------------------------
  // 状態 → パネル（変わったときだけ）

  const trackOf = (s: AppState, d: DeckId): Track | null => {
    const id = s.decks[d].trackId;
    return id ? s.tracks[id] ?? null : null;
  };
  const usableGrid = (t: Track | null): Grid | null =>
    t?.grid && t.grid.source !== 'none' && t.grid.beats.length >= 2 ? t.grid : null;
  const stripExt = (name: string) => name.replace(/\.[^.]+$/, '');

  let panelsDirty = true;
  const lastPanelKey: Record<DeckId, string> = { A: '', B: '' };
  let lastMixerKey = '';

  function deckProps(s: AppState, d: DeckId, posSec: Sec | null, view: SyncView | null): DeckPanelProps {
    const st = s.decks[d];
    const t = trackOf(s, d);
    const g = usableGrid(t);
    const pending = actions.analysisPending(d);
    const remaining = t && posSec !== null ? Math.max(0, t.meta.durationSec - posSec) / st.rate : null;
    return {
      deck: d, status: st.status, error: st.error,
      progress: pending ? (progress[d] ?? 0) : undefined,
      title: t ? stripExt(t.meta.fileName) : null, artist: null,
      bpm: g ? g.bpm : null,                         // グリッドがないときは出さない（タグの tempo だけでは拍の位置が決まらない）
      key: t?.tags?.key ?? null, energy: t?.tags?.energy ?? null,
      remainingSec: remaining === null ? null : Math.round(remaining),
      playing: st.playing,
      pitchPct: Math.round((st.rate - 1) * 1e6) / 1e4,
      pitchRangePct: st.pitchRangePct, keylock: st.keylock,
      waiting: view?.waiting[d] ?? null, auto: view?.auto[d] ?? null, answer: view?.answer[d] ?? null,
    };
  }

  function renderPanels(s: AppState, pos: Record<DeckId, Sec | null>, view: SyncView | null): void {
    for (const d of DECKS) {
      const p = deckProps(s, d, pos[d], view);
      const key = JSON.stringify(p);
      if (key !== lastPanelKey[d]) { lastPanelKey[d] = key; panels[d].update(p); }
    }
    const m: MixerPanelProps = { eq: s.mixer.eq, eqKind: s.mixer.eqKind, fader: s.mixer.fader, xf: s.mixer.xf };
    const mk = JSON.stringify(m);
    if (mk !== lastMixerKey) { lastMixerKey = mk; mixerPanel.update(m); }
    for (const d of DECKS) {
      const t = trackOf(s, d);
      const st = s.decks[d];
      // パネルと同じく、グリッドがない曲は「—」（タグの tempo だけでは拍の位置が決まらない）
      const bpm = usableGrid(t)?.bpm ?? null;
      setText(hBpm[d], bpm ? (bpm * st.rate).toFixed(1) : '—');
      // 解析中は analysisPending、終わったのに analysis がなければ失敗（Worker の失敗・中止は null で終わる）
      setText(waveEmpty[d], st.status === 'empty' ? `デッキ ${d}：下の曲名の欄に曲をドロップ`
        : st.status === 'loading' ? '読み込み中…'
        : st.status === 'error' || !t || t.analysis ? ''
        : actions.analysisPending(d) ? '波形を解析中…' : '波形を作れませんでした');
    }
  }
  /** 変わったときだけ書く（textContent への代入は、同じ文字でも子ノードを作り直す） */
  function setText(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }

  // ---------------------------------------------------------------------------------------------
  // ずれの履歴（描くのは下の「ずれと履歴」の節。再生・CUE・停止・読み込みで捨てるので、引きの節より前に置く）

  const history: OffsetHistoryPoint[] = [];
  let lastBeat: number | null = null;
  /** 履歴を空にする。いまの再生とは別の再生の点が残ると、メーターに前の再生のずれが混ざる */
  function resetHistory(): void { history.length = 0; lastBeat = null; }

  // ---------------------------------------------------------------------------------------------
  // 引き：セットの記録（play／stop／cue／load）から曲の区間を作る

  type PlayRec = OverviewPlayRec;
  const plays: PlayRec[] = [];
  const openPlay: Record<DeckId, PlayRec | null> = { A: null, B: null };
  let evIndex = 0;
  /** setlog が連続操作を1つのイベントにまとめる幅（秒）。この幅の中の速度の変化は、同じイベントの上書きとして扱う */
  const MERGE_WINDOW_SEC = 1 / 30;
  function syncPlays(s: AppState): void {
    const ev = s.set.events;
    for (; evIndex < ev.length; evIndex++) {
      const e = ev[evIndex]!;
      const d = e.deck;
      if (e.type === 'play' || e.type === 'cue' || e.type === 'stop' || e.type === 'load') resetHistory();   // どちらのデッキでも
      if (!d) continue;
      const close = () => { const o = openPlay[d]; if (o) { o.setEndSec = e.t; openPlay[d] = null; } };
      const start = (pos: Sec) => {
        const trackId = s.decks[d].trackId;
        if (!trackId) return;
        const rec: PlayRec = { deck: d, trackId, setStartSec: e.t, setEndSec: null, trackStartSec: pos, rate: s.decks[d].rate };
        plays.push(rec);
        openPlay[d] = rec;
      };
      if (e.type === 'play' && typeof e.value === 'number') {
        close(); start(e.value);
        // 自動で小節の頭に予約した再生は、押した時刻ではなく入る時刻から（区間の始まりを、鳴りはじめにそろえる）
        const delay = entryDelay[d];
        if (delay !== null && openPlay[d]) openPlay[d]!.setStartSec = e.t + delay;
        entryDelay[d] = null;
      }
      else if (e.type === 'cue' && typeof e.value === 'number' && openPlay[d]) { close(); start(e.value); }
      else if (e.type === 'stop' || e.type === 'load') close();
      else if (e.type === 'pitch' && typeof e.value === 'number' && openPlay[d]) {
        // 速度が変わったら区間を切る（曲の中の位置は区間の速度から求める）
        const o = openPlay[d]!;
        const pos = o.trackStartSec + (e.t - o.setStartSec) * o.rate;
        close(); start(pos);
      }
    }
    // イベントに出ない変化（setlog が連続操作を上書きでまとめた値、開始の失敗による playing の取り消し）を、いまの状態に合わせる
    const now = log.elapsed();
    for (const d of DECKS) {
      const o = openPlay[d];
      if (!o) continue;
      if (!s.decks[d].playing) {                      // 再生の開始に失敗して、play イベントのあと stop なしで止まった
        o.setEndSec = now; openPlay[d] = null;
        continue;
      }
      const rate = s.decks[d].rate;
      if (o.rate === rate) continue;
      if (now - o.setStartSec < MERGE_WINDOW_SEC) { o.rate = rate; continue; }   // 切ったばかり：同じイベントの上書き。区間は増やさない
      const pos = o.trackStartSec + (now - o.setStartSec) * o.rate;               // 速度の変わった時点で切る
      o.setEndSec = now; openPlay[d] = null;
      const rec: PlayRec = { deck: d, trackId: o.trackId, setStartSec: now, setEndSec: null, trackStartSec: pos, rate };
      plays.push(rec); openPlay[d] = rec;
    }
  }
  function overviewProps(s: AppState, nowSec: Sec): OverviewProps {
    const list: OverviewPlay[] = plays.map((p) => {
      const t = s.tracks[p.trackId];
      return {
        deck: p.deck, trackTitle: t ? stripExt(t.meta.fileName) : '—',
        setStartSec: p.setStartSec, setEndSec: p.setEndSec, trackStartSec: p.trackStartSec, rate: p.rate,
        bars: t?.analysis?.bars ?? [], bpm: usableGrid(t ?? null)?.bpm ?? 0,
      };
    });
    return { plays: list, nowSec, view: { fromSec: nowSec - WINDOW_SEC / 2, toSec: nowSec + WINDOW_SEC / 2 }, following: true };
  }

  store.subscribe((s, prev) => {
    sync.onState(s, prev);
    for (const d of DECKS) { const f = sync.follow(d); if (f) lastEntry = f; }
    syncPlays(s);
    for (const d of DECKS) if (!actions.analysisPending(d)) progress[d] = undefined;
    panelsDirty = true;
  });

  // ---------------------------------------------------------------------------------------------
  // ずれと履歴（outputNow の軸）

  interface OffsetNow { ms: Ms | null; reason?: OffsetNoneReason; beatMs: Ms | null; posA: Sec | null; gA: Grid | null }
  function offsetAt(s: AppState, t: Sec): OffsetNow {
    const tA = trackOf(s, 'A'), tB = trackOf(s, 'B');
    const gA = usableGrid(tA), gB = usableGrid(tB);
    const posA = engines.A.positionAt(t), posB = engines.B.positionAt(t);
    const beatMs = gA && posA !== null ? (beatLengthAt(gA, posA) / Math.max(1e-6, engines.A.rateAt(t))) * 1000 : null;
    if (tA && !gA) return { ms: null, reason: 'a-no-grid', beatMs, posA, gA };
    if (tB && !gB) return { ms: null, reason: 'b-no-grid', beatMs, posA, gA };
    if (!gA || !gB || posA === null || posB === null) return { ms: null, reason: 'not-both-playing', beatMs, posA, gA };
    const src = (e: Deck, g: Grid): OffsetSource => ({ positionAt: (x) => e.positionAt(x), rateAt: (x) => e.rateAt(x), grid: g });
    const ms = computeOffsetMs(src(engines.A, gA), src(engines.B, gB), t);
    return { ms, reason: ms === null ? 'not-both-playing' : undefined, beatMs, posA, gA };
  }

  /** A の拍の頭をまたいだら、そのときのずれを履歴へ。rAF と DebugApi の問い合わせの両方から呼ぶ */
  function sampleHistory(s: AppState, t: Sec): OffsetNow {
    const o = offsetAt(s, t);
    if (o.ms === null || o.posA === null || !o.gA) { lastBeat = null; return o; }
    const k = Math.floor(beatPhase(o.gA, o.posA) + 1e-6);
    if (k !== lastBeat) {
      // 前の点から続いていない（測れない時間があった、A が飛んだ・頭に戻った）なら、前の点を捨ててから足す
      if (lastBeat === null || k !== lastBeat + 1) history.length = 0;
      lastBeat = k;
      history.push({ beat: k, ms: o.ms });
      if (history.length > HISTORY_KEEP) history.splice(0, history.length - HISTORY_KEEP);
    }
    return o;
  }

  // ---------------------------------------------------------------------------------------------
  // 使い方の手順に渡す、いまの状態

  /** 手動のピッチの手順の「答え」：A を基準にした B のピッチ（自動がするはずの値）。求められなければ null */
  function guideObs(s: AppState): GuideObs {
    const range = s.decks.B.pitchRangePct === 16 ? 0.16 : 0.08;
    const tempo = planTempo({ grid: usableGrid(trackOf(s, 'A')), rate: s.decks.A.rate }, { grid: usableGrid(trackOf(s, 'B')) }, range);
    return {
      mode: sync.mode(),
      loaded: { A: isPlayable(s.decks.A.status), B: isPlayable(s.decks.B.status) },
      playing: { A: s.decks.A.playing, B: s.decks.B.playing },
      bWaiting: sync.follow('B')?.state === 'waiting',
      xf: s.mixer.xf,
      lowA: s.mixer.eq.A[0],
      pitchPctB: (s.decks.B.rate - 1) * 100,
      pitchTargetPct: tempo.ok ? tempo.pitchPct : null,
      manualMatches,
    };
  }

  // ---------------------------------------------------------------------------------------------
  // 毎フレーム

  const perf: FramePerf = { frames: [], draws: [], works: [] };
  const waveKey: Record<DeckId, { analysis: unknown; grid: Grid | null; pos: Sec; win: number } | null> = { A: null, B: null };
  let lastFrameAt = 0;
  let lastOverviewAt = -Infinity;
  let lastHeaderSec = -1;

  function positionNow(s: AppState, d: DeckId, t: Sec): Sec | null {
    if (!s.decks[d].trackId) return null;
    if (s.decks[d].playing) return engines[d].positionAt(t) ?? stoppedPosition(d);
    return stoppedPosition(d);
  }

  /** 入った直後の、A の小節線と B の小節線を結ぶ線（基準側の波形の座標で x を求める。2つの波形は同じ幅・同じ実時間の幅） */
  function renderLink(view: SyncView, pos: Record<DeckId, Sec | null>, s: AppState): void {
    const l = view.link;
    const pm = l ? pos[l.master] : null;
    if (!l || pm === null || !(zoomBox.w > 0)) { link.update({ x: null, label: '', labelY: 0, opacity: 0 }); return; }
    const x = secToX(l.masterSec, pm, WINDOW_SEC * s.decks[l.master].rate, zoomBox.w);
    const visible = x >= -2 && x <= zoomBox.w + 2;
    link.update({ x: visible ? x : null, label: l.label, labelY: zoomBox.aH - 4, opacity: 1 });
  }

  function frame(now: number): void {
    const frameStart = performance.now();
    if (lastFrameAt) perf.frames.push(now - lastFrameAt);
    lastFrameAt = now;
    if (perf.frames.length > 4000) perf.frames.splice(0, 2000);

    const t = clock.outputNow();
    let s = store.get();
    const pos: Record<DeckId, Sec | null> = { A: null, B: null };
    for (const d of DECKS) {
      pos[d] = positionNow(s, d, t);
      if (s.decks[d].playing && pos[d] !== null && actions.endIfFinished(d, pos[d]!)) resumeHeld[d] = false;
    }
    s = store.get();

    // 波形
    const t0 = performance.now();
    for (const d of DECKS) {
      const tr = trackOf(s, d);
      const g = usableGrid(tr);
      const p = pos[d] ?? 0;
      const win = WINDOW_SEC * s.decks[d].rate;
      // 描く材料（曲の解析結果・グリッド・位置・幅）が前のフレームと同じなら描き直さない（止まっているあいだ）。
      // 読み込み（グリッド）・CUE や再生（位置）・解析の到着（analysis）・ピッチ（幅）のどれでも材料が変わるので、そのとき描く
      const wk = waveKey[d], an = tr?.analysis ?? null;
      if (wk && wk.analysis === an && wk.grid === g && wk.pos === p && wk.win === win) continue;
      waveKey[d] = { analysis: an, grid: g, pos: p, win };
      waves[d].update({
        waveform: tr?.analysis?.waveform ?? null,
        positionSec: p, windowSec: win,
        bars: g ? viewBarLines(g, p - win / 2 - 1, p + win / 2 + 1) : [],
        beats: g?.beats ?? null, drift: g ? tr?.analysis?.drift ?? null : null,
        deckColor: deckColor[d], label: `デッキ${d} の波形`,
      });
    }
    perf.draws.push(performance.now() - t0);
    if (perf.draws.length > 4000) perf.draws.splice(0, 2000);

    // 自動合わせ（待ち → 入った、パネルの文、結ぶ線）
    const view = sync.frame(t);
    s = store.get();
    renderLink(view, pos, s);

    // ずれ
    const o = sampleHistory(s, t);
    const mp: OffsetMeterProps = {
      offsetMs: o.ms, beatMs: o.beatMs, history: o.ms === null ? [] : history, sync: view.meterAuto, noneReason: o.reason,
    };
    meter.update(mp);
    sync.noteHistory(o.ms === null ? [] : history, s.decks.A.playing && s.decks.B.playing);

    guide.update(guideObs(s));

    // パネル・ヘッダ（変わったときだけ DOM に触る）
    if (panelsDirty || s.decks.A.playing || s.decks.B.playing) { renderPanels(s, pos, view); panelsDirty = false; }
    const setSec = log.elapsed();
    if (Math.floor(setSec) !== lastHeaderSec) { lastHeaderSec = Math.floor(setSec); hClock.textContent = fmtClock(setSec); }
    if (now - lastOverviewAt > 250) { lastOverviewAt = now; overview.update(overviewProps(s, setSec)); }
    perf.works.push(performance.now() - frameStart);
    if (perf.works.length > 4000) perf.works.splice(0, 2000);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------------------------------------
  // キー操作（設計書 8章5 は未決。M1 の最小限。e.code なので配列によらず同じ位置）

  const KEYMAP: Record<string, { d: DeckId; op: 'play' | 'cue' | 'nudge-' | 'nudge+' | 'pitch-' | 'pitch+' }> = {
    KeyQ: { d: 'A', op: 'play' }, KeyW: { d: 'A', op: 'cue' }, KeyE: { d: 'A', op: 'nudge-' }, KeyR: { d: 'A', op: 'nudge+' },
    KeyD: { d: 'A', op: 'pitch-' }, KeyF: { d: 'A', op: 'pitch+' },
    KeyU: { d: 'B', op: 'play' }, KeyI: { d: 'B', op: 'cue' }, KeyO: { d: 'B', op: 'nudge-' }, KeyP: { d: 'B', op: 'nudge+' },
    KeyJ: { d: 'B', op: 'pitch-' }, KeyK: { d: 'B', op: 'pitch+' },
  };
  const keyNudge: Record<DeckId, string | null> = { A: null, B: null };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' && (tgt as HTMLInputElement).type !== 'range' || tgt.isContentEditable)) return;
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    const { d, op } = k;
    if (op === 'nudge-' || op === 'nudge+') {
      if (e.repeat || keyNudge[d]) return;
      if (!sync.allowNudge(d)) return;
      keyNudge[d] = e.code;
      actions.nudgeStart(d, op === 'nudge-' ? -1 : 1);
      return;
    }
    if (e.repeat && (op === 'play' || op === 'cue')) return;
    if (op === 'play') void togglePlay(d);
    else if (op === 'cue') void cue(d);
    else {
      const st = store.get().decks[d];
      if (st.status !== 'ready') return;
      // いまの値から、ちょうど ±0.01%（Shift で ±0.1%）。0.01% の刻みに丸めない（刻みにそろっていない値からの最初の1歩が不ぞろいになる）
      const step = (e.shiftKey ? 10 : 1) * KEY_PITCH_STEP * (op === 'pitch-' ? -1 : 1);
      sync.changePitch(d, Math.round((st.rate + step / 100) * 1e9) / 1e9);      // 1e-9 に丸めるのは浮動小数の誤差の掃除だけ
    }
  });
  const releaseNudge = (d: DeckId) => { if (keyNudge[d]) { keyNudge[d] = null; actions.nudgeEnd(d); } };
  window.addEventListener('keyup', (e) => { for (const d of DECKS) if (keyNudge[d] === e.code) releaseNudge(d); });
  window.addEventListener('blur', () => DECKS.forEach(releaseNudge));

  // ---------------------------------------------------------------------------------------------
  // E2E の接点（?test のときだけ window.__dj に置かれる。置くのはファイルの末尾）
  if (isTestMode()) {
    installPerf(perf);
    window.__djPlays = () => plays.map((p) => ({ ...p }));
    window.__djSync = {
      mode: () => sync.mode(),
      setMode: (m) => { sync.setMode(m); renderSwitch(); panelsDirty = true; },
      follow: (d) => { const f = sync.follow(d); return f ? { ...f } : null; },
      lastEntry: () => lastEntry ? { ...lastEntry, masterPosAtEntry: engines[lastEntry.master].positionAt(lastEntry.atCtx) } : null,
      hint: () => hintText.textContent ?? '',
      held: (d) => engines[d].heldPositionAt(clock.ctx.currentTime + 5),
      audioNow: () => clock.ctx.currentTime,
    };
  }
  return {
    ready: Promise.resolve(),
    state: () => store.get(),
    async loadUrl(d, url) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}：HTTP ${res.status}`);
      const blob = await res.blob();
      const name = decodeURIComponent(new URL(url, location.href).pathname.split('/').pop() || 'track.m4a');
      const r = await loadInto(d, new File([blob], name, { type: blob.type }));
      if (r === 'stale') throw new Error(`デッキ ${d}：別の読み込みに置き換えられた`);
    },
    outputNow: () => clock.outputNow(),
    offsetMs: () => sampleHistory(store.get(), clock.outputNow()).ms,
    offsetHistory: () => { sampleHistory(store.get(), clock.outputNow()); return history.map((p) => ({ ...p })); },
    positions: () => {
      const t = clock.outputNow();
      return { A: engines.A.positionAt(t), B: engines.B.positionAt(t) };
    },
    async play(d, fromSec, at) { await play(d, fromSec, at); await actions.idle(); },
    async pause(d) { pause(d); await actions.idle(); },
    async setRate(d, rate) { sync.changePitch(d, rate); await actions.idle(); },
  };
}

function fmtClock(sec: Sec): string {
  const s = Math.max(0, Math.floor(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

// ?test のときは、起動の前に window.__dj を置き、起動が終わったら中身を本物に差し替えて ready を解決する
// （E2E がすぐ ready を待ち始められるように。同じオブジェクトのまま中身を入れ替える）
if (isTestMode()) {
  let resolveReady!: () => void, rejectReady!: (e: unknown) => void;
  const ready = new Promise<void>((res, rej) => { resolveReady = res; rejectReady = rej; });
  const notYet = (): never => { throw new Error('まだ起動中（window.__dj.ready を待ってから呼ぶ）'); };
  const api: DebugApi = { ready, state: notYet, loadUrl: notYet, outputNow: notYet, offsetMs: notYet, offsetHistory: notYet, positions: notYet, play: notYet, pause: notYet, setRate: notYet };
  installDebug(api);
  boot().then((real) => { Object.assign(api, { ...real, ready }); resolveReady(); }, (e) => { console.error(e); rejectReady(e); });
} else {
  boot().catch((e) => {
    console.error(e);
    const hint = document.querySelector('[data-region="hint"]');
    if (hint) hint.textContent = `起動できませんでした：${e instanceof Error ? e.message : String(e)}`;
  });
}
