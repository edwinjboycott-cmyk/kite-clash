// Kite Clash drawing: everything is canvas shapes, no image files.
'use strict';
const cv = document.getElementById('c'), cx = cv.getContext('2d');
function fit() { const s = Math.min(innerWidth / W, innerHeight / H); cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px'; }
addEventListener('resize', fit); fit();
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function text(s, x, y, size, col, align, stroke) {
  cx.font = 'bold ' + size + 'px ' + FONT; cx.textAlign = align || 'center'; cx.textBaseline = 'middle';
  if (stroke !== false) { cx.lineWidth = Math.max(3, size / 7); cx.strokeStyle = 'rgba(10,14,40,0.85)'; cx.lineJoin = 'round'; cx.strokeText(s, x, y); }
  cx.fillStyle = col || '#fff'; cx.fillText(s, x, y);
}
function rrect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function panel(x, y, w, h, alpha) { rrect(x, y, w, h, 18); cx.fillStyle = 'rgba(12,18,48,' + (alpha == null ? 0.78 : alpha) + ')'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = 'rgba(255,255,255,0.25)'; cx.stroke(); }

function drawSky(st) {
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, st.top); g.addColorStop(1, st.bot);
  cx.fillStyle = g; cx.fillRect(-40, -40, W + 80, H + 80);
  // sun or moon
  const sx = st.night ? 1040 : 980, sy = st.night ? 150 : 170;
  const gl = cx.createRadialGradient(sx, sy, 10, sx, sy, 160); gl.addColorStop(0, st.sun); gl.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gl; cx.globalAlpha = 0.5; cx.fillRect(sx - 170, sy - 170, 340, 340); cx.globalAlpha = 1;
  cx.beginPath(); cx.arc(sx, sy, 46, 0, 7); cx.fillStyle = st.sun; cx.fill();
  if (st.night) { cx.beginPath(); cx.arc(sx + 18, sy - 10, 40, 0, 7); cx.fillStyle = st.top; cx.fill();
    const r = rng(7); cx.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const tw = 0.5 + 0.5 * Math.sin(G.time * 2 + i); cx.globalAlpha = 0.3 + 0.6 * tw; cx.fillRect(r() * W, r() * 380, 2, 2); } cx.globalAlpha = 1; }
  // clouds
  for (const c of G.clouds) {
    cx.save(); cx.translate(c.x, c.y); cx.scale(c.s, c.s * 0.8);
    cx.fillStyle = st.night ? 'rgba(80,90,140,0.45)' : 'rgba(255,255,255,0.8)';
    cx.beginPath(); cx.arc(0, 0, 36, 0, 7); cx.arc(40, -12, 44, 0, 7); cx.arc(84, 2, 34, 0, 7); cx.arc(42, 16, 36, 0, 7); cx.fill();
    cx.restore();
  }
}
function drawCityFar(st) {
  const c = G.city; if (!c) return;
  cx.fillStyle = st.far;
  for (const q of c.far) {
    cx.fillRect(q.x, H - q.h, q.w, q.h);
    if (q.seed % 3 === 0) { cx.fillRect(q.x + q.w / 2 - 2, H - q.h - 30, 4, 30); }
  }
  if (st.night) { const r = rng(99); cx.fillStyle = st.win; cx.globalAlpha = 0.35;
    for (const q of c.far) for (let y = H - q.h + 12; y < H - 60; y += 22) for (let x = q.x + 6; x < q.x + q.w - 8; x += 14) if (r() < 0.25) cx.fillRect(x, y, 5, 8);
    cx.globalAlpha = 1; }
}
function drawCityNear(st) {
  const c = G.city; if (!c) return;
  for (const q of c.b) {
    const top = H - q.h, r = rng(q.seed);
    cx.fillStyle = st.near; cx.fillRect(q.x, top, q.w, q.h);
    cx.fillStyle = 'rgba(255,255,255,0.08)'; cx.fillRect(q.x, top, q.w, 6);
    cx.fillStyle = 'rgba(0,0,0,0.18)'; cx.fillRect(q.x + q.w - 8, top, 8, q.h);
    // windows
    for (let y = top + 22; y < H - 20; y += 30) for (let x = q.x + 10; x < q.x + q.w - 18; x += 22) {
      const lit = r() < (st.night ? 0.45 : 0.15);
      cx.fillStyle = lit ? st.win : 'rgba(0,0,0,0.25)'; cx.fillRect(x, y, 12, 16);
    }
    // roof extras
    cx.fillStyle = st.near;
    if (q.roof === 1) { cx.fillRect(q.x + 14, top - 14, 4, 14); cx.fillRect(q.x + 40, top - 14, 4, 14); cx.fillRect(q.x + 8, top - 44, 42, 32); cx.beginPath(); cx.moveTo(q.x + 6, top - 44); cx.lineTo(q.x + 29, top - 60); cx.lineTo(q.x + 52, top - 44); cx.fill(); }
    if (q.roof === 2) { cx.fillRect(q.x + q.w / 2 - 2, top - 60, 4, 60); cx.fillRect(q.x + q.w / 2 - 12, top - 40, 24, 3);
      cx.fillStyle = (Math.sin(G.time * 4 + q.x) > 0) ? '#ff4040' : '#601010'; cx.beginPath(); cx.arc(q.x + q.w / 2, top - 62, 4, 0, 7); cx.fill(); }
    if (q.roof === 3) { cx.fillRect(q.x + q.w - 40, top - 18, 28, 18); cx.fillRect(q.x + 10, top - 10, 18, 10); }
    if (q.roof === 4) { cx.fillRect(q.x + 8, top - 8, q.w - 16, 8); }
  }
}
function drawHandler(p) {
  const a = p.anchor, x = a.x, y = a.roof;
  const sad = !p.alive;
  cx.fillStyle = '#20243a';
  cx.fillRect(x - 7, y - 16, 5, 16); cx.fillRect(x + 2, y - 16, 5, 16);  // legs
  cx.fillStyle = p.col.c; rrect(x - 10, y - 38, 20, 24, 5); cx.fill();      // shirt
  cx.fillStyle = '#f1c9a5'; cx.beginPath(); cx.arc(x, y - 47, 9, 0, 7); cx.fill();
  cx.fillStyle = p.col.d; cx.fillRect(x - 10, y - 57, 20, 6);                // cap
  cx.strokeStyle = '#f1c9a5'; cx.lineWidth = 4; cx.lineCap = 'round';
  cx.beginPath();
  if (sad) { cx.moveTo(x - 8, y - 34); cx.lineTo(x - 12, y - 20); cx.moveTo(x + 8, y - 34); cx.lineTo(x + 12, y - 20); }
  else { cx.moveTo(x - 8, y - 34); cx.lineTo(a.x, a.y); cx.moveTo(x + 8, y - 34); cx.lineTo(a.x, a.y); }
  cx.stroke();
  // seat label
  text(p.human ? 'P' + (p.i + 1) : 'CPU', x, y - 72, 18, p.col.l);
}
function drawString(p) {
  const a = p.anchor;
  if (!p.alive) {   // snapped stub hanging from the handler
    cx.strokeStyle = p.col.l; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(a.x, a.y);
    cx.quadraticCurveTo(a.x + 20, a.y + 10, a.x + 30 + Math.sin(G.time * 3) * 6, a.y + 40); cx.stroke(); return;
  }
  const mx = (a.x + p.kx) / 2, my = (a.y + p.ky) / 2;
  const sag = (1 - p.taut) * 90;
  const qx = mx + G.windX * 0.06 * (1 - p.taut + 0.2), qy = my + sag;
  let col = p.col.l, w = 2.6;
  if (p.glassT > 0) { col = (Math.floor(G.time * 12) % 2) ? '#7ff6ff' : '#ffffff'; w = 3.4; }
  if (p.hp < 35 && Math.floor(G.time * 8) % 2) col = '#ff5050';
  cx.strokeStyle = 'rgba(0,0,0,0.35)'; cx.lineWidth = w + 2.5;
  cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(qx, qy, p.kx, p.ky); cx.stroke();
  cx.strokeStyle = col; cx.lineWidth = w;
  cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(qx, qy, p.kx, p.ky); cx.stroke();
  if (p.tugT > 0) { cx.strokeStyle = 'rgba(255,255,255,' + (p.tugT * 2) + ')'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(qx, qy, p.kx, p.ky); cx.stroke(); }
}
function drawKite(x, y, ang, col, scale, flash, deco, tail) {
  if (tail) {
    cx.strokeStyle = col.l; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(tail[0].x, tail[0].y);
    for (const t of tail) cx.lineTo(t.x, t.y); cx.stroke();
    for (let k = 2; k < tail.length; k += 3) { const t = tail[k]; cx.fillStyle = k % 2 ? col.c : col.l;
      cx.beginPath(); cx.moveTo(t.x - 7, t.y - 4); cx.lineTo(t.x + 7, t.y + 4); cx.lineTo(t.x + 7, t.y - 4); cx.lineTo(t.x - 7, t.y + 4); cx.closePath(); cx.fill(); }
  }
  cx.save(); cx.translate(x, y); cx.rotate(ang); cx.scale(scale || 1, scale || 1);
  cx.beginPath(); cx.moveTo(0, -32); cx.lineTo(24, -7); cx.lineTo(0, 32); cx.lineTo(-24, -7); cx.closePath();
  cx.fillStyle = col.c; cx.fill();
  cx.beginPath(); cx.moveTo(0, -32); cx.lineTo(24, -7); cx.lineTo(0, 32); cx.closePath(); cx.fillStyle = 'rgba(0,0,0,0.22)'; cx.fill();
  cx.fillStyle = col.l;
  if (deco === 0) { cx.beginPath(); cx.arc(0, -5, 8, 0, 7); cx.fill(); }
  else if (deco === 1) { cx.beginPath(); cx.moveTo(-12, -7); cx.lineTo(0, -22); cx.lineTo(12, -7); cx.lineTo(0, 8); cx.closePath(); cx.fill(); }
  else if (deco === 2) { cx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = k * Math.PI / 5 - Math.PI / 2; cx.lineTo(Math.cos(a) * r, -5 + Math.sin(a) * r); } cx.closePath(); cx.fill(); }
  else { cx.fillRect(-14, -12, 28, 5); cx.fillRect(-10, 0, 20, 5); }
  cx.strokeStyle = 'rgba(40,30,20,0.8)'; cx.lineWidth = 2;
  cx.beginPath(); cx.moveTo(0, -32); cx.lineTo(0, 32); cx.moveTo(-24, -7); cx.lineTo(24, -7); cx.stroke();
  cx.beginPath(); cx.moveTo(0, -32); cx.lineTo(24, -7); cx.lineTo(0, 32); cx.lineTo(-24, -7); cx.closePath();
  cx.strokeStyle = '#fff'; cx.lineWidth = 2.5; cx.stroke();
  if (flash > 0) { cx.fillStyle = 'rgba(255,255,255,' + Math.min(0.8, flash * 3) + ')'; cx.fill(); }
  cx.restore();
}
function drawPlayerKite(p) {
  if (!p.alive && !p.loose) return;
  if (p.loose) {  // broken string trailing behind a lost kite
    cx.strokeStyle = p.col.l; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(p.kx, p.ky);
    for (let k = 1; k <= 8; k++) cx.lineTo(p.kx - G.windX * 0.12 * k + Math.sin(G.time * 5 + k) * 6, p.ky + k * 14); cx.stroke();
  }
  if (p.shieldT > 0) { cx.beginPath(); cx.arc(p.kx, p.ky, 44 + Math.sin(G.time * 6) * 3, 0, 7); cx.fillStyle = 'rgba(180,140,255,0.22)'; cx.fill(); cx.strokeStyle = 'rgba(200,170,255,' + (p.shieldT < 2 && Math.floor(G.time * 8) % 2 ? 0.2 : 0.8) + ')'; cx.lineWidth = 3; cx.stroke(); }
  if (p.featherT > 0 && p.alive) { cx.fillStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 3; k++) cx.fillRect(p.kx - p.vx * 0.05 * (k + 1) - 2, p.ky - p.vy * 0.05 * (k + 1) - 2, 4, 4); }
  drawKite(p.kx, p.ky, p.ang, p.col, 1, p.hitFlash, p.i, p.tail);
  if (p.alive && p.human && p.tugCd > 0) { cx.beginPath(); cx.arc(p.kx, p.ky, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.tugCd / 1.3)); cx.strokeStyle = 'rgba(255,255,255,0.55)'; cx.lineWidth = 3; cx.stroke(); }
  if (p.alive && p.cutting > 0) { cx.beginPath(); cx.arc(p.kx, p.ky, 40, 0, 7); cx.strokeStyle = 'rgba(255,230,120,0.6)'; cx.lineWidth = 2; cx.stroke(); }
  if (p.alive && Math.hypot(p.kx - p.anchor.x, p.ky - p.anchor.y) > 110) text(p.human ? 'P' + (p.i + 1) : '' + (p.i + 1), p.kx, p.ky - 46, 20, p.col.l);
}
function drawBird(b) {
  const f = Math.sin(G.time * 14 + b.ph) * 10;
  cx.save(); cx.translate(b.x, b.y); cx.scale(Math.sign(b.vx) || 1, 1);
  cx.fillStyle = G.stage.night ? '#cfd6ff' : '#2c2f3e';
  cx.beginPath(); cx.ellipse(0, 0, 13, 7, 0, 0, 7); cx.fill();
  cx.beginPath(); cx.arc(11, -4, 5, 0, 7); cx.fill();
  cx.fillStyle = '#ffb030'; cx.beginPath(); cx.moveTo(15, -5); cx.lineTo(22, -3); cx.lineTo(15, -1); cx.fill();
  cx.strokeStyle = G.stage.night ? '#cfd6ff' : '#2c2f3e'; cx.lineWidth = 4; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(-2, -2); cx.quadraticCurveTo(-8, -10 - f, -18, -6 - f * 1.4); cx.stroke();
  cx.restore();
}
function drawPick(k) {
  const y = k.y + Math.sin(k.t * 2) * 10, P = PICKS[k.type];
  const blink = k.life - k.t < 3 && Math.floor(k.t * 8) % 2;
  if (blink) return;
  cx.save(); cx.translate(k.x, y);
  const gl = cx.createRadialGradient(0, 0, 4, 0, 0, 40); gl.addColorStop(0, P.col); gl.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gl; cx.globalAlpha = 0.5; cx.fillRect(-40, -40, 80, 80); cx.globalAlpha = 1;
  cx.beginPath(); cx.arc(0, 0, 22, 0, 7); cx.fillStyle = 'rgba(20,25,60,0.85)'; cx.fill(); cx.strokeStyle = P.col; cx.lineWidth = 3; cx.stroke();
  cx.fillStyle = P.col; cx.strokeStyle = P.col;
  if (k.type === 'glass') { cx.rotate(k.t); cx.beginPath(); cx.moveTo(0, -13); cx.lineTo(9, 0); cx.lineTo(0, 13); cx.lineTo(-9, 0); cx.closePath(); cx.fill(); }
  else if (k.type === 'spool') { cx.fillRect(-10, -12, 20, 4); cx.fillRect(-10, 8, 20, 4); cx.fillStyle = '#ff8a5c'; cx.fillRect(-7, -8, 14, 16); }
  else if (k.type === 'feather') { cx.rotate(-0.6); cx.beginPath(); cx.ellipse(0, 0, 5, 14, 0, 0, 7); cx.fill(); cx.strokeStyle = '#888'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(0, -14); cx.lineTo(0, 16); cx.stroke(); }
  else { cx.beginPath(); cx.arc(0, 0, 12, 0, 7); cx.globalAlpha = 0.5; cx.fill(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(-4, -4, 3, 0, 7); cx.fillStyle = '#fff'; cx.fill(); }
  cx.restore();
}
function drawParts() {
  for (const q of G.parts) {
    const a = clamp(q.life / q.max, 0, 1); cx.globalAlpha = a; cx.fillStyle = q.col;
    if (q.kind === 'confetti') { cx.save(); cx.translate(q.x, q.y); cx.rotate(q.rot); cx.fillRect(-q.size, -q.size / 2, q.size * 2, q.size); cx.restore(); }
    else if (q.kind === 'feather') { cx.save(); cx.translate(q.x, q.y); cx.rotate(q.rot); cx.beginPath(); cx.ellipse(0, 0, 2.5, 7, 0, 0, 7); cx.fill(); cx.restore(); }
    else if (q.kind === 'puff') { cx.beginPath(); cx.arc(q.x, q.y, q.size * (2.5 - a), 0, 7); cx.fill(); }
    else cx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
  }
  cx.globalAlpha = 1;
}
function drawWeather(st) {
  // wind streaks
  const wa = clamp(Math.abs(G.windX) / 300, 0.1, 0.7);
  cx.strokeStyle = st.night ? 'rgba(200,210,255,' + wa * 0.6 + ')' : 'rgba(255,255,255,' + wa + ')'; cx.lineWidth = 2;
  cx.beginPath();
  const dir = Math.sign(G.windX) || 1;
  for (const s of G.streaks) { const l = s.l * (0.4 + wa); cx.moveTo(s.x, s.y); cx.lineTo(s.x - dir * l, s.y); }
  cx.stroke();
  if (st.rain) { cx.strokeStyle = 'rgba(170,190,255,0.35)'; cx.lineWidth = 1.5; cx.beginPath(); const r = rng(5);
    for (let i = 0; i < 140; i++) { const x = (r() * (W + 200) + G.time * (G.windX * 0.8)) % (W + 200) - 100, y = (r() * H + G.time * 700) % H; cx.moveTo(x, y); cx.lineTo(x + G.windX * 0.04, y + 18); } cx.stroke(); }
}
function drawBolts() {
  for (const bo of G.bolts) {
    if (bo.warn > 0) {
      const a = 0.15 + 0.15 * Math.sin(G.time * 25);
      cx.fillStyle = 'rgba(255,60,60,' + a + ')'; cx.fillRect(bo.x - 60, 70, 120, skyY(bo.x) - 70);
      text('⚡', bo.x, 120, 44, '#ffe27a');
    } else if (bo.pts) {
      cx.strokeStyle = 'rgba(255,255,255,' + clamp(bo.strike * 3, 0, 1) + ')'; cx.lineWidth = 6; cx.shadowColor = '#9fd0ff'; cx.shadowBlur = 20;
      cx.beginPath(); bo.pts.forEach((q, i) => i ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y)); cx.stroke(); cx.shadowBlur = 0;
    }
  }
}
function drawGustWarn() {
  const q = G.gust; if (!q) return;
  if (q.warn > 0 && Math.floor(G.time * 6) % 2) {
    const x = q.dir > 0 ? 70 : W - 70;
    text(q.dir > 0 ? 'GUST ➜' : '⬅ GUST', x + (q.dir > 0 ? 50 : -50), 330, 36, '#fff');
  }
}
function drawHUD() {
  const n = G.players.length, pw = 290, gap = 13, x0 = (W - (n * pw + (n - 1) * gap)) / 2;
  G.players.forEach((p, k) => {
    const x = x0 + k * (pw + gap), y = 10;
    rrect(x, y, pw, 62, 14); cx.fillStyle = p.alive ? 'rgba(12,18,48,0.72)' : 'rgba(40,40,50,0.6)'; cx.fill();
    cx.lineWidth = 3; cx.strokeStyle = p.col.c; cx.stroke();
    cx.save(); cx.globalAlpha = p.alive ? 1 : 0.4; drawKite(x + 30, y + 31, 0, p.col, 0.7, 0, p.i); cx.restore();
    text(p.human ? 'P' + (p.i + 1) : 'CPU ' + (p.i + 1), x + 62, y + 20, 22, p.col.l, 'left');
    const sp = Math.min(24, 130 / G.opts.rounds);
    for (let s = 0; s < G.opts.rounds; s++) text(s < p.wins ? '★' : '☆', x + pw - 18 - (G.opts.rounds - 1 - s) * sp, y + 20, sp < 24 ? 20 : 24, s < p.wins ? '#ffd23f' : 'rgba(255,255,255,0.4)', 'center', false);
    rrect(x + 62, y + 38, pw - 76, 14, 7); cx.fillStyle = 'rgba(0,0,0,0.5)'; cx.fill();
    if (p.alive) { const f = clamp(p.hp / 100, 0, 1); rrect(x + 62, y + 38, Math.max(14, (pw - 76) * f), 14, 7);
      cx.fillStyle = f > 0.5 ? '#5fe08a' : f > 0.25 ? '#ffcf3f' : '#ff4d5e'; cx.fill(); }
    else text(G.screen === 'roundEnd' && G.roundWinner === p ? '' : 'CUT', x + 62 + (pw - 76) / 2, y + 45, 18, '#ff8a8a');
    let ix = x + pw - 26; const icons = [[p.glassT, '#7ff6ff'], [p.featherT, '#fff'], [p.shieldT, '#b48cff']];
    for (const [t, c] of icons) if (t > 0) { cx.fillStyle = c; cx.beginPath(); cx.arc(ix, y + 45, 6, 0, 7); cx.fill(); ix -= 0; }
  });
  // round info
  const secs = Math.max(0, Math.ceil(G.sdT - G.roundT));
  const info = G.sudden ? 'SUDDEN GALE' : 'Round ' + (G.round + 1) + ' · ' + G.stage.name + ' · gale in ' + secs + 's';
  text(info, W / 2, 92, 20, G.sudden ? '#ff8a8a' : '#fff');
  // wind gauge
  const wx = G.windX, len = clamp(Math.abs(wx) / 3, 8, 110), d = Math.sign(wx) || 1;
  text('WIND', 60, 92, 18, '#fff');
  cx.strokeStyle = '#fff'; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(110, 92); cx.lineTo(110 + d * len, 92); cx.stroke();
  cx.beginPath(); cx.moveTo(110 + d * (len + 10), 92); cx.lineTo(110 + d * len, 84); cx.lineTo(110 + d * len, 100); cx.closePath(); cx.fillStyle = '#fff'; cx.fill();
  if (G.ff) text('CPUs finishing the round  ▶▶', W / 2, H - 30, 26, '#fff');
}

function drawWorld() {
  const st = G.stage;
  cx.save();
  if (G.shake > 0) cx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  drawSky(st); drawCityFar(st); drawWeather(st); drawBolts();
  for (const b of G.birds) drawBird(b);
  for (const k of G.picks) drawPick(k);
  for (const p of G.players) drawString(p);
  drawCityNear(st);
  for (const p of G.players) drawHandler(p);
  for (const p of G.players) drawPlayerKite(p);
  drawParts();
  for (const t of G.texts) { const a = clamp((t.life - t.t) / 0.4, 0, 1), s = t.size * (t.t < 0.15 ? 0.6 + t.t * 2.7 : 1); cx.globalAlpha = a; text(t.text, clamp(t.x, 180, W - 180), t.y - t.t * 30, s, t.col); }
  cx.globalAlpha = 1;
  drawGustWarn();
  cx.restore();
  if (G.flash > 0) { cx.fillStyle = 'rgba(255,255,255,' + clamp(G.flash * 2, 0, 0.7) + ')'; cx.fillRect(0, 0, W, H); }
}
