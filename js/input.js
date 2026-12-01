/* RC RUSH – Tastatur-Eingabe für 2 Spieler */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

  const down = new Set();
  const pressed = new Set(); // Flanken seit letztem Abholen

  const BINDINGS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], reset: ['KeyR'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Enter', 'NumpadEnter'], reset: ['ShiftRight', 'Backspace'] }
  ];
  RC.BINDINGS = BINDINGS;

  const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace', 'NumpadEnter']);

  global.addEventListener('keydown', e => {
    // In Eingabefeldern nichts abfangen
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
    // Steuerzustand für Spieler p (0 oder 1)
    read(p, out) {
      const b = BINDINGS[p];
      out = out || {};
      out.throttle = (any(b.up) ? 1 : 0) - (any(b.down) ? 1 : 0);
      out.steer = (any(b.right) ? 1 : 0) - (any(b.left) ? 1 : 0);
      out.jumpHeld = any(b.jump);
      return out;
    },
    jumpPressed(p) { return anyPressed(BINDINGS[p].jump); },
    resetPressed(p) { return anyPressed(BINDINGS[p].reset); },
    wasPressed(code) { return pressed.has(code); },
    endFrame() { pressed.clear(); },
    isDown(code) { return down.has(code); }
  };
})(window);
