// Kite Clash: game state, physics, hazards and CPU pilots (no drawing here).
'use strict';
const W = 1280, H = 720;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function rng(s) { return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

const PCOL = [
  { c: '#ff4d5e', d: '#9e1f2e', l: '#ffc0c6', name: 'RED' },
  { c: '#3fa9ff', d: '#1b5d9c', l: '#c4e4ff', name: 'BLUE' },
  { c: '#ffcf3f', d: '#a47c0a', l: '#fff2c2', name: 'GOLD' },
  { c: '#4fe08a', d: '#1c8a4a', l: '#cdf8de', name: 'GREEN' },
];

const STAGES = [
  { name: 'Morning Breeze', sub: 'Gentle wind. Cross strings to cut!', top: '#6fb8ff', bot: '#ffe6c2', far: '#a9bddc', near: '#4b5a7a', win: '#ffe9a8', sun: '#fff6c4', night: false, birds: 0.12, gust: 0.05, gustPow: 230, bolt: 0, rain: false, wind: 25, tempo: 112 },
  { name: 'Pigeon Rush', sub: 'Flocks everywhere. Dodge the birds!', top: '#3d9cff', bot: '#c7ecff', far: '#93aed0', near: '#3e4c6b', win: '#ffe9a8', sun: '#fffbe0', night: false, birds: 0.55, gust: 0.08, gustPow: 260, bolt: 0, rain: false, wind: 40, tempo: 120 },
  { name: 'Sunset Gusts', sub: 'Wild gusts flip the wind!', top: '#ff6a5c', bot: '#ffc27a', far: '#b77d8f', near: '#4a2c4f', win: '#ffd27a', sun: '#ffe08a', night: false, birds: 0.18, gust: 0.3, gustPow: 420, bolt: 0, rain: false, wind: 60, tempo: 126 },
  { name: 'Thunder Night', sub: 'Lightning! Leave the red zones!', top: '#070b24', bot: '#262c5c', far: '#1c2148', near: '#0e1230', win: '#ffd66b', sun: '#e8ecff', night: true, birds: 0.08, gust: 0.18, gustPow: 320, bolt: 0.4, rain: true, wind: 50, tempo: 132 },
  { name: 'Neon Skyline', sub: 'Everything at once. Good luck!', top: '#1a0b3a', bot: '#7a2d8c', far: '#3a1a5c', near: '#1a0a2e', win: '#5ff7ff', sun: '#ff9ff3', night: true, birds: 0.35, gust: 0.22, gustPow: 380, bolt: 0.18, rain: false, wind: 45, tempo: 138 },
];

const PICKS = {
  glass: { label: 'GLASS STRING', col: '#7ff6ff', desc: 'cuts twice as hard' },
  spool: { label: 'FRESH SPOOL', col: '#ffe08a', desc: 'repairs your string' },
  feather: { label: 'FEATHER', col: '#ffffff', desc: 'faster steering' },
  shield: { label: 'BUBBLE', col: '#b48cff', desc: 'blocks birds, bolts, roofs' },
};
const CPU_LEVELS = ['EASY', 'NORMAL', 'HARD'];
const CPU_SKILL = {
  EASY: { react: 0.55, acc: 0.62, tug: 0.25, wobble: 0.55, dodge: 0.2 },
  NORMAL: { react: 0.32, acc: 0.82, tug: 0.55, wobble: 0.3, dodge: 0.5 },
  HARD: { react: 0.16, acc: 1.0, tug: 0.9, wobble: 0.12, dodge: 0.9 },
};

const G = {
  screen: 'title', paused: false, time: 0, menu: 0, pauseMenu: 0, endMenu: 0,
  opts: { cpu: 1, fill: true, rounds: 5 },
  seats: [null, null, null, null], lobbyT: -1,
  players: [], round: 0, stage: STAGES[0], stageIdx: 0, mult: 1, city: null,
  windX: 0, windY: 0, baseDir: 1, gust: null, birds: [], picks: [], bolts: [], parts: [], texts: [],
  clouds: [], streaks: [], shake: 0, flash: 0, len: 500, roundT: 0, sdT: 70, sudden: false,
  introT: 0, endT: 0, roundWinner: null, matchWinner: null, matchT: 0, ff: false, pickT: 6,
  forceStage: null, roundsPlayed: 0, matchesPlayed: 0,
};

// ---------- city ----------
const ANCHOR_SETS = { 1: [640], 2: [340, 940], 3: [230, 640, 1050], 4: [170, 490, 790, 1110] };
function buildCity(idx, n) {
  const ANCHOR_X = ANCHOR_SETS[n || 4] || ANCHOR_SETS[4];
  const r = rng(4242 + idx * 977);
  const b = []; let x = -20;
  while (x < W + 20) {
    const w = 64 + r() * 90, h = 80 + r() * 140;
    b.push({ x, w, h, roof: (r() * 5) | 0, seed: (r() * 1e9) | 0 });
    x += w + (r() < 0.35 ? 8 + r() * 14 : 0);
  }
  const far = []; x = -20;
  while (x < W + 20) { const w = 36 + r() * 70; far.push({ x, w, h: 170 + r() * 230, seed: (r() * 1e9) | 0 }); x += w + 2; }
  const anchors = ANCHOR_X.map(X => {
    let q = b.find(q => X >= q.x + 6 && X < q.x + q.w - 6);
    if (!q) { q = { x: X - 45, w: 90, h: 150, roof: 0, seed: 1 }; b.push(q); }
    q.h = clamp(q.h, 125, 175); q.roof = 0; q.anchor = true;
    return { x: X, roof: H - q.h, y: H - q.h - 34 };
  });
  return { b, far, anchors };
}
function skyY(x) {
  const c = G.city; if (!c) return H;
  let y = H;
  for (const q of c.b) if (x >= q.x && x < q.x + q.w) { y = Math.min(y, H - q.h); }
  return y;
}

// ---------- particles & text ----------
function burst(x, y, n, col, sp, kind, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rand(sp * 0.3, sp);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1) * (life || 0.8), max: life || 0.8,
      col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col, kind: kind || 'spark', size: rand(2, 5), rot: rand(0, 6), vr: rand(-8, 8) });
  }
  if (G.parts.length > 900) G.parts.splice(0, G.parts.length - 900);
}
function say(x, y, text, col, size, life) { G.texts.push({ x, y, text, col: col || '#fff', size: size || 32, t: 0, life: life || 1.3 }); }
function shake(v) { G.shake = Math.max(G.shake, v); }

// ---------- match flow ----------
function pname(p) { return p.human ? 'P' + (p.i + 1) : 'CPU ' + (p.i + 1); }
function startMatch() {
  const seats = G.seats.slice();
  const humans = seats.filter(Boolean).length;
  G.players = [];
  for (let i = 0; i < 4; i++) {
    const s = seats[i];
    const cpu = !s && (G.opts.fill || humans + G.players.filter(p => !p.human).length < 2);
    if (!s && !cpu) continue;
    G.players.push({ i, col: PCOL[i], human: !!s, dev: s ? s.dev : null, cpuLvl: CPU_LEVELS[G.opts.cpu], wins: 0,
      stats: { cuts: 0, birds: 0, picks: 0, crashes: 0, rounds: 0, best: 0 }, ai: { t: 0, gx: 640, gy: 300, target: -1, side: 1 } });
  }
  G.hadHumans = G.players.some(p => p.human);
  G.round = 0; G.matchWinner = null; G.paused = false;
  startRound();
}
function startRound() {
  const idx = G.forceStage != null ? G.forceStage : (G.round < STAGES.length ? G.round : 1 + ((Math.random() * (STAGES.length - 1)) | 0));
  G.stageIdx = idx; G.stage = STAGES[idx];
  G.mult = 1 + Math.min(G.round, 8) * 0.12;
  G.city = buildCity(idx, G.players.length);
  G.birds = []; G.picks = []; G.bolts = []; G.gust = null; G.parts = []; G.texts = [];
  G.len = 500; G.roundT = 0; G.sdT = Math.max(48, 72 - G.round * 4); G.sudden = false; G.ff = false;
  G.baseDir = Math.random() < 0.5 ? -1 : 1; G.windX = G.stage.wind * G.baseDir; G.pickT = rand(4, 7);
  G.outCount = 0; G.roundWinner = null;
  // rooftop spots rotate every round so nobody keeps the corner seat
  const n = G.players.length, rot = G.round % n;
  G.players.forEach((p, k) => { p.spot = (k + rot) % n; resetPlayer(p); });
  G.screen = 'intro'; G.introT = 3.4; G.lastCount = 4;
  G.roundsPlayed++;
}
function resetPlayer(p) {
  const a = G.city.anchors[p.spot || 0];
  p.anchor = a; p.hp = 100; p.alive = true; p.loose = false; p.out = -1;
  p.kx = a.x + (a.x < W / 2 ? 50 : -50); p.ky = a.y - 300; p.vx = 0; p.vy = 0; p.ang = 0; p.spin = 0;
  p.tugT = 0; p.tugCd = 0; p.glassT = 0; p.featherT = 0; p.shieldT = 0; p.crashT = 0; p.hitFlash = 0;
  p.ix = 0; p.iy = 0; p.lastHit = -1; p.lastHitT = 0; p.cutting = 0; p.taut = 0.6;
  p.tail = []; for (let k = 0; k < 12; k++) p.tail.push({ x: p.kx, y: p.ky + 30 + k * 9 });
  p.ai.t = 0; p.ai.target = -1;
}
function endRound(w) {
  G.screen = 'roundEnd'; G.endT = 4.2; G.roundWinner = w || null;
  if (w) { w.wins++; w.stats.rounds++; say(W / 2, 300, pname(w) + ' WINS THE ROUND!', w.col.c, 54, 3.5); burst(w.kx, w.ky, 80, [w.col.c, w.col.l, '#fff'], 420, 'confetti', 2.2); }
  else say(W / 2, 300, 'NOBODY SURVIVED!', '#fff', 54, 3.5);
  const humanWon = w && w.human, humansIn = G.players.some(p => p.human);
  if (!humansIn || humanWon || !w) AudioFX.sfx.win(); else AudioFX.sfx.lose();
}
function afterRound() {
  const w = G.roundWinner;
  if (w && w.wins >= G.opts.rounds) { G.matchWinner = w; G.screen = 'matchEnd'; G.matchT = 0; G.endMenu = 0; G.matchesPlayed++;
    if (w.human || !G.players.some(p => p.human)) AudioFX.sfx.win(); else AudioFX.sfx.lose(); return; }
  G.round++; startRound();
}

// ---------- actions ----------
function tug(p) {
  if (!p.alive || p.tugCd > 0 || G.screen !== 'play') return;
  let dx = p.ix, dy = p.iy, m = Math.hypot(dx, dy);
  if (m < 0.2) { dx = p.vx; dy = p.vy; m = Math.hypot(dx, dy); }
  if (m < 1) { dx = 0; dy = -1; m = 1; }
  dx /= m; dy /= m;
  p.vx += dx * 560; p.vy += dy * 560; p.tugT = 0.38; p.tugCd = 1.3;
  burst(p.kx, p.ky, 10, ['#fff', p.col.l], 160, 'puff', 0.5);
  AudioFX.sfx.tug();
}
function rumble(p, strong, ms) {
  if (!p || !p.human || !p.dev || p.dev[0] !== 'p') return;
  try { const pad = navigator.getGamepads()[+p.dev[3]]; const a = pad && pad.vibrationActuator;
    if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms || 150, strongMagnitude: strong, weakMagnitude: Math.min(1, strong + 0.2) }).catch(() => {}); } catch (e) { /* no rumble */ }
}
function damage(p, amt, src, by) {
  if (!p.alive || amt <= 0) return;
  if (p.shieldT > 0 && src !== 'cut' && src !== 'gale') { p.shieldT = Math.max(0, p.shieldT - 1.5); burst(p.kx, p.ky, 10, '#b48cff', 200); return; }
  p.hp -= amt; p.hitFlash = Math.max(p.hitFlash, src === 'cut' ? 0.08 : 0.3);
  if (src !== 'cut' && src !== 'gale') rumble(p, 0.6, 200); else if (Math.random() < 0.1) rumble(p, 0.25, 80);
  if (by != null && by !== p.i) { p.lastHit = by; p.lastHitT = 4; }
  if (p.hp <= 0) snap(p, src, by);
}
function snap(p, src, by) {
  p.alive = false; p.loose = true; p.hp = 0; p.out = G.outCount++; p.spin = rand(-5, 5);
  const killer = src === 'cut' ? by : (p.lastHitT > 0 ? p.lastHit : -1);
  const kp = G.players.find(q => q.i === killer);
  if (kp && kp !== p) kp.stats.cuts++;
  const why = src === 'cut' ? 'CUT LOOSE!' : src === 'bolt' ? 'ZAPPED!' : src === 'bird' ? 'BIRD STRIKE!' : src === 'crash' ? 'CRASHED!' : 'SNAPPED!';
  say(p.kx, p.ky - 50, pname(p) + ' ' + why, p.col.c, 36, 1.8);
  burst(p.kx, p.ky, 60, [p.col.c, p.col.l, '#fff'], 380, 'confetti', 1.6);
  shake(16); G.flash = Math.max(G.flash, 0.15);
  rumble(p, 1, 500); if (kp && kp !== p) rumble(kp, 0.4, 150);
  AudioFX.sfx.snap();
}

// ---------- CPU ----------
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return { d: Math.hypot(px - ax - dx * t, py - ay - dy * t), t };
}
function cpuThink(p, dt) {
  const sk = CPU_SKILL[p.cpuLvl] || CPU_SKILL.NORMAL, ai = p.ai;
  const rivals = G.players.filter(q => q.alive && q !== p);
  ai.t -= dt;
  if (ai.t <= 0 && rivals.length) {
    ai.t = sk.react * rand(0.7, 1.3);
    let tq = rivals.find(q => q.i === ai.target);
    if (!tq || Math.random() < 0.15) {
      let best = 1e9;
      for (const q of rivals) { const s = Math.hypot(q.kx - p.kx, q.ky - p.ky) * 0.6 + q.hp * 3 + (q.human ? -40 : 0) + Math.random() * 150; if (s < best) { best = s; tq = q; } }
      ai.target = tq.i;
    }
    const ax = tq.anchor.x, ay = tq.anchor.y, kx = tq.kx, ky = tq.ky;
    const sx = kx - ax, sy = ky - ay, sl = Math.hypot(sx, sy) || 1;
    const nx = -sy / sl, ny = sx / sl;
    const side = Math.sign((p.kx - ax) * nx + (p.ky - ay) * ny) || 1;
    const t = rand(0.45, 0.85);
    const off = 120 + Math.random() * 40;
    ai.gx = ax + sx * t - nx * side * off; ai.gy = ay + sy * t - ny * side * off;
    // grab a nearby pickup sometimes
    for (const k of G.picks) if (Math.hypot(k.x - p.kx, k.y - p.ky) < 260 && Math.random() < 0.5) { ai.gx = k.x; ai.gy = k.y; }
    // defend: a rival is sawing my string and I'm hurt -> flee to the other side
    if (p.hp < 50 && Math.random() < sk.dodge) {
      for (const q of rivals) {
        const ds = distToSeg(q.kx, q.ky, p.anchor.x, p.anchor.y, p.kx, p.ky);
        if (ds.d < 110) { ai.gx = p.kx + (p.kx - q.kx) * 2; ai.gy = p.ky + (p.ky - q.ky) * 2; break; }
      }
    }
    ai.gx += rand(-1, 1) * 160 * sk.wobble; ai.gy += rand(-1, 1) * 160 * sk.wobble;
    ai.gx = clamp(ai.gx, 60, W - 60); ai.gy = clamp(ai.gy, 110, skyY(clamp(ai.gx, 0, W - 1)) - 90);
  }
  let dx = ai.gx - p.kx, dy = ai.gy - p.ky, m = Math.hypot(dx, dy) || 1;
  let ix = dx / m, iy = dy / m;
  if (m < 40) { ix *= m / 40; iy *= m / 40; }
  // avoid roofs, birds and warned lightning
  const gy = skyY(p.kx), gy2 = skyY(clamp(p.kx + p.vx * 0.35, 0, W - 1));
  if (p.ky > Math.min(gy, gy2) - 85) { iy = -1; ix *= 0.5; }
  if (Math.random() < sk.dodge) {
    for (const b of G.birds) if (!b.hit && Math.abs(b.x - p.kx) < 150 && Math.abs(b.y - p.ky) < 55 && Math.sign(p.kx - b.x) === Math.sign(b.vx)) { iy = b.y > p.ky ? -1 : 1; }
    for (const bo of G.bolts) if (bo.warn > 0 && Math.abs(bo.x - p.kx) < 95) { ix = p.kx < bo.x ? -1 : 1; }
  }
  if (G.gust && G.gust.warn <= 0) ix -= G.gust.dir * 0.3 * sk.acc;
  const mm = Math.hypot(ix, iy); if (mm > 1) { ix /= mm; iy /= mm; }
  p.ix = ix * sk.acc; p.iy = iy * sk.acc;
  // tug when about to cross the target's string
  const tq = rivals.find(q => q.i === ai.target);
  if (tq && p.tugCd <= 0) {
    const ds = distToSeg(p.kx, p.ky, tq.anchor.x, tq.anchor.y, tq.kx, tq.ky);
    if (ds.d < 70 && ds.t > 0.1 && ds.t < 0.95 && Math.random() < sk.tug * dt * 8) tug(p);
  }
}

// ---------- world update ----------
function segX(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx; if (Math.abs(den) < 1e-6) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t > 0.05 && t < 0.97 && u > 0.05 && u < 0.97) return { x: a.x + rx * t, y: a.y + ry * t };
  return null;
}
const cutPow = q => (5 + Math.hypot(q.vx, q.vy) * 0.05 + (q.tugT > 0 ? 65 : 0)) * (q.glassT > 0 ? 2 : 1);

function updateAmbient(dt) {
  if (!G.clouds.length) for (let i = 0; i < 9; i++) G.clouds.push({ x: rand(0, W), y: rand(90, 360), s: rand(0.6, 1.5), sp: rand(6, 18) });
  if (!G.streaks.length) for (let i = 0; i < 46; i++) G.streaks.push({ x: rand(0, W), y: rand(90, 560), l: rand(30, 90), k: rand(0.7, 1.3) });
  for (const c of G.clouds) { c.x += (c.sp + G.windX * 0.12) * dt; if (c.x > W + 160) c.x = -160; if (c.x < -160) c.x = W + 160; }
  for (const s of G.streaks) { s.x += G.windX * 2.6 * s.k * dt + 40 * Math.sign(G.windX || 1) * dt; if (s.x > W + 100) { s.x = -100; s.y = rand(90, 560); } if (s.x < -100) { s.x = W + 100; s.y = rand(90, 560); } }
  for (const q of G.parts) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    if (q.kind === 'confetti' || q.kind === 'feather') { q.vx *= Math.exp(-2 * dt); q.vy = q.vy * Math.exp(-2 * dt) + 120 * dt; q.x += G.windX * 0.4 * dt; }
    else if (q.kind === 'puff') { q.vx *= Math.exp(-4 * dt); q.vy *= Math.exp(-4 * dt); }
    else q.vy += 300 * dt;
  }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const t of G.texts) t.t += dt;
  G.texts = G.texts.filter(t => t.t < t.life);
  G.shake *= Math.exp(-7 * dt); if (G.shake < 0.3) G.shake = 0;
  G.flash = Math.max(0, G.flash - dt);
}

function updateWorld(dt, live) {
  const st = G.stage, M = G.mult;
  G.roundT += dt;
  // wind and gusts
  let base = st.wind * G.baseDir + Math.sin(G.time * 0.7) * 18;
  if (G.sudden) base *= 1.6;
  if (!G.gust && live && Math.random() < st.gust * M * dt) {
    G.gust = { warn: 1.4, t: 0, dur: rand(1.8, 2.8), dir: Math.random() < 0.5 ? -1 : 1, pow: st.gustPow * (0.8 + 0.2 * M) * (G.sudden ? 1.3 : 1) };
    AudioFX.sfx.warn();
  }
  let g = 0;
  if (G.gust) {
    const q = G.gust;
    if (q.warn > 0) { q.warn -= dt; if (q.warn <= 0) { AudioFX.sfx.gust(); shake(5); } }
    else { q.t += dt; g = q.dir * q.pow * Math.sin(Math.PI * clamp(q.t / q.dur, 0, 1)); if (q.t >= q.dur) { if (st.gust > 0.2 && Math.random() < 0.6) G.baseDir = q.dir; G.gust = null; } }
  }
  G.windX = lerp(G.windX, base + g, 1 - Math.exp(-3 * dt));
  G.windY = Math.sin(G.time * 1.3) * 12;
  AudioFX.setWind(Math.abs(G.windX));
  // sudden death
  if (live && !G.sudden && G.roundT > G.sdT) { G.sudden = true; say(W / 2, 220, 'SUDDEN GALE!', '#fff', 60, 2.2); shake(10); AudioFX.sfx.gust(); }
  if (G.sudden) G.len = Math.max(300, G.len - 14 * dt);

  for (const p of G.players) {
    p.tugT = Math.max(0, p.tugT - dt); p.tugCd = Math.max(0, p.tugCd - dt); p.glassT = Math.max(0, p.glassT - dt);
    p.featherT = Math.max(0, p.featherT - dt); p.shieldT = Math.max(0, p.shieldT - dt); p.crashT = Math.max(0, p.crashT - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt); p.lastHitT = Math.max(0, p.lastHitT - dt); p.cutting = Math.max(0, p.cutting - dt);
    if (p.alive) {
      if (!p.human && live) cpuThink(p, dt);
      if (!live) { p.ix *= 0.9; p.iy *= 0.9; }
      const acc = 1150 * (p.featherT > 0 ? 1.4 : 1);
      p.vx += (p.ix * acc + G.windX * 1.6) * dt;
      p.vy += (p.iy * acc + 70 + G.windY) * dt;
      const damp = Math.exp(-2.3 * dt); p.vx *= damp; p.vy *= damp;
      p.kx += p.vx * dt; p.ky += p.vy * dt;
      const a = p.anchor, dx = p.kx - a.x, dy = p.ky - a.y, d = Math.hypot(dx, dy) || 1;
      if (d > G.len) {
        const nx = dx / d, ny = dy / d; p.kx = a.x + nx * G.len; p.ky = a.y + ny * G.len;
        const vr = p.vx * nx + p.vy * ny; if (vr > 0) { p.vx -= vr * nx * 1.15; p.vy -= vr * ny * 1.15; }
        p.taut = 1;
      } else p.taut = lerp(p.taut, d / G.len, 0.2);
      if (p.kx < 24) { p.kx = 24; p.vx = Math.abs(p.vx) * 0.5; }
      if (p.kx > W - 24) { p.kx = W - 24; p.vx = -Math.abs(p.vx) * 0.5; }
      if (p.ky < 96) { p.ky = 96; p.vy = Math.abs(p.vy) * 0.4; }
      const gy = skyY(p.kx);
      if (p.ky > gy - 18) {
        p.ky = gy - 18; p.vy = -380; p.vx *= 0.6;
        if (live && p.crashT <= 0) {
          p.crashT = 0.7; p.stats.crashes++; shake(8); burst(p.kx, gy, 18, ['#ddd', '#aaa', p.col.l], 220, 'puff', 0.7);
          AudioFX.sfx.crash(); damage(p, 18, 'crash');
        }
      }
      p.ang = lerp(p.ang, clamp(p.vx / 520, -0.65, 0.65), 1 - Math.exp(-8 * dt));
    } else if (p.loose) {
      p.vx += (G.windX * 1.3) * dt; p.vy += -40 * dt; p.vx *= Math.exp(-0.5 * dt); p.vy *= Math.exp(-0.5 * dt);
      p.kx += p.vx * dt; p.ky += p.vy * dt; p.ang += p.spin * dt;
      if (p.kx < -200 || p.kx > W + 200 || p.ky < -200) p.loose = false;
    }
    // tail chain
    if (p.alive || p.loose) {
      const c = Math.cos(p.ang), s = Math.sin(p.ang);
      p.tail[0].x = p.kx - s * 30; p.tail[0].y = p.ky + c * 30;
      for (let k = 1; k < p.tail.length; k++) {
        const t = p.tail[k], pr = p.tail[k - 1];
        t.x -= G.windX * 0.25 * dt * (k / 4) - Math.sin(G.time * 6 + k * 0.7 + p.i) * 18 * dt; t.y += 50 * dt;
        const ddx = t.x - pr.x, ddy = t.y - pr.y, dd = Math.hypot(ddx, ddy) || 1;
        t.x = pr.x + ddx / dd * 9; t.y = pr.y + ddy / dd * 9;
      }
    }
  }
  if (!live) return;

  // string crossings = cutting
  const al = G.players.filter(p => p.alive);
  for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
    const A = al[i], B = al[j];
    const X = segX(A.anchor, { x: A.kx, y: A.ky }, B.anchor, { x: B.kx, y: B.ky });
    if (!X) continue;
    const pa = cutPow(A), pb = cutPow(B);
    A.cutting = B.cutting = 0.1;
    if (Math.random() < 0.6) burst(X.x, X.y, 2, ['#fff', '#ffe27a', pa > pb ? A.col.c : B.col.c], 220, 'spark', 0.4);
    if (A.tugT > 0 || B.tugT > 0) shake(3);
    AudioFX.sfx.scrape();
    damage(B, pa * dt, 'cut', A.i);
    if (A.alive) damage(A, pb * dt, 'cut', B.i);
  }
  // kite bumps
  for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
    const A = al[i], B = al[j], dx = B.kx - A.kx, dy = B.ky - A.ky, d = Math.hypot(dx, dy);
    if (d < 42 && d > 0.01) {
      const nx = dx / d, ny = dy / d, push = (42 - d) / 2;
      A.kx -= nx * push; A.ky -= ny * push; B.kx += nx * push; B.ky += ny * push;
      const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
      if (rel < 0) { A.vx += rel * nx; A.vy += rel * ny; B.vx -= rel * nx; B.vy -= rel * ny; if (rel < -120) { AudioFX.sfx.bump(); burst((A.kx + B.kx) / 2, (A.ky + B.ky) / 2, 6, '#fff', 150, 'puff', 0.4); } }
    }
  }
  // birds
  if (Math.random() < st.birds * M * dt * (G.sudden ? 1.5 : 1)) spawnFlock();
  for (const b of G.birds) {
    b.x += b.vx * dt; b.y += (Math.sin(G.time * 3 + b.ph) * 26 + (b.hit ? -170 : 0)) * dt;
    if (b.hit) continue;
    for (const p of al) {
      if (!p.alive) continue;
      if (Math.hypot(b.x - p.kx, b.y - p.ky) < 28) {
        b.hit = true; b.vx *= 1.7;
        p.vx += b.vx * 0.9; p.vy -= 120; p.stats.birds++;
        burst(b.x, b.y, 12, ['#fff', '#ccc', '#999'], 180, 'feather', 1.4);
        AudioFX.sfx.bird(); shake(6); say(p.kx, p.ky - 40, 'BIRD!', '#fff', 26, 0.9);
        damage(p, 12, 'bird');
        break;
      }
    }
  }
  G.birds = G.birds.filter(b => b.x > -260 && b.x < W + 260 && b.y > -80);
  // pickups
  G.pickT -= dt;
  if (G.pickT <= 0 && G.picks.length < 3) {
    G.pickT = rand(6, 10) / Math.sqrt(M);
    const types = Object.keys(PICKS);
    G.picks.push({ type: types[(Math.random() * types.length) | 0], x: rand(160, W - 160), y: rand(150, 360), t: 0, life: 13 });
  }
  for (const k of G.picks) {
    k.t += dt; k.x += G.windX * 0.08 * dt;
    for (const p of al) if (p.alive && Math.hypot(k.x - p.kx, k.y + Math.sin(k.t * 2) * 10 - p.ky) < 40) {
      k.t = 99; p.stats.picks++; AudioFX.sfx.pickup();
      burst(k.x, k.y, 24, [PICKS[k.type].col, '#fff'], 260, 'spark', 0.7);
      say(p.kx, p.ky - 46, PICKS[k.type].label, PICKS[k.type].col, 28, 1.3);
      if (k.type === 'glass') p.glassT = 9;
      if (k.type === 'spool') p.hp = Math.min(100, p.hp + 40);
      if (k.type === 'feather') p.featherT = 8;
      if (k.type === 'shield') p.shieldT = 9;
      break;
    }
  }
  G.picks = G.picks.filter(k => k.t < k.life);
  // lightning
  if (st.bolt && Math.random() < st.bolt * M * dt && G.bolts.length < 3) {
    const tgt = al[(Math.random() * al.length) | 0];
    G.bolts.push({ x: clamp((tgt ? tgt.kx : rand(100, W - 100)) + rand(-90, 90), 60, W - 60), warn: Math.max(0.9, 1.5 - G.round * 0.05), strike: 0, pts: null });
    AudioFX.sfx.zap();
  }
  for (const bo of G.bolts) {
    if (bo.warn > 0) {
      bo.warn -= dt;
      if (bo.warn <= 0) {
        bo.strike = 0.45; const ground = skyY(bo.x);
        bo.pts = []; let x = bo.x; for (let y = 0; y <= ground; y += 30) { bo.pts.push({ x, y }); x = bo.x + rand(-26, 26); }
        G.flash = 0.3; shake(18); AudioFX.sfx.thunder();
        burst(bo.x, ground, 30, ['#fff', '#cfe8ff', '#ffe27a'], 300, 'spark', 0.7);
        for (const p of al) if (p.alive && Math.abs(p.kx - bo.x) < 60) { damage(p, 34, 'bolt'); say(p.kx, p.ky - 40, 'ZAP!', '#ffe27a', 34, 1); }
      }
    } else bo.strike -= dt;
  }
  G.bolts = G.bolts.filter(bo => bo.warn > 0 || bo.strike > 0);
  // sudden gale frays every string
  if (G.sudden) for (const p of al) if (p.alive) damage(p, (2.2 + G.round * 0.3) * dt, 'gale');
}
function spawnFlock() {
  const dir = Math.random() < 0.5 ? 1 : -1, n = 3 + ((Math.random() * 4) | 0), y = rand(130, 430);
  const sp = rand(140, 220) * (1 + G.round * 0.04);
  for (let k = 0; k < n; k++) {
    const row = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
    G.birds.push({ x: dir > 0 ? -40 - Math.abs(row) * 30 : W + 40 + Math.abs(row) * 30, y: y + row * 20, vx: dir * sp, ph: rand(0, 6), hit: false });
  }
}

function update(dt) {
  G.time += dt;
  updateAmbient(dt);
  if (G.screen === 'intro') {
    G.introT -= dt;
    const c = Math.ceil(G.introT);
    if (G.introT < 3 && c < G.lastCount && c > 0) { G.lastCount = c; AudioFX.sfx.count(); }
    updateWorld(dt, false);
    if (G.introT <= 0) { G.screen = 'play'; AudioFX.sfx.go(); say(W / 2, 330, 'FLY!', '#fff', 96, 0.9); }
  } else if (G.screen === 'play') {
    updateWorld(dt, true);
    const al = G.players.filter(p => p.alive);
    G.ff = G.hadHumans && !al.some(p => p.human) && al.length > 1;
    if (al.length <= 1) endRound(al[0]);
  } else if (G.screen === 'roundEnd') {
    updateWorld(dt, false);
    G.endT -= dt; if (G.endT <= 0) afterRound();
  } else if (G.screen === 'matchEnd') {
    G.matchT += dt;
  } else {
    G.windX = lerp(G.windX, 40 + Math.sin(G.time * 0.3) * 30, 0.02);
  }
}

// Headless fast simulation for tests: all-CPU matches, returns a summary.
function simulate(seconds) {
  G.seats = [null, null, null, null]; G.opts.fill = true; startMatch();
  const dt = 1 / 60, out = { matches: 0, rounds: 0, winners: [], maxRoundT: 0, stages: {} };
  let r0 = G.roundsPlayed;
  for (let i = 0; i < seconds * 60; i++) {
    if (G.screen === 'play') out.maxRoundT = Math.max(out.maxRoundT, G.roundT);
    out.stages[G.stage.name] = 1;
    update(dt);
    if (G.screen === 'matchEnd') { out.matches++; out.winners.push(pname(G.matchWinner)); startMatch(); }
  }
  out.rounds = G.roundsPlayed - r0;
  for (const p of G.players) if (!isFinite(p.kx) || !isFinite(p.ky)) throw new Error('NaN kite position');
  return out;
}
