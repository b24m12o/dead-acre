/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The frame rate test, part 1: runs before the game's code. The game is the real one, unchanged; what it gets from the
// browser is wrapped here, so the test can play it to a chosen moment without drawing, and time the frames after that.
// - Saves: storage is a pretend one that lives in memory, so nothing you saved in the game can be read or changed.
// - The clock, the dice and the frame calls: held and stepped while a night is played ahead, real while it is measured.
// - Sounds are made but not started while playing ahead (a minute of them would all go off at once).
// - The mouse, the keys and a gamepad are ignored while the test runs, and so is the window losing focus.
(() => {
  const F = (window.FPS = {
    now: performance.now.bind(performance),
    raf: window.requestAnimationFrame.bind(window),
    sim: null, // the stepped clock, in ms, while playing ahead
    off: 0, // how far that has put the game's clock ahead of the real one
    hold: false, // the game's frames are kept back
    held: [],
    tap: null, // what each of its frames is run through while measuring
    running: false,
    hid: false, // the tab was hidden on the way
  });
  const store = () => {
    const m = new Map();
    return {
      getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
      setItem: (k, v) => void m.set(String(k), String(v)),
      removeItem: k => void m.delete(String(k)),
      clear: () => m.clear(),
      key: i => [...m.keys()][i] ?? null,
      get length() {
        return m.size;
      },
    };
  };
  for (const k of ['localStorage', 'sessionStorage']) {
    const s = store();
    Object.defineProperty(window, k, { value: s, configurable: true });
    if (window[k] !== s) throw new Error('storage could not be set aside'); // (then the game's code never runs)
  }
  if (window.IDBFactory) IDBFactory.prototype.deleteDatabase = () => ({});
  performance.now = () => F.sim ?? F.now() + F.off;
  window.requestAnimationFrame = cb =>
    F.raf(ts => {
      if (F.hold) F.held.push(cb);
      else if (F.tap) F.tap(cb, ts);
      else cb(ts);
    });
  const started = new WeakSet();
  for (const C of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
    const p = C && C.prototype;
    if (!p) continue;
    for (const k of ['start', 'stop']) {
      if (!Object.prototype.hasOwnProperty.call(p, k)) continue;
      const f = p[k];
      p[k] = function (...a) {
        if (k === 'start') {
          if (F.sim !== null) return;
          started.add(this);
        } else if (!started.has(this)) return;
        return f.apply(this, a);
      };
    }
  }
  navigator.getGamepads = () => [];
  const mute = e => {
    if (F.running && !(e.target && e.target.closest && e.target.closest('#fps'))) e.stopImmediatePropagation();
  };
  for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove'])
    window.addEventListener(t, mute, true);
  for (const t of ['wheel', 'contextmenu', 'blur']) window.addEventListener(t, mute, true);
  document.addEventListener(
    'visibilitychange',
    e => {
      F.hid = F.hid || document.hidden; // (told here, as nothing after this hears of it)
      mute(e);
    },
    true
  );
})();
