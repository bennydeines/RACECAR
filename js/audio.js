/* RC RUSH – Sound komplett synthetisch (WebAudio, keine Dateien nötig) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['audio'] = 4;
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = global.localStorage.getItem('rcrush_muted') === '1'; } catch (e) { /* */ }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  class Engine {
    constructor(pan) {
      this.ok = !!ctx;
      if (!this.ok) return;
      this.out = ctx.createGain(); this.out.gain.value = 0;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const dest = panner || master;
      if (panner) { panner.pan.value = pan || 0; panner.connect(master); }
      this.out.connect(dest);
      this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 1200; this.filter.Q.value = 4;
      this.filter.connect(this.out);
      this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
      this.o2 = ctx.createOscillator(); this.o2.type = 'square';
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      this.o1.connect(this.filter); this.o2.connect(g2); g2.connect(this.filter);
      this.o1.start(); this.o2.start();
      this.skid = ctx.createBufferSource(); this.skid.buffer = noiseBuf; this.skid.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4;
      this.skidGain = ctx.createGain(); this.skidGain.gain.value = 0;
      this.skid.connect(bp); bp.connect(this.skidGain); this.skidGain.connect(dest);
      this.skid.start();
      this.wind = ctx.createBufferSource(); this.wind.buffer = noiseBuf; this.wind.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.wind.connect(lp); lp.connect(this.windGain); this.windGain.connect(dest);
      this.wind.start();
      this.last = { f: 0, g: 0, sk: 0, w: 0 };
    }
    update(speed, throttle, slip, grounded, onRoad, boost) {
      if (!this.ok) return;
      const t = ctx.currentTime, L = this.last;
      const s = Math.min(1.4, Math.abs(speed) / 31);
      const f = 70 + s * 260 + (throttle !== 0 ? 25 : 0) + (grounded ? 0 : 60 * Math.abs(throttle)) + (boost ? 40 : 0);
      // nur bei spürbarer Änderung neu planen (spart Audio-Events)
      if (Math.abs(f - L.f) > 2) {
        L.f = f;
        this.o1.frequency.setTargetAtTime(f, t, 0.05);
        this.o2.frequency.setTargetAtTime(f * 2.01, t, 0.05);
        this.filter.frequency.setTargetAtTime(500 + s * 2500 + (throttle > 0 ? 600 : 0), t, 0.08);
      }
      const g = 0.05 + s * 0.11 + (throttle !== 0 ? 0.04 : 0);
      if (Math.abs(g - L.g) > 0.004) { L.g = g; this.out.gain.setTargetAtTime(g, t, 0.08); }
      const sk = grounded ? Math.max(0, Math.min(1, (slip - 2.5) / 6)) * (onRoad ? 0.22 : 0.07) : 0;
      if (Math.abs(sk - L.sk) > 0.005) { L.sk = sk; this.skidGain.gain.setTargetAtTime(sk, t, 0.05); }
      const w = (grounded ? 0 : 0.12 * s) + (boost ? 0.1 : 0);
      if (Math.abs(w - L.w) > 0.005) { L.w = w; this.windGain.gain.setTargetAtTime(w, t, 0.1); }
    }
    silence() {
      if (!this.ok) return;
      const t = ctx.currentTime;
      this.last = { f: 0, g: 0, sk: 0, w: 0 };
      this.out.gain.setTargetAtTime(0, t, 0.05); this.skidGain.gain.setTargetAtTime(0, t, 0.05); this.windGain.gain.setTargetAtTime(0, t, 0.05);
    }
    stop() {
      if (!this.ok) return;
      try { this.o1.stop(); this.o2.stop(); this.skid.stop(); this.wind.stop(); this.out.disconnect(); this.skidGain.disconnect(); this.windGain.disconnect(); } catch (e) { /* */ }
      this.ok = false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, freq, vol, type, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq || 600, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  RC.Audio = {
    init, Engine,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { global.localStorage.setItem('rcrush_muted', muted ? '1' : '0'); } catch (e) { /* */ }
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    beep(high) { tone(high ? 880 : 440, high ? 0.5 : 0.18, 'square', 0.15); },
    lap() { tone(660, 0.12, 'triangle', 0.2); tone(990, 0.25, 'triangle', 0.2, null, 0.11); },
    best() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, null, i * 0.09)); },
    medal() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, null, i * 0.07)); },
    jump() { tone(300, 0.18, 'sine', 0.18, 700); },
    land(hard) { noise(hard ? 0.35 : 0.18, hard ? 400 : 700, hard ? 0.5 : 0.3); },
    crash() { noise(0.3, 900, 0.45); tone(120, 0.2, 'sawtooth', 0.15, 60); },
    scrape() { noise(0.15, 3000, 0.12, 'bandpass'); },
    boost() { tone(220, 0.45, 'sawtooth', 0.12, 880); noise(0.4, 1500, 0.15); },
    drift(lvl) { tone(lvl > 1 ? 660 : 520, 0.25, 'sawtooth', 0.1, lvl > 1 ? 1320 : 1040); },
    perfect() { tone(880, 0.1, 'triangle', 0.16); tone(1320, 0.18, 'triangle', 0.16, null, 0.08); },
    cone() { tone(500, 0.08, 'triangle', 0.15, 250); },
    click() { tone(1200, 0.05, 'square', 0.06); },
    pickup() { [660, 880, 1100].forEach((f, i) => tone(f, 0.08, 'square', 0.08, null, i * 0.05)); },
    tick() { tone(1500 + Math.random() * 400, 0.03, 'square', 0.04); },
    ready() { tone(990, 0.12, 'triangle', 0.15); tone(1480, 0.18, 'triangle', 0.15, null, 0.08); },
    rocket() { noise(0.6, 600, 0.3, 'bandpass', 2500); tone(180, 0.5, 'sawtooth', 0.08, 420); },
    explode() { noise(0.7, 1200, 0.6, 'lowpass', 120); tone(90, 0.4, 'sine', 0.3, 40); },
    oil() { noise(0.25, 500, 0.3, 'lowpass', 150); tone(200, 0.2, 'sine', 0.1, 90); },
    zap() { tone(1800, 0.15, 'sawtooth', 0.1, 300); noise(0.2, 4000, 0.18, 'highpass'); },
    shield() { [523, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sine', 0.1, null, i * 0.04)); },
    shieldBreak() { noise(0.3, 3000, 0.25, 'bandpass', 800); tone(700, 0.25, 'triangle', 0.12, 200); },
    finish() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'square', 0.12, null, i * 0.12)); }
  };
})(window);
