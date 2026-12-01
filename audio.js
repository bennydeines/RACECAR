/* RC RUSH – Sound komplett synthetisch (WebAudio, keine Dateien nötig) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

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
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // Motor-Sound pro Auto (Elektro-RC-Surren + etwas Getriebe)
  class Engine {
    constructor(pan) {
      this.ok = !!ctx;
      if (!this.ok) return;
      this.out = ctx.createGain(); this.out.gain.value = 0;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner) { panner.pan.value = pan || 0; this.out.connect(panner); panner.connect(master); }
      else this.out.connect(master);
      this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 1200; this.filter.Q.value = 4;
      this.filter.connect(this.out);
      this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth';
      this.o2 = ctx.createOscillator(); this.o2.type = 'square';
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      this.o1.connect(this.filter); this.o2.connect(g2); g2.connect(this.filter);
      this.o1.start(); this.o2.start();
      // Reifen-Quietschen / Rutschen
      this.skid = ctx.createBufferSource(); this.skid.buffer = noiseBuf; this.skid.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.4;
      this.skidGain = ctx.createGain(); this.skidGain.gain.value = 0;
      this.skid.connect(bp); bp.connect(this.skidGain);
      if (panner) this.skidGain.connect(panner); else this.skidGain.connect(master);
      this.skid.start();
    }
    update(speed, throttle, slip, grounded, onRoad) {
      if (!this.ok) return;
      const t = ctx.currentTime;
      const s = Math.min(1, Math.abs(speed) / 31);
      const f = 70 + s * 260 + (throttle !== 0 ? 25 : 0) + (grounded ? 0 : 60 * Math.abs(throttle));
      this.o1.frequency.setTargetAtTime(f, t, 0.05);
      this.o2.frequency.setTargetAtTime(f * 2.01, t, 0.05);
      this.filter.frequency.setTargetAtTime(500 + s * 2500 + (throttle > 0 ? 600 : 0), t, 0.08);
      this.out.gain.setTargetAtTime(0.05 + s * 0.11 + (throttle !== 0 ? 0.04 : 0), t, 0.08);
      const sk = grounded ? Math.max(0, Math.min(1, (slip - 2.5) / 6)) * (onRoad ? 0.22 : 0.07) : 0;
      this.skidGain.gain.setTargetAtTime(sk, t, 0.05);
    }
    silence() { if (this.ok) { this.out.gain.setTargetAtTime(0, ctx.currentTime, 0.05); this.skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } }
    stop() {
      if (!this.ok) return;
      try { this.o1.stop(); this.o2.stop(); this.skid.stop(); this.out.disconnect(); this.skidGain.disconnect(); } catch (e) { /* */ }
      this.ok = false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, freq, vol) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 600;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  RC.Audio = {
    init,
    Engine,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { global.localStorage.setItem('rcrush_muted', muted ? '1' : '0'); } catch (e) { /* */ }
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    beep(high) { tone(high ? 880 : 440, high ? 0.5 : 0.18, 'square', 0.15); },
    lap() { tone(660, 0.12, 'triangle', 0.2); setTimeout(() => tone(990, 0.25, 'triangle', 0.2), 110); },
    best() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.2), i * 90)); },
    jump() { tone(300, 0.18, 'sine', 0.18, 700); },
    land(hard) { noise(hard ? 0.35 : 0.18, hard ? 400 : 700, hard ? 0.5 : 0.3); },
    crash() { noise(0.3, 900, 0.45); tone(120, 0.2, 'sawtooth', 0.15, 60); },
    cone() { tone(500, 0.08, 'triangle', 0.15, 250); },
    click() { tone(1200, 0.05, 'square', 0.06); },
    finish() { [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'square', 0.12), i * 120)); }
  };
})(window);
