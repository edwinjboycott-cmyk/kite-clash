// Kite Clash headless test (muted Chrome, fake gamepads): screenshots of every screen, a real
// keyboard + gamepad join, each stage in play, pause, round end, match end, plus a fast all-CPU
// simulation of many matches. Exits 1 on any page error or failed check.
// Usage: PWCORE=<dir>/node_modules/playwright-core node test/shots.js . /tmp/kite-clash-shots
const { chromium } = require(process.env.PWCORE || 'playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const out = process.argv[3] || '/tmp/kite-clash-shots';
fs.mkdirSync(out, { recursive: true });
const fails = [];
const check = (ok, msg) => { if (!ok) { fails.push(msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };
const srv = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(b); });
}).listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const mk = i => ({ index: i, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    window.__pads = [mk(0), mk(1)];
    navigator.getGamepads = () => window.__pads;
  });
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForTimeout(800);
  const shot = n => p.screenshot({ path: path.join(out, n + '.png') });
  const st = () => p.evaluate(() => KC.state());
  const pad = async (i, btn) => { await p.evaluate(([i, btn]) => { window.__pads[i].buttons[btn].pressed = true; }, [i, btn]); await p.waitForTimeout(90);
    await p.evaluate(([i, btn]) => { window.__pads[i].buttons[btn].pressed = false; }, [i, btn]); await p.waitForTimeout(90); };
  const key = async k => { await p.keyboard.down(k); await p.waitForTimeout(90); await p.keyboard.up(k); await p.waitForTimeout(90); };

  await shot('01-title');
  check((await st()).screen === 'title', 'starts on title');
  await key('KeyS'); await key('Space');            // HOW TO PLAY
  check((await st()).screen === 'howto', 'how-to opens from keyboard');
  await shot('02-howto');
  await key('Space');
  await key('KeyW');
  await pad(0, 13); await pad(0, 13); await pad(0, 15); // CPU level -> HARD via pad
  await pad(0, 12); await pad(0, 12);                   // back to PLAY
  await shot('03-title-options');
  await key('Space');                                    // P1 keyboard -> lobby + joined
  check((await st()).screen === 'lobby', 'lobby opens');
  await key('Enter');                                    // P2 keyboard joins
  await pad(0, 0);                                       // pad 1 joins
  await shot('04-lobby-joined');
  await key('Space'); await key('Enter'); await pad(0, 0); // all ready
  await p.waitForTimeout(300);
  await shot('05-lobby-ready');
  await p.waitForTimeout(1400);
  let s = await st();
  check(s.screen === 'intro', 'match starts after all ready (got ' + s.screen + ')');
  check(s.players.length === 4 && s.players.filter(x => x.name.startsWith('P')).length === 3, '3 humans + 1 CPU seated');
  await p.waitForTimeout(600);
  await shot('06-intro');
  await p.waitForTimeout(3000);
  // fly P1 with keyboard and P3 (pad) with the stick, tug a few times
  await p.keyboard.down('KeyD'); await p.evaluate(() => { window.__pads[0].axes[0] = -0.9; window.__pads[0].axes[1] = -0.5; });
  for (let k = 0; k < 4; k++) { await key('Space'); await pad(0, 0); await p.waitForTimeout(300); }
  await p.keyboard.up('KeyD');
  await shot('07-play-humans');
  s = await st();
  check(s.screen === 'play' || s.screen === 'roundEnd', 'in play after countdown (got ' + s.screen + ')');
  await key('Escape');
  check((await st()).paused, 'Esc pauses');
  await shot('08-paused');
  await pad(0, 9);
  check(!(await st()).paused, 'pad Start resumes');

  // every stage with 4 CPUs
  for (let k = 0; k < 5; k++) {
    await p.evaluate(k => { const G = KC.G; G.forceStage = k; G.opts.rounds = 9; for (const q of G.players) { q.human = false; q.cpuLvl = 'HARD'; } G.hadHumans = false; KC.startRound(); }, k);
    await p.waitForTimeout(3600 + 7000);
    const name = (await st()).stage.replace(/\s+/g, '-').toLowerCase();
    await shot('1' + k + '-stage-' + name);
  }
  // round end + match end
  await p.evaluate(() => { const G = KC.G; G.forceStage = null; G.opts.rounds = 3; G.players[0].human = true; G.players[0].wins = 2; G.players[0].alive = true; G.players[0].hp = 100; G.hadHumans = true;
    G.screen = 'play'; for (const q of G.players.slice(1)) { q.alive = false; q.loose = true; } });
  await p.waitForTimeout(700);
  check((await st()).screen === 'roundEnd', 'round ends when one kite is left');
  await shot('20-round-end');
  await p.waitForTimeout(4600);
  check((await st()).screen === 'matchEnd', 'match ends at target stars');
  await p.waitForTimeout(1600);
  await shot('21-match-end');
  await key('Space');
  check((await st()).screen === 'intro', 'rematch starts');
  // lose screen: CPU wins vs one human
  await p.evaluate(() => { const G = KC.G; G.players.forEach(q => q.human = q.i === 0); G.players[2].wins = 2; G.players[2].alive = true; G.players[2].hp = 100; G.screen = 'play';
    for (const q of G.players) if (q.i !== 2) { q.alive = false; q.loose = true; } });
  await p.waitForTimeout(6900);
  await shot('22-match-lost');

  // fast simulation: 30 minutes of all-CPU play
  const sim = await p.evaluate(() => { try { return KC.simulate(1800); } catch (e) { return { error: String(e) }; } });
  console.log('sim', JSON.stringify(sim));
  check(!sim.error, 'simulation ran without errors');
  check(sim.matches >= 3, 'simulation finished several matches (' + sim.matches + ')');
  check(sim.maxRoundT < 160, 'rounds always end (longest ' + Math.round(sim.maxRoundT) + 's)');
  check(Object.keys(sim.stages || {}).length === 5, 'all 5 stages appeared');
  await p.evaluate(() => KC.goTitle());
  await p.waitForTimeout(300);
  check(errs.length === 0, 'no page errors: ' + errs.slice(0, 5).join(' | '));
  await b.close(); srv.close();
  console.log(fails.length ? 'RESULT: FAIL (' + fails.length + ')' : 'RESULT: PASS');
  process.exit(fails.length ? 1 : 0);
});
