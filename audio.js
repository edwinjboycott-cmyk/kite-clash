// Kite Clash: all sound is made here with WebAudio code (no sound files).
'use strict';
const AudioFX = (() => {
  let ctx = null, master = null, sfxGain = null, musicGain = null, noiseBuf = null, windGain = null, windFilt = null;
  let nextNote = 0, step = 0, tempo = 112, musicVol = 0.13, lastScrape = 0;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = musicVol; musicGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    windFilt = ctx.createBiquadFilter(); windFilt.type = 'bandpass'; windFilt.frequency.value = 400; windFilt.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilt); windFilt.connect(windGain); windGain.connect(master); src.start();
  }
  function tone(freq, dur, type, vol, slideTo, delay, dest) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, freq, q, vol, type, delay, slideTo) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  const N = s => 261.63 * Math.pow(2, s / 12);
  const sfx = {
    blip() { tone(660, 0.07, 'square', 0.1); },
    select() { tone(520, 0.08, 'square', 0.12); tone(780, 0.12, 'square', 0.12, null, 0.07); },
    join(i) { tone(N(7 + i * 2), 0.1, 'triangle', 0.2); tone(N(12 + i * 2), 0.18, 'triangle', 0.2, null, 0.09); },
    leave() { tone(500, 0.15, 'triangle', 0.15, 250); },
    tug() { noise(0.28, 700, 1.2, 0.3, 'bandpass', 0, 2600); tone(300, 0.12, 'sine', 0.08, 600); },
    scrape() {
      if (!ctx || ctx.currentTime - lastScrape < 0.06) return; lastScrape = ctx.currentTime;
      noise(0.07, 2500 + Math.random() * 3000, 5, 0.14, 'bandpass'); tone(1800 + Math.random() * 900, 0.05, 'sawtooth', 0.03);
    },
    snap() { tone(1100, 0.5, 'sawtooth', 0.22, 70); noise(0.2, 5000, 1.5, 0.35, 'highpass'); tone(180, 0.35, 'square', 0.12, 60, 0.05); },
    crash() { noise(0.35, 220, 1, 0.45, 'lowpass'); tone(130, 0.25, 'sine', 0.3, 45); },
    bird() { tone(1500, 0.07, 'square', 0.08, 2100); tone(1800, 0.09, 'square', 0.08, 1200, 0.08); },
    thunder() { noise(2.0, 140, 0.6, 0.8, 'lowpass', 0, 60); noise(0.25, 2500, 0.5, 0.45, 'highpass'); },
    zap() { tone(2000, 0.5, 'sawtooth', 0.05, 900); },
    pickup() { [0, 4, 7, 12].forEach((s, i) => tone(N(12 + s), 0.14, 'triangle', 0.18, null, i * 0.055)); },
    count() { tone(440, 0.16, 'square', 0.14); },
    go() { tone(880, 0.4, 'square', 0.16); tone(1320, 0.4, 'triangle', 0.1); },
    gust() { noise(1.4, 500, 0.8, 0.3, 'bandpass', 0, 1600); },
    bump() { tone(220, 0.1, 'triangle', 0.18, 120); },
    hurt() { tone(260, 0.14, 'square', 0.12, 110); },
    warn() { tone(980, 0.08, 'square', 0.08); tone(980, 0.08, 'square', 0.08, null, 0.16); },
    win() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(s + 7), i === 6 ? 0.6 : 0.16, 'square', 0.12, null, i * 0.12)); },
    lose() { [7, 4, 0, -5].forEach((s, i) => tone(N(s + 7), 0.25, 'triangle', 0.15, null, i * 0.18)); },
  };
  function setWind(v) {
    if (!ctx) return;
    windGain.gain.setTargetAtTime(Math.min(0.22, 0.02 + v / 1800), ctx.currentTime, 0.25);
    windFilt.frequency.setTargetAtTime(250 + v * 1.4, ctx.currentTime, 0.3);
  }
  // Tiny original background tune: pentatonic melody over a I-vi-IV-V style bass.
  const ROOTS = [0, -3, -7, -5];
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const MEL = [0, 2, 4, 2, 5, 4, 2, -1, 3, 4, 6, 4, 2, 1, 0, -1, 4, 5, 7, 5, 4, 2, 3, -1, 2, 1, 0, 1, 2, 4, 0, -1];
  function music(on, bpm, vol) {
    if (!ctx) return;
    tempo = bpm || tempo;
    const target = on ? (vol == null ? musicVol : vol) : 0;
    musicGain.gain.setTargetAtTime(target, ctx.currentTime, 0.3);
    if (!on) return;
    const stepLen = 60 / tempo / 2;
    if (nextNote < ctx.currentTime - 0.5) nextNote = ctx.currentTime + 0.05;
    while (nextNote < ctx.currentTime + 0.2) {
      const bar = Math.floor(step / 8) % 4, root = ROOTS[bar], s = step % 8;
      if (s % 2 === 0) tone(N(root - 12), stepLen * 1.8, 'triangle', 0.35, null, nextNote - ctx.currentTime, musicGain);
      const m = MEL[step % 32];
      if (m >= 0) tone(N(root + SCALE[m] + 12), stepLen * 0.9, 'square', 0.12, null, nextNote - ctx.currentTime, musicGain);
      if (s === 4) tone(N(root + 7), stepLen * 0.5, 'sine', 0.1, null, nextNote - ctx.currentTime, musicGain);
      nextNote += stepLen; step++;
    }
  }
  return { init, sfx, setWind, music, get ready() { return !!ctx; } };
})();
