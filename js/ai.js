/* RC RUSH – KI-Gegner (reines JS). Fährt Ideallinie, weicht aus, sammelt & nutzt Items. */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['ai'] = 4;

  RC.BOT_NAMES = ['Blitz', 'Kurbel', 'Nitro-Nina', 'Rostlaube', 'Turbo-Tom', 'Akku-Anna', 'Drift-Dieter', 'Schraube'];
  RC.SKILLS = [
    { name: 'Leicht', margin: 0.6, vmax: 0.86, itemDelay: 2.5, dodge: 0 },
    { name: 'Mittel', margin: 0.74, vmax: 0.94, itemDelay: 1.4, dodge: 0.25 },
    { name: 'Profi', margin: 0.86, vmax: 1.0, itemDelay: 0.6, dodge: 0.6 }
  ];

  class Bot {
    constructor(car, skill, seed) {
      this.car = car;
      this.T = car.track;
      this.skill = RC.SKILLS[skill] || RC.SKILLS[1];
      this.rnd = RC.rng(seed || 1);
      this.lane = 0; this.laneT = 0;
      this.stuckT = 0; this.reverseT = 0;
      this.itemHold = 0;
      this.rubber = 1;
      this.inp = { throttle: 0, steer: 0, jump: false };
      this.wobble = this.rnd() * 10;
    }

    // ctx: { cars:[Car], hazards:[{x,z,r}], boxes:[{x,z,active,row}], racer, items, rockets }
    drive(dt, ctx) {
      const car = this.car, T = this.T, N = T.N, inp = this.inp;
      const P = car.P, hw = T.hw;
      inp.jump = false;

      // --- Spurwahl ---
      this.laneT -= dt;
      let ahead = 0; for (let k = 10; k < 60; k += 3) { const c = T.curv[(car.idx + k) % N]; if (Math.abs(c) > Math.abs(ahead)) ahead = c; }
      let want = this.lane;
      if (this.laneT <= 0) {
        this.laneT = 2.5 + this.rnd() * 3;
        this.baseLane = (this.rnd() * 2 - 1) * hw * 0.35;
      }
      want = this.baseLane || 0;
      if (Math.abs(ahead) > 0.02) want = -Math.sign(ahead) * hw * 0.38 * Math.min(1, Math.abs(ahead) * 20); // Innenseite
      // Item-Boxen ansteuern
      if (ctx.boxes && !ctx.racer.item && !ctx.racer.roulette) {
        let bestD = 60, bestLat = null;
        for (const b of ctx.boxes) {
          if (!b.active) continue;
          let di = b.idx - car.idx; if (di < 0) di += N;
          const dm = di * T.step;
          if (dm > 6 && dm < bestD) { bestD = dm; bestLat = b.lat; }
        }
        if (bestLat !== null) want = bestLat;
      }
      // Gefahren (Öl, Fake-Boxen) ausweichen
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      if (ctx.hazards) {
        for (const h of ctx.hazards) {
          const dx = h.x - car.x, dz = h.z - car.z;
          const fwd = dx * sh + dz * ch;
          if (fwd < 3 || fwd > 32) continue;
          const hq = h.lat !== undefined ? h.lat : 0;
          if (Math.abs(hq - want) < h.r + 1.6) want = hq + (hq > 0 ? -1 : 1) * (h.r + 2.2);
        }
      }
      // Autos vor mir überholen
      for (const o of ctx.cars) {
        if (o === car) continue;
        const dx = o.x - car.x, dz = o.z - car.z;
        const fwd = dx * sh + dz * ch;
        if (fwd < 1 || fwd > 12) continue;
        const ol = o.lat || 0;
        if (Math.abs(ol - want) < 2.4 && car.speed > o.speed - 1) want = ol + (ol > 0 ? -3 : 3);
      }
      want = Math.max(-hw * 0.72, Math.min(hw * 0.72, want));
      this.lane += (want - this.lane) * Math.min(1, dt * 1.6);

      // --- Lenken ---
      const look = Math.round(9 + car.speed * 0.42);
      const i = (car.idx + look) % N;
      const tx = T.px[i] + T.rx[i] * this.lane, tz = T.pz[i] + T.rz[i] * this.lane;
      let dh = Math.atan2(tx - car.x, tz - car.z) - car.heading;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      let steer = Math.max(-1, Math.min(1, -dh * 2.6));

      // --- Tempo ---
      let lim = 1e9;
      for (let k = 0; k < 50; k += 2) {
        const j = (car.idx + k) % N;
        const c = Math.abs(T.curv[j]);
        const g = P.gripLat * 9.81 * T.def.grip + 9.81 * Math.abs(T.pb[j]) * P.bankGrip;
        lim = Math.min(lim, Math.sqrt(g * this.skill.margin / Math.max(c, 0.001)) + k * 0.35);
      }
      const vcap = P.vmax * this.skill.vmax * this.rubber * (car.boostT > 0 ? P.boostVmax : 1);
      let thr = car.speed > lim + 0.5 ? -1 : (car.speed > Math.min(lim, vcap) ? 0 : 1);
      if (car.oilT > 0) thr = 0.3;

      // --- Feststecken / falsche Richtung ---
      const along = car.vx * T.tx[car.idx] + car.vz * T.tz[car.idx];
      if (this.reverseT > 0) {
        this.reverseT -= dt;
        thr = -1; steer = -steer;
      } else if (car.speed < 1.5 && car.stunT <= 0 && car.grounded) {
        this.stuckT += dt;
        if (this.stuckT > 1.3) { this.reverseT = 0.8; }
        if (this.stuckT > 4.5) { car.respawn(); this.stuckT = 0; }
      } else this.stuckT = Math.max(0, this.stuckT - dt * 2);
      if (Math.abs(dh) > 2.3 && along < 0 && car.speed > 3) { this.stuckT += dt; if (this.stuckT > 2.5) { car.respawn(); this.stuckT = 0; } }

      // Raketen ausweichen (Sprung)
      if (ctx.rockets && this.skill.dodge > 0) {
        for (const r of ctx.rockets) {
          if (r.target !== ctx.racer || r.dodgeRoll === false) continue;
          const d = Math.hypot(r.x - car.x, r.z - car.z);
          if (d < 9 && r.dodgeRoll === undefined) r.dodgeRoll = this.rnd() < this.skill.dodge;
          if (d < 7 && r.dodgeRoll && car.grounded) inp.jump = true;
        }
      }

      inp.throttle = thr;
      inp.steer = steer;

      // --- Items einsetzen ---
      const racer = ctx.racer;
      if (racer.item && ctx.items) {
        this.itemHold += dt;
        if (this.itemHold > this.skill.itemDelay && this.wantsUse(racer.item, ctx)) { ctx.items.use(racer); this.itemHold = 0; }
      } else this.itemHold = 0;
      return inp;
    }

    wantsUse(item, ctx) {
      const car = this.car, T = this.T;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      let ahead = Infinity, behind = Infinity, near = Infinity;
      for (const o of ctx.cars) {
        if (o === car) continue;
        const dx = o.x - car.x, dz = o.z - car.z, d = Math.hypot(dx, dz);
        const fwd = dx * sh + dz * ch;
        if (fwd > 0) ahead = Math.min(ahead, d); else behind = Math.min(behind, d);
        near = Math.min(near, d);
      }
      switch (item) {
        case 'turbo': return T.straightness[car.idx] < 0.02 && car.grounded;
        case 'rocket': return ctx.racer.rank > 0 && ctx.items.findTarget(ctx.racer) !== null;
        case 'oil': case 'fake': return behind < 30 || this.itemHold > 9;
        case 'shield': return true;
        case 'pulse': return near < 16 || this.itemHold > 10;
      }
      return true;
    }
  }
  RC.Bot = Bot;
})(typeof window !== 'undefined' ? window : globalThis);
