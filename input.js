// Kite Clash input: keyboard (P1 WASD+Space, P2 arrows+Enter, Esc pause) and up to 4 gamepads.
'use strict';
const Input = (() => {
  const keys = {};
  const BLOCK = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab', 'Backspace'];
  addEventListener('keydown', e => { keys[e.code] = true; if (BLOCK.includes(e.code)) e.preventDefault(); AudioFX.init(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('mousedown', () => AudioFX.init());
  const DEV = ['kb1', 'kb2', 'pad0', 'pad1', 'pad2', 'pad3'];
  const LABEL = { kb1: 'WASD + SPACE', kb2: 'ARROWS + ENTER', pad0: 'PAD 1', pad1: 'PAD 2', pad2: 'PAD 3', pad3: 'PAD 4' };
  let cur = {}, prev = {};
  function read(dev) {
    const s = { x: 0, y: 0, act: false, back: false, start: false, connected: true };
    if (dev === 'kb1') {
      s.x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); s.y = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
      s.act = !!keys.Space; s.start = !!keys.Escape; s.back = !!keys.Escape;
    } else if (dev === 'kb2') {
      s.x = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); s.y = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
      s.act = !!(keys.Enter || keys.NumpadEnter); s.back = !!keys.Backspace; s.start = !!keys.KeyP;
    } else {
      let pads = [];
      try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { pads = []; }
      const p = pads && pads[+dev[3]];
      if (!p || !p.connected) { s.connected = false; return s; }
      let x = p.axes[0] || 0, y = p.axes[1] || 0;
      if (Math.hypot(x, y) < 0.22) { x = 0; y = 0; }
      const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
      if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
      s.x = x; s.y = y;
      s.act = b(0) || b(2) || b(5) || b(7); s.back = b(1); s.start = b(9);
      if (s.act || s.start) AudioFX.init();
    }
    const m = Math.hypot(s.x, s.y); if (m > 1) { s.x /= m; s.y /= m; }
    return s;
  }
  function poll() { prev = cur; cur = {}; for (const d of DEV) cur[d] = read(d); }
  const get = d => cur[d] || { x: 0, y: 0 };
  const pressed = (d, k) => !!(cur[d] && cur[d][k] && !(prev[d] && prev[d][k]));
  const dirOf = v => v > 0.55 ? 1 : v < -0.55 ? -1 : 0;
  function navY(d) { const c = cur[d], p = prev[d]; if (!c || !p) return 0; const a = dirOf(c.y); return a !== dirOf(p.y) ? a : 0; }
  function navX(d) { const c = cur[d], p = prev[d]; if (!c || !p) return 0; const a = dirOf(c.x); return a !== dirOf(p.x) ? a : 0; }
  return { DEV, LABEL, poll, get, pressed, navX, navY, keys };
})();
