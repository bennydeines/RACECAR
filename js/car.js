/* RC RUSH – Fahrphysik (reines JS, kein Three.js)
 * Koordinaten: y = oben. Heading h: vorwärts = (sin h, cos h), rechts = (-cos h, sin h)
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['car'] = 3;

  const G = 9.81;
  const P = RC.CAR_PARAMS = {
    vmax: 31,            // m/s Endgeschwindigkeit
    vrev: 9,
    accel: 17,
    brake: 30,
    drag: 0.0045,
    roll: 0.6,
    offroadDrag: 0.9,
    curbDrag: 0.15,
    gripLat: 2.05,       // max. Querbeschleunigung in g
    gripStiff: 9,
    offroadGrip: 0.72,
    bankGrip: 2.0,       // Zusatz-Grip pro Querneigung (Steilkurven)
    wheelBase: 1.45,
    steerLow: 0.62,
    steerHigh: 0.09,
    steerSpeed: 7,
    yawFollow: 11,
    jumpV: 6.2,
    jumpCooldown: 0.55,
    airYaw: 2.4,
    boostTime: 1.1,      // s
    boostVmax: 1.35,     // Faktor auf vmax
    boostAccel: 14,
    wallRestitution: 0.25,
    radius: 1.05
  };

  class Car {
    constructor(track, id) {
      this.track = track;
      this.id = id;
      this.q = {};
      this.qtmp = {};
      this.events = [];
      this.reset(0, 0);
    }

    reset(idx, lateral) {
      const T = this.track;
      idx = ((idx % T.N) + T.N) % T.N;
      this.x = T.px[idx] + T.rx[idx] * lateral;
      this.z = T.pz[idx] + T.rz[idx] * lateral;
      this.heading = T.headingAt(idx);
      this.vx = 0; this.vz = 0; this.vy = 0;
      this.yawRate = 0; this.steer = 0; this.throttle = 0; this.braking = false;
      this.grounded = true; this.airTime = 0; this.lastAir = 0; this.jumpCd = 0;
      this.slip = 0; this.speed = 0; this.fwdSpeed = 0; this.wheelSpin = 0; this.offTimer = 0;
      this.boostT = 0; this.boostCd = 0; this.wallT = 0;
      T.query(this.x, this.z, this.q);
      this.y = this.q.y; this.groundY = this.q.y; this.onRoad = true;
      this.idx = this.q.idx;
      this.lastSafe = idx;
      this.wrongWay = 0;
      this.lastSlopeVy = 0;
      this.pitch = 0; this.roll = 0; this.bodyPitch = 0; this.bodyRoll = 0; this.bounce = 0; this.bounceV = 0;
      this.events.length = 0;
    }

    respawn() {
      // 6 m vor dem letzten sicheren Punkt zurück (nie in eine Rampe)
      const T = this.track;
      let i = (this.lastSafe - 6 + T.N) % T.N;
      for (let k = 0; k < 30 && (T.pr[i] > 0 || T.pr[(i + 3) % T.N] > 0); k++) i = (i - 1 + T.N) % T.N;
      this.reset(i, 0);
      this.events.push('respawn');
    }

    groundAt(x, z) { return this.track.query(x, z, this.qtmp).y; }

    step(dt, inp) {
      const T = this.track;
      const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
      const fx = sh, fz = ch, rxv = -ch, rzv = sh;
      let vf = this.vx * fx + this.vz * fz;
      let vr = this.vx * rxv + this.vz * rzv;
      const q = this.q;
      const surfGrip = T.def.grip * (q.onRoad ? 1 : P.offroadGrip);

      this.steer += (inp.steer - this.steer) * Math.min(1, P.steerSpeed * dt);
      this.throttle = inp.throttle;
      this.braking = false;
      this.jumpCd = Math.max(0, this.jumpCd - dt);
      this.boostT = Math.max(0, this.boostT - dt);
      this.boostCd = Math.max(0, this.boostCd - dt);
      this.wallT = Math.max(0, this.wallT - dt);
      const vmax = P.vmax * (this.boostT > 0 ? P.boostVmax : 1);

      if (this.grounded) {
        let a = 0;
        if (inp.throttle > 0) {
          if (vf < -0.5) { a = P.brake; this.braking = true; }
          else a = P.accel * Math.max(0, 1 - Math.max(0, vf) / vmax) + 2;
        } else if (inp.throttle < 0) {
          if (vf > 0.5) { a = -P.brake; this.braking = true; }
          else a = -P.accel * 0.6 * Math.max(0, 1 - Math.max(0, -vf) / P.vrev);
        }
        if (this.boostT > 0 && vf > 0 && inp.throttle >= 0) a += P.boostAccel * Math.max(0, 1 - vf / vmax) + 3;
        let res = P.roll + P.drag * vf * vf;
        if (!q.onRoad) res += P.offroadDrag * Math.abs(vf);
        else if (q.onCurb) res += P.curbDrag * Math.abs(vf);
        if (Math.abs(vf) > 0.05) a -= Math.sign(vf) * res;
        else if (inp.throttle === 0) vf = 0;
        const e = 0.6;
        const gx = (this.groundAt(this.x + e, this.z) - this.groundAt(this.x - e, this.z)) / (2 * e);
        const gz = (this.groundAt(this.x, this.z + e) - this.groundAt(this.x, this.z - e)) / (2 * e);
        a -= G * (gx * fx + gz * fz) * 0.8;
        const latSlope = -G * (gx * rxv + gz * rzv) * 0.5;

        vf += a * dt;
        if (inp.throttle === 0 && Math.abs(vf) < 0.15) vf = 0;

        // Seitenführung, Steilkurven geben Zusatz-Grip
        const maxLat = P.gripLat * G * surfGrip + G * Math.abs(q.bank || 0) * P.bankGrip;
        const want = -vr * P.gripStiff;
        const latA = Math.max(-maxLat, Math.min(maxLat, want + latSlope));
        vr += latA * dt;
        if (Math.abs(vf) < 1 && inp.throttle === 0) vr *= 1 - Math.min(1, 6 * dt);
        this.slip = Math.abs(vr);

        const sp = Math.hypot(vf, vr);
        const k = Math.min(1, sp / P.vmax);
        const steerAngle = this.steer * (P.steerLow + (P.steerHigh - P.steerLow) * Math.pow(k, 0.7));
        let targetYaw = -vf * Math.tan(steerAngle) / P.wheelBase;
        const yawLim = (maxLat * (this.braking ? 1.6 : 1.3)) / Math.max(3, sp);
        targetYaw = Math.max(-yawLim, Math.min(yawLim, targetYaw));
        const follow = P.yawFollow * (0.45 + 0.55 * surfGrip);
        this.yawRate += (targetYaw - this.yawRate) * Math.min(1, follow * dt);

        if (inp.jump && this.jumpCd <= 0) {
          this.vy = P.jumpV + Math.max(0, this.lastSlopeVy || 0);
          this.grounded = false;
          this.airTime = 0;
          this.jumpCd = P.jumpCooldown;
          this.events.push('jump');
        }
        this.vx = fx * vf + rxv * vr;
        this.vz = fz * vf + rzv * vr;
      } else {
        this.vy -= G * 1.25 * dt;
        this.vx *= 1 - 0.05 * dt;
        this.vz *= 1 - 0.05 * dt;
        const targetYaw = -this.steer * P.airYaw;
        this.yawRate += (targetYaw - this.yawRate) * Math.min(1, 3 * dt);
        this.airTime += dt;
      }

      this.heading += this.yawRate * dt;

      const ox = this.x, oz = this.z, oy = this.y;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const ny = this.y + (this.grounded ? 0 : this.vy * dt);

      // Map-Grenzen (letzte Sicherung)
      const b = T.bounds;
      if (this.x < b.minX + 2) { this.x = b.minX + 2; this.vx = Math.abs(this.vx) * 0.3; }
      if (this.x > b.maxX - 2) { this.x = b.maxX - 2; this.vx = -Math.abs(this.vx) * 0.3; }
      if (this.z < b.minZ + 2) { this.z = b.minZ + 2; this.vz = Math.abs(this.vz) * 0.3; }
      if (this.z > b.maxZ - 2) { this.z = b.maxZ - 2; this.vz = -Math.abs(this.vz) * 0.3; }

      T.query(this.x, this.z, q);

      // ---- Banden: unendlich hoch -> auch per Sprung nicht zu verlassen ----
      if (T.walls && Math.abs(q.d) > T.wallLimit) {
        const s = Math.sign(q.d), i = q.idx;
        const nx = T.rx[i] * s, nz = T.rz[i] * s;   // zeigt zur Bande
        const pen = Math.abs(q.d) - T.wallLimit;
        this.x -= nx * pen; this.z -= nz * pen;
        const vn = this.vx * nx + this.vz * nz;
        if (vn > 0) {
          this.vx -= nx * vn * (1 + P.wallRestitution);
          this.vz -= nz * vn * (1 + P.wallRestitution);
          // Reibung entlang der Bande
          const f = Math.min(0.35, vn * 0.03);
          this.vx *= 1 - f; this.vz *= 1 - f;
          // Auto richtet sich an der Bande aus statt kleben zu bleiben
          const th = Math.atan2(T.tx[i], T.tz[i]);
          let dh = th - this.heading;
          while (dh > Math.PI) dh -= 2 * Math.PI;
          while (dh < -Math.PI) dh += 2 * Math.PI;
          if (Math.abs(dh) < Math.PI / 2) this.heading += dh * Math.min(1, vn * 0.04);
          this.yawRate *= 0.6;
          if (vn > 6) this.events.push('wallhit');
          else if (this.wallT <= 0 && this.speed > 5) this.events.push('scrape');
          this.wallT = 0.12;
        }
        T.query(this.x, this.z, q);
      }
      let gy = q.y;

      // Stufe zu hoch -> wie Wand
      const refY = this.grounded ? oy : ny;
      if (gy - refY > 0.55) {
        this.x = ox; this.z = oz;
        const s2 = Math.sin(this.heading), c2 = Math.cos(this.heading);
        const vfo = this.vx * s2 + this.vz * c2;
        this.vx -= s2 * vfo * 1.3; this.vz -= c2 * vfo * 1.3;
        T.query(this.x, this.z, q);
        gy = q.y;
        this.events.push('wallhit');
      }

      if (this.grounded) {
        // Abheben, wenn der Boden schneller wegfällt als die ballistische Flugbahn
        // (Rampenkante, Kuppe, Sprunghügel) -> physikalisch korrekte Sprünge
        const vy0 = this.lastSlopeVy || 0;
        const ballistic = oy + vy0 * dt - 0.5 * G * 1.25 * dt * dt;
        if (gy < ballistic - 0.012 && this.speed > 3) {
          this.grounded = false;
          this.vy = vy0;
          this.airTime = 0;
          this.y = ballistic;
        } else {
          const vyNow = Math.max(-15, Math.min(15, (gy - oy) / dt));
          this.y = gy;
          this.vy = vyNow;
          this.lastSlopeVy = vyNow;
        }
      } else {
        this.y = ny;
        if (this.y <= gy) {
          const impact = -this.vy;
          this.y = gy;
          this.grounded = true;
          this.lastAir = this.airTime;
          if (this.airTime > 0.25 && impact > 3) {
            // Perfekte Landung: Auto zeigt in Flugrichtung -> kleiner Boost
            const sp = Math.hypot(this.vx, this.vz);
            const s3 = Math.sin(this.heading), c3 = Math.cos(this.heading);
            const align = sp > 4 ? (this.vx * s3 + this.vz * c3) / sp : 0;
            if (this.airTime > 0.45 && align > 0.97 && Math.abs(this.steer) < 0.6) {
              this.events.push('perfect');
              this.boostT = Math.max(this.boostT, 0.45);
              this.vx *= 1.05; this.vz *= 1.05;
            } else {
              this.events.push(impact > 8 ? 'land_hard' : 'land');
            }
            this.bounceV -= Math.min(6, impact * 0.5);
          }
          this.vy = 0;
          this.lastSlopeVy = 0;
          this.airTime = 0;
        }
      }

      // ---- Status ----
      this.idx = q.idx;
      this.groundY = q.y;
      this.onRoad = q.onRoad;
      this.speed = Math.hypot(this.vx, this.vz);
      const s4 = Math.sin(this.heading), c4 = Math.cos(this.heading);
      this.fwdSpeed = this.vx * s4 + this.vz * c4;
      this.wheelSpin += this.fwdSpeed * dt / 0.38;

      // Boost-Pads
      if (this.grounded && this.boostCd <= 0) {
        for (const bp of T.boostInfo) {
          let k = q.idx - bp.start; if (k < 0) k += T.N;
          if (k <= bp.len && Math.abs(q.d - bp.lat) < 1.9) {
            this.boostT = P.boostTime; this.boostCd = 0.5;
            this.events.push('boost');
            break;
          }
        }
      }

      if (this.grounded && Math.abs(q.d) < T.hw) this.lastSafe = q.idx;
      if (!T.walls && Math.abs(q.d) > T.hw + 30) this.offTimer += dt; else this.offTimer = 0;
      if (this.offTimer > 2.5 || this.y < -30 || this.y < (T.def.base || 0) - 5 && T.def.deck) this.respawn();

      const along = this.vx * T.tx[q.idx] + this.vz * T.tz[q.idx];
      if (along < -4 && q.onRoad) this.wrongWay += dt; else this.wrongWay = Math.max(0, this.wrongWay - dt * 2);

      this.updateVisual(dt);
    }

    updateVisual(dt) {
      let tp = 0, tr = 0;
      const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
      if (this.grounded) {
        const L = 0.8, W = 0.6;
        const hf = this.groundAt(this.x + sh * L, this.z + ch * L);
        const hb = this.groundAt(this.x - sh * L, this.z - ch * L);
        const hr = this.groundAt(this.x - ch * W, this.z + sh * W);
        const hl = this.groundAt(this.x + ch * W, this.z - sh * W);
        tp = Math.max(-0.7, Math.min(0.7, Math.atan2(hb - hf, 2 * L)));
        tr = Math.max(-0.7, Math.min(0.7, Math.atan2(hl - hr, 2 * W)));
      } else {
        tp = Math.max(-0.5, Math.min(0.5, -Math.atan2(this.vy, Math.max(4, this.speed)) * 0.6));
        tr = this.roll * 0.98;
      }
      const k = Math.min(1, (this.grounded ? 14 : 3) * dt);
      this.pitch += (tp - this.pitch) * k;
      this.roll += (tr - this.roll) * k;
      const accelPitch = (this.throttle > 0 ? 0.05 : 0) - (this.braking ? 0.07 : 0) + (this.boostT > 0 ? 0.04 : 0);
      const latRoll = Math.max(-0.12, Math.min(0.12, this.yawRate * this.speed * 0.006));
      this.bodyPitch += (accelPitch - this.bodyPitch) * Math.min(1, 8 * dt);
      this.bodyRoll += (latRoll - this.bodyRoll) * Math.min(1, 8 * dt);
      this.bounceV += (-this.bounce * 160 - this.bounceV * 12) * dt;
      this.bounce += this.bounceV * dt;
      this.bounce = Math.max(-0.25, Math.min(0.25, this.bounce));
    }
  }
  RC.Car = Car;

  RC.collideCars = function (a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    if (Math.abs(a.y - b.y) > 1.2) return false;
    const d = Math.hypot(dx, dz), min = P.radius * 2;
    if (d >= min || d < 1e-4) return false;
    const nx = dx / d, nz = dz / d, pen = (min - d) / 2;
    a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (rv < 0) {
      const j = -rv * 0.8 / 2;
      a.vx -= nx * j; a.vz -= nz * j; b.vx += nx * j; b.vz += nz * j;
    }
    return true;
  };

  RC.collideStatic = function (car, obstacles, grid) {
    const cell = grid.cell;
    const cx = Math.floor(car.x / cell), cz = Math.floor(car.z / cell);
    let hit = false;
    for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
      const arr = grid.map.get((cx + ix) * 100003 + (cz + iz));
      if (!arr) continue;
      for (const o of arr) {
        const dx = car.x - o.x, dz = car.z - o.z;
        const min = o.r + P.radius * 0.8;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        if (o.h !== undefined && car.y > o.y + o.h) continue;
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d;
        car.x = o.x + nx * min; car.z = o.z + nz * min;
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) {
          car.vx -= nx * vn * 1.35; car.vz -= nz * vn * 1.35;
          car.vx *= 0.8; car.vz *= 0.8;
          if (vn < -4) car.events.push('crash');
        }
        hit = true;
      }
    }
    return hit;
  };
  RC.buildObstacleGrid = function (obstacles, cell) {
    const map = new Map();
    for (const o of obstacles) {
      const k = Math.floor(o.x / cell) * 100003 + Math.floor(o.z / cell);
      let a = map.get(k); if (!a) { a = []; map.set(k, a); }
      a.push(o);
    }
    return { cell, map };
  };
})(typeof window !== 'undefined' ? window : globalThis);
