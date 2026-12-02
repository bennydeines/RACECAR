/* RC RUSH – Eingabe: Tastatur (2 Spieler) + Gamepads (Xbox/PlayStation, Standard-Mapping) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['input'] = 4;
  const down = new Set();
  const pressed = new Set();

  const BINDINGS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space', 'GP0_A'], reset: ['KeyR', 'GP0_BACK'], cam: ['KeyC', 'GP0_Y'], item: ['KeyE', 'ShiftLeft', 'GP0_B', 'GP0_X', 'GP0_RB'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Enter', 'NumpadEnter', 'GP1_A'], reset: ['ShiftRight', 'Backspace', 'GP1_BACK'], cam: ['Period', 'Numpad0', 'GP1_Y'], item: ['ControlRight', 'Slash', 'Minus', 'NumpadAdd', 'GP1_B', 'GP1_X', 'GP1_RB'] }
  ];
  RC.BINDINGS = BINDINGS;
  const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace', 'NumpadEnter', 'Slash']);

  global.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (RC.inputCapture && BLOCK.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  }, { passive: false });
  global.addEventListener('keyup', e => { down.delete(e.code); });
  global.addEventListener('blur', () => { down.clear(); });

  // ---- Gamepads ----
  const PAD_BTN = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 5: 'RB', 8: 'BACK', 9: 'START' };
  const analog = [{ steer: 0, gas: 0, brake: 0, on: false }, { steer: 0, gas: 0, brake: 0, on: false }];
  const padPrev = {};
  let players = 1;
  function poll() {
    for (const a of analog) { a.on = false; a.steer = 0; a.gas = 0; a.brake = 0; }
    const nav = global.navigator;
    if (!nav || !nav.getGamepads) return;
    let pads;
    try { pads = nav.getGamepads(); } catch (e) { return; }
    if (!pads) return;
    let slot = 0;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const p = players === 1 ? 0 : Math.min(1, slot);
      slot++;
      const a = analog[p];
      const btn = k => gp.buttons[k] ? gp.buttons[k] : null;
      let sx = gp.axes[0] || 0;
      sx = Math.abs(sx) < 0.15 ? 0 : (sx - Math.sign(sx) * 0.15) / 0.85;
      if (btn(14) && btn(14).pressed) sx = -1;
      if (btn(15) && btn(15).pressed) sx = 1;
      if (Math.abs(sx) > Math.abs(a.steer)) a.steer = sx;
      a.gas = Math.max(a.gas, btn(7) ? btn(7).value : 0, btn(12) && btn(12).pressed ? 1 : 0);
      a.brake = Math.max(a.brake, btn(6) ? btn(6).value : 0, btn(13) && btn(13).pressed ? 1 : 0);
      a.on = true;
      const prev = padPrev[i] || {};
      const now = {};
      for (const bi in PAD_BTN) {
        const b = gp.buttons[bi];
        const isDown = !!(b && b.pressed);
        const code = 'GP' + p + '_' + PAD_BTN[bi];
        now[bi] = isDown;
        if (isDown) { if (!prev[bi]) pressed.add(code); down.add(code); }
        else if (prev[bi]) down.delete(code);
      }
      padPrev[i] = now;
    }
  }

  const any = (codes) => codes.some(c => down.has(c));
  const anyPressed = (codes) => codes.some(c => pressed.has(c));

  RC.Input = {
    setPlayers(n) { players = n; },
    poll,
    read(p, out) {
      const b = BINDINGS[p];
      out = out || {};
      let thr = (any(b.up) ? 1 : 0) - (any(b.down) ? 1 : 0);
      let st = (any(b.right) ? 1 : 0) - (any(b.left) ? 1 : 0);
      const a = analog[p];
      if (a.on) {
        if (st === 0) st = a.steer;
        if (thr === 0) thr = a.gas - a.brake;
      }
      out.throttle = thr;
      out.steer = st;
      return out;
    },
    padConnected(p) { return analog[p].on; },
    jumpPressed(p) { return anyPressed(BINDINGS[p].jump); },
    resetPressed(p) { return anyPressed(BINDINGS[p].reset); },
    camPressed(p) { return anyPressed(BINDINGS[p].cam); },
    itemPressed(p) { return anyPressed(BINDINGS[p].item); },
    pausePressed() { return pressed.has('Escape') || pressed.has('KeyP') || pressed.has('GP0_START') || pressed.has('GP1_START'); },
    wasPressed(code) { return pressed.has(code); },
    clearPressed() { pressed.clear(); },
    endFrame() { pressed.clear(); },
    isDown(code) { return down.has(code); }
  };
})(window);
