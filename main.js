// Kite Clash screens, menus, player input and the main loop.
'use strict';
G.city = buildCity(0);
const TITLE_ITEMS = () => ['PLAY', 'HOW TO PLAY', 'CPU LEVEL: ' + CPU_LEVELS[G.opts.cpu], 'CPU FILL: ' + (G.opts.fill ? 'ON' : 'OFF'), 'ROUNDS TO WIN: ' + G.opts.rounds];
const PAUSE_ITEMS = ['RESUME', 'RESTART MATCH', 'QUIT TO TITLE'];
const END_ITEMS = ['REMATCH', 'TITLE SCREEN'];
const DEMO = [0, 1, 2, 3].map(i => ({ i, col: PCOL[i], tail: Array.from({ length: 12 }, () => ({ x: 0, y: 0 })), x: 0, y: 0 }));

function anyPressed(k) { return Input.DEV.some(d => Input.pressed(d, k)); }
function menuNav(n, cur) {
  let m = cur;
  for (const d of Input.DEV) { const v = Input.navY(d); if (v) { m = (m + v + n) % n; AudioFX.sfx.blip(); } }
  return m;
}
function goTitle() { G.screen = 'title'; G.paused = false; G.seats = [null, null, null, null]; G.stage = STAGES[0]; G.city = buildCity(0); G.players = []; G.birds = []; G.picks = []; G.bolts = []; G.gust = null; G.texts = []; }
function joinDev(d) {
  if (G.seats.some(s => s && s.dev === d)) return false;
  const k = G.seats.indexOf(null); if (k < 0) return false;
  G.seats[k] = { dev: d, ready: false }; AudioFX.sfx.join(k); return true;
}

function handleInput() {
  const S = G.screen;
  if (S === 'title') {
    const items = TITLE_ITEMS();
    G.menu = menuNav(items.length, G.menu);
    for (const d of Input.DEV) {
      const hx = Input.navX(d);
      if (Input.pressed(d, 'act') || Input.pressed(d, 'start') && d !== 'kb1' || hx) {
        const dir = hx || 1;
        if (G.menu === 0 && !hx) { G.screen = 'lobby'; G.seats = [null, null, null, null]; G.lobbyT = -1; joinDev(d); AudioFX.sfx.select(); return; }
        if (G.menu === 1 && !hx) { G.screen = 'howto'; AudioFX.sfx.select(); return; }
        if (G.menu === 2) { G.opts.cpu = (G.opts.cpu + dir + 3) % 3; AudioFX.sfx.blip(); }
        if (G.menu === 3) { G.opts.fill = !G.opts.fill; AudioFX.sfx.blip(); }
        if (G.menu === 4) { const R = [2, 3, 5, 7]; G.opts.rounds = R[(R.indexOf(G.opts.rounds) + dir + R.length) % R.length]; AudioFX.sfx.blip(); }
        return;
      }
    }
  } else if (S === 'howto') {
    if (anyPressed('act') || anyPressed('back') || anyPressed('start')) { G.screen = 'title'; AudioFX.sfx.select(); }
  } else if (S === 'lobby') {
    for (const d of Input.DEV) {
      const seat = G.seats.find(s => s && s.dev === d);
      if (Input.pressed(d, 'act')) { if (!seat) joinDev(d); else { seat.ready = !seat.ready; AudioFX.sfx.select(); } }
      if (Input.pressed(d, 'back')) {
        if (seat) { G.seats[G.seats.indexOf(seat)] = null; AudioFX.sfx.leave(); }
        else if (!G.seats.some(Boolean)) { goTitle(); return; }
      }
      if (Input.pressed(d, 'start') && seat && d !== 'kb1') { G.seats.forEach(s => s && (s.ready = true)); }
    }
    const joined = G.seats.filter(Boolean);
    if (joined.length && joined.every(s => s.ready)) { if (G.lobbyT < 0) G.lobbyT = 1.2; }
    else G.lobbyT = -1;
  } else if (S === 'intro' || S === 'play' || S === 'roundEnd') {
    if (G.paused) {
      G.pauseMenu = menuNav(PAUSE_ITEMS.length, G.pauseMenu);
      if (anyPressed('start')) { G.paused = false; return; }
      if (anyPressed('act')) {
        AudioFX.sfx.select();
        if (G.pauseMenu === 0) G.paused = false;
        else if (G.pauseMenu === 1) { G.paused = false; startMatch(); }
        else goTitle();
      }
      return;
    }
    if (anyPressed('start')) { G.paused = true; G.pauseMenu = 0; AudioFX.sfx.blip(); return; }
    for (const p of G.players) if (p.human) {
      const s = Input.get(p.dev); p.ix = s.x; p.iy = s.y;
      if (Input.pressed(p.dev, 'act')) tug(p);
    }
  } else if (S === 'matchEnd') {
    if (G.matchT < 1.5) return;
    G.endMenu = menuNav(END_ITEMS.length, G.endMenu);
    if (anyPressed('act')) { AudioFX.sfx.select(); if (G.endMenu === 0) startMatch(); else goTitle(); }
    else if (anyPressed('back')) goTitle();
  }
}

// ---------- screen drawing ----------
function drawDemoKites() {
  DEMO.forEach((k, n) => {
    const t = G.time * 0.6 + n * 1.7;
    const nx = 200 + n * 290 + Math.sin(t) * 110, ny = 250 + Math.sin(t * 1.3 + n) * 70;
    const ang = Math.cos(t) * 0.4;
    const a = G.city.anchors[n];
    k.x = nx; k.y = ny;
    k.tail[0].x = nx - Math.sin(ang) * 30; k.tail[0].y = ny + Math.cos(ang) * 30;
    for (let j = 1; j < k.tail.length; j++) { const q = k.tail[j], pr = k.tail[j - 1]; q.x -= 0.4 - Math.sin(G.time * 6 + j) * 0.3; q.y += 0.8; const dx = q.x - pr.x, dy = q.y - pr.y, d = Math.hypot(dx, dy) || 1; q.x = pr.x + dx / d * 9; q.y = pr.y + dy / d * 9; }
    cx.strokeStyle = k.col.l; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo((a.x + nx) / 2, (a.y + ny) / 2 + 40, nx, ny); cx.stroke();
    drawKite(nx, ny, ang, k.col, 1, 0, n, k.tail);
  });
}
function drawBackdrop() {
  drawSky(G.stage); drawCityFar(G.stage); drawWeather(G.stage);
}
function drawTitle() {
  drawBackdrop(); drawDemoKites(); drawCityNear(G.stage);
  const hoverY = Math.sin(G.time * 2) * 6;
  text('KITE CLASH', W / 2, 120 + hoverY, 104, '#fff');
  text('Cross strings. Cut kites. Rule the rooftop sky.', W / 2, 192, 28, '#ffe9a8');
  panel(W / 2 - 260, 236, 520, 300);
  TITLE_ITEMS().forEach((s, i) => {
    const sel = i === G.menu, y = 280 + i * 54;
    if (sel) { rrect(W / 2 - 240, y - 24, 480, 48, 12); cx.fillStyle = 'rgba(255,207,63,0.25)'; cx.fill(); }
    text((sel && i > 1 ? '◀  ' : '') + s + (sel && i > 1 ? '  ▶' : ''), W / 2, y, sel ? 36 : 30, sel ? '#ffd23f' : '#fff');
  });
  text('Stick / WASD / arrows to choose   ·   A / Space / Enter to pick', W / 2, 580, 22, '#fff');
  text('2-4 players · CPUs fill empty seats', W / 2, 615, 22, '#cfe8ff');
}
function drawHowto() {
  drawBackdrop(); drawCityNear(G.stage);
  panel(70, 40, W - 140, H - 80, 0.86);
  text('HOW TO PLAY', W / 2, 90, 56, '#ffd23f');
  const L = [
    ['STEER', 'Left stick / D-pad · P1: W A S D · P2: arrow keys'],
    ['TUG!', 'A button · P1: Space · P2: Enter — a burst that makes your string bite hard'],
    ['CUT', 'Swing your kite so your string CROSSES a rival string. Faster string wins.'],
    ['', 'Tug right as the strings cross to slice their string meter fast.'],
    ['DANGER', 'Roofs, birds and lightning fray your string. Gusts shove everyone.'],
    ['GOODIES', 'Glass string = cuts x2 · Spool = repair · Feather = speed · Bubble = shield'],
    ['WIN', 'Last kite flying wins the round. First to the target stars wins the match.'],
    ['PAUSE', 'Esc / Start (P2 keyboard: P)'],
  ];
  L.forEach(([a, b], i) => { const y = 170 + i * 52; if (a) text(a, 250, y, 30, '#ffd23f', 'right'); text(b, 280, y, 24, '#fff', 'left'); });
  // little diagram of a cut
  const t = G.time;
  const ax = 960, ay = 640;
  text('Press any button to go back', W / 2, H - 70, 26, '#cfe8ff');
  void ax; void ay; void t;
}
function drawLobby() {
  drawBackdrop(); drawCityNear(G.stage);
  text('JOIN THE SKY', W / 2, 80, 64, '#fff');
  text('Press A / Space / Enter to join · press again when READY · B / Esc / Backspace to leave', W / 2, 140, 22, '#ffe9a8');
  for (let i = 0; i < 4; i++) {
    const x = 60 + i * 300, y = 190, s = G.seats[i], col = PCOL[i];
    panel(x, y, 260, 340, 0.8);
    cx.lineWidth = 4; cx.strokeStyle = col.c; rrect(x, y, 260, 340, 18); cx.stroke();
    const tl = DEMO[i].tail; for (let j = 0; j < tl.length; j++) { tl[j].x = x + 130 + Math.sin(G.time * 3 + j * 0.6) * j * 1.5; tl[j].y = y + 140 + j * 8; }
    drawKite(x + 130, y + 110 + Math.sin(G.time * 2 + i) * 6, Math.sin(G.time + i) * 0.15, col, 1.6, 0, i, tl);
    text(s ? 'P' + (i + 1) : 'CPU', x + 130, y + 240, 40, col.l);
    text(s ? Input.LABEL[s.dev] : (G.opts.fill || G.seats.filter(Boolean).length < 2 ? CPU_LEVELS[G.opts.cpu] + ' CPU' : 'EMPTY'), x + 130, y + 282, 20, '#fff');
    if (s) text(s.ready ? 'READY!' : 'press again', x + 130, y + 318, 26, s.ready ? '#5fe08a' : '#ffd23f');
  }
  if (G.lobbyT >= 0) text('Launching in ' + Math.ceil(G.lobbyT) + '...', W / 2, 590, 40, '#5fe08a');
  else text('Pad: Start = everyone ready', W / 2, 590, 22, '#cfe8ff');
}
function drawIntro() {
  if (G.introT > 3) {
    const a = clamp((3.4 - G.introT) * 4, 0, 1); cx.globalAlpha = a;
    panel(W / 2 - 360, 230, 720, 200);
    text('ROUND ' + (G.round + 1), W / 2, 285, 50, '#ffd23f');
    text(G.stage.name, W / 2, 345, 60, '#fff');
    text(G.stage.sub, W / 2, 400, 24, '#cfe8ff');
    cx.globalAlpha = 1;
  } else {
    const c = Math.ceil(G.introT), f = G.introT - Math.floor(G.introT);
    text(String(c), W / 2, 340, 120 + f * 60, '#fff');
    text(G.stage.name, W / 2, 440, 30, '#ffe9a8');
  }
}
function drawRoundEnd() {
  const w = G.roundWinner;
  panel(W / 2 - 330, 420, 660, 120, 0.7);
  text(w && w.wins >= G.opts.rounds ? 'That wins the match!' : 'Next round coming up…', W / 2, 455, 26, '#cfe8ff');
  const line = G.players.map(p => (p.human ? 'P' : 'CPU ') + (p.i + 1) + ' ' + '★'.repeat(p.wins)).join('   ');
  text(line, W / 2, 500, 24, '#fff');
  void w;
}
function drawMatchEnd() {
  drawWorld();
  cx.fillStyle = 'rgba(8,10,30,0.6)'; cx.fillRect(0, 0, W, H);
  const w = G.matchWinner, humans = G.players.filter(p => p.human);
  panel(140, 40, W - 280, H - 80, 0.88);
  drawKite(W / 2, 140 + Math.sin(G.time * 3) * 8, Math.sin(G.time * 2) * 0.2, w.col, 1.6, 0, w.i);
  text(pname(w) + ' WINS THE MATCH!', W / 2, 235, 56, w.col.c);
  let sub = 'Champion of the rooftop sky!';
  if (humans.length && !w.human) sub = humans.length === 1 ? 'You lose this time. The CPUs rule the sky!' : 'The CPUs took it. Team up next time!';
  if (w.human && humans.length === 1) sub = 'YOU WIN! Nobody cuts your string!';
  text(sub, W / 2, 285, 28, '#ffe9a8');
  const cols = [300, 560, 700, 830, 960];
  ['PLAYER', 'ROUNDS', 'CUTS', 'BIRDS', 'GOODIES'].forEach((h, i) => text(h, cols[i], 340, 22, '#cfe8ff'));
  const sorted = G.players.slice().sort((a, b) => b.wins - a.wins || b.stats.cuts - a.stats.cuts);
  sorted.forEach((p, r) => {
    const y = 380 + r * 42;
    text((r + 1) + '. ' + pname(p), cols[0], y, 28, p.col.c);
    [p.wins, p.stats.cuts, p.stats.birds, p.stats.picks].forEach((v, i) => text(String(v), cols[i + 1], y, 28, '#fff'));
  });
  if (G.matchT > 1.5) END_ITEMS.forEach((s, i) => { const sel = i === G.endMenu; text((sel ? '▶ ' : '') + s, W / 2 - 160 + i * 320, 590, sel ? 36 : 28, sel ? '#ffd23f' : '#fff'); });
}
function drawPause() {
  cx.fillStyle = 'rgba(8,10,30,0.55)'; cx.fillRect(0, 0, W, H);
  panel(W / 2 - 240, 200, 480, 320);
  text('PAUSED', W / 2, 260, 60, '#fff');
  PAUSE_ITEMS.forEach((s, i) => { const sel = i === G.pauseMenu; text((sel ? '▶ ' : '') + s, W / 2, 340 + i * 56, sel ? 36 : 30, sel ? '#ffd23f' : '#fff'); });
}

function render() {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  const S = G.screen;
  if (S === 'title') drawTitle();
  else if (S === 'howto') drawHowto();
  else if (S === 'lobby') drawLobby();
  else if (S === 'matchEnd') drawMatchEnd();
  else {
    drawWorld(); drawHUD();
    if (S === 'intro') drawIntro();
    if (S === 'roundEnd') drawRoundEnd();
    if (G.paused) drawPause();
  }
}

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  try {
    Input.poll(); handleInput();
    if (G.screen === 'lobby' && G.lobbyT >= 0) { G.lobbyT -= dt; if (G.lobbyT < 0) { G.lobbyT = -1; startMatch(); } }
    if (!G.paused) { const n = G.ff ? 3 : 1; for (let k = 0; k < n; k++) update(dt); }
    render();
    const inGame = !['title', 'howto', 'lobby'].includes(G.screen);
    AudioFX.music(!G.paused, inGame ? G.stage.tempo : 104, inGame ? 0.09 : 0.13);
  } catch (e) { console.error(e); throw e; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for automated tests.
window.KC = {
  G, STAGES, startMatch, startRound, simulate, update, goTitle,
  state: () => ({ screen: G.screen, round: G.round, stage: G.stage.name, paused: G.paused,
    players: G.players.map(p => ({ name: pname(p), alive: p.alive, hp: Math.round(p.hp), wins: p.wins, cuts: p.stats.cuts })) }),
};
