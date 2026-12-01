/* RC RUSH – Tastatur-Eingabe für 2 Spieler */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['input'] = 3;
  const down = new Set();
  const pressed = new Set();

  const BINDINGS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], reset: ['KeyR'], cam: ['KeyC'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Enter', 'NumpadEnter'], reset: ['ShiftRight', 'Backspace'], cam: ['ControlRight', 'Numpad0', 'Period'] }
  ];
  RC.BINDINGS = BINDINGS;
  const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace', 'NumpadEnter']);

  global.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (RC.inputCapture && BLOCK.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  }, { passive: false });
  global.addEventListener('keyup', e => { down.delete(e.code); });
  global.addEventListener('blur', () => { down.clear(); });

  const any = (codes) => codes.some(c => down.has(c));
  const anyPressed = (codes) => codes.some(c => pressed.has(c));

  RC.Input = {
    read(p, out) {
      const b = BINDINGS[p];
      out = out || {};
      out.throttle = (any(b.up) ? 1 : 0) - (any(b.down) ? 1 : 0);
      out.steer = (any(b.right) ? 1 : 0) - (any(b.left) ? 1 : 0);
      return out;
    },
    jumpPressed(p) { return anyPressed(BINDINGS[p].jump); },
    resetPressed(p) { return anyPressed(BINDINGS[p].reset); },
    camPressed(p) { return anyPressed(BINDINGS[p].cam); },
    wasPressed(code) { return pressed.has(code); },
    endFrame() { pressed.clear(); },
    isDown(code) { return down.has(code); }
  };
})(window);
