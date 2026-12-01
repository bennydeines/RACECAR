/* RC RUSH – Rundenzählung, Ghost-Aufzeichnung, Bestzeiten (reines JS) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

  // ---------------------------------------------------------------------------
  // Rundenzähler mit Sektoren (verhindert Abkürzungen / Rückwärts-Tricks)
  // ---------------------------------------------------------------------------
  class LapTracker {
    constructor(track, sectors) {
      this.T = track;
      this.S = sectors || 12;
      this.reset();
    }
    reset() {
      this.started = false;
      this.prevIdx = -1;
      this.visited = new Array(this.S).fill(false);
      this.lapStart = 0;
      this.lapDist = 0;
      this.maxDist = 0;
    }
    sector(idx) { return Math.min(this.S - 1, Math.floor(idx / this.T.N * this.S)); }
    // gibt 'start' | 'lap' | 'invalid' | null zurück
    update(idx, time) {
      const N = this.T.N;
      let ev = null;
      if (this.prevIdx >= 0) {
        const fwdCross = this.prevIdx > N * 0.75 && idx < N * 0.25;
        const backCross = this.prevIdx < N * 0.25 && idx > N * 0.75;
        if (fwdCross) {
          if (!this.started) {
            this.started = true; ev = 'start';
          } else {
            let ok = true;
            for (let s = 1; s < this.S - 1; s++) if (!this.visited[s]) { ok = false; break; }
            ev = ok ? 'lap' : 'invalid';
          }
          if (ev !== 'invalid') {
            this.lapStart = time;
            this.visited.fill(false);
            this.maxDist = 0;
          }
        } else if (backCross) {
          this.visited.fill(false);
        }
      }
      if (this.started) {
        this.visited[this.sector(idx)] = true;
        const d = idx * this.T.step;
        // nur plausible Fortschritte (kein Sprung über Start/Ziel)
        if (d > this.maxDist && d - this.maxDist < 120) this.maxDist = d;
        this.lapDist = this.maxDist;
      }
      this.prevIdx = idx;
      return ev;
    }
  }
  RC.LapTracker = LapTracker;

  // ---------------------------------------------------------------------------
  // Ghost: Aufzeichnung und Wiedergabe
  // Frame = [t, x, y, z, heading, pitch, roll, dist]
  // ---------------------------------------------------------------------------
  const STRIDE = 8;
  RC.GHOST_STRIDE = STRIDE;
  RC.GHOST_HZ = 30;

  class GhostRecorder {
    constructor() { this.frames = []; this.nextT = 0; }
    start() { this.frames = []; this.nextT = 0; }
    add(t, car, dist) {
      if (t < this.nextT) return;
      this.nextT = t + 1 / RC.GHOST_HZ;
      const r = v => Math.round(v * 100) / 100;
      this.frames.push(r(t), r(car.x), r(car.y), r(car.z), Math.round(car.heading * 1000) / 1000,
        Math.round(car.pitch * 1000) / 1000, Math.round(car.roll * 1000) / 1000, r(dist));
    }
  }
  RC.GhostRecorder = GhostRecorder;

  class GhostPlayer {
    constructor(data) {
      this.f = data.frames;
      this.time = data.time;
      this.n = Math.floor(this.f.length / STRIDE);
      this.pose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, done: false };
    }
    sample(t) {
      const f = this.f, n = this.n, p = this.pose;
      if (n < 2) { p.done = true; return p; }
      if (t >= f[(n - 1) * STRIDE]) {
        const o = (n - 1) * STRIDE;
        p.x = f[o + 1]; p.y = f[o + 2]; p.z = f[o + 3]; p.heading = f[o + 4]; p.pitch = f[o + 5]; p.roll = f[o + 6];
        p.done = true; return p;
      }
      // binäre Suche
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f[m * STRIDE] <= t) lo = m; else hi = m; }
      const a = lo * STRIDE, b = hi * STRIDE;
      const u = Math.max(0, Math.min(1, (t - f[a]) / Math.max(1e-6, f[b] - f[a])));
      p.x = f[a + 1] + (f[b + 1] - f[a + 1]) * u;
      p.y = f[a + 2] + (f[b + 2] - f[a + 2]) * u;
      p.z = f[a + 3] + (f[b + 3] - f[a + 3]) * u;
      let dh = f[b + 4] - f[a + 4];
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      p.heading = f[a + 4] + dh * u;
      p.pitch = f[a + 5] + (f[b + 5] - f[a + 5]) * u;
      p.roll = f[a + 6] + (f[b + 6] - f[a + 6]) * u;
      p.done = false;
      return p;
    }
    // Zeit, zu der der Ghost die Distanz dist erreicht hat
    timeAtDist(dist) {
      const f = this.f, n = this.n;
      if (n < 2) return null;
      if (dist <= f[7]) return f[0];
      if (dist >= f[(n - 1) * STRIDE + 7]) return null;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f[m * STRIDE + 7] <= dist) lo = m; else hi = m; }
      const a = lo * STRIDE, b = hi * STRIDE;
      const u = (dist - f[a + 7]) / Math.max(1e-6, f[b + 7] - f[a + 7]);
      return f[a] + (f[b] - f[a]) * u;
    }
  }
  RC.GhostPlayer = GhostPlayer;

  // ---------------------------------------------------------------------------
  // Speicher (localStorage) – Bestenliste Top 10 + Ghost der Bestzeit
  // ---------------------------------------------------------------------------
  const PREFIX = 'rcrush_v1_';
  const mem = {};
  function load(trackId) {
    try {
      const s = global.localStorage && global.localStorage.getItem(PREFIX + trackId);
      if (s) return JSON.parse(s);
    } catch (e) { /* ignorieren */ }
    return mem[trackId] || { top: [], ghost: null };
  }
  function save(trackId, data) {
    mem[trackId] = data;
    try { global.localStorage && global.localStorage.setItem(PREFIX + trackId, JSON.stringify(data)); }
    catch (e) {
      // Speicher voll? Ghost weglassen
      try { global.localStorage.setItem(PREFIX + trackId, JSON.stringify({ top: data.top, ghost: null })); } catch (e2) { /* egal */ }
    }
  }
  RC.Records = {
    get: load,
    best(trackId) { const d = load(trackId); return d.top.length ? d.top[0].t : null; },
    // trägt Rundenzeit ein; gibt {rank, newBest} zurück
    submit(trackId, time, name, color, frames) {
      const d = load(trackId);
      const entry = { t: Math.round(time * 1000) / 1000, name: name, date: new Date().toISOString().slice(0, 10) };
      d.top.push(entry);
      d.top.sort((a, b) => a.t - b.t);
      d.top = d.top.slice(0, 10);
      const rank = d.top.indexOf(entry);
      const newBest = rank === 0;
      if (newBest && frames && frames.length > RC.GHOST_STRIDE * 2) {
        d.ghost = { time: entry.t, frames: frames, color: color, name: name };
      }
      save(trackId, d);
      return { rank: rank, newBest: newBest };
    },
    clear(trackId) { save(trackId, { top: [], ghost: null }); }
  };

  RC.formatTime = function (t) {
    if (t === null || t === undefined || !isFinite(t)) return '--:--.---';
    const neg = t < 0; t = Math.abs(t);
    const m = Math.floor(t / 60), s = t - m * 60;
    const str = m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
    return (neg ? '-' : '') + str;
  };
  RC.formatDelta = function (d) {
    if (d === null || !isFinite(d)) return '';
    return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2);
  };
})(typeof window !== 'undefined' ? window : globalThis);
