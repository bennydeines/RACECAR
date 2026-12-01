/* RC RUSH – Partikel (Staub/Rauch/Schnee) und Bremsspuren */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

  RC.createEffects = function (scene, track) {
    // ---------------- Partikel ----------------
    const MAX = 260;
    const tex = RC.glowTexture();
    const parts = [];
    for (let i = 0; i < MAX; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; scene.add(s);
      parts.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, op: 0.5 });
    }
    let head = 0;
    function emit(x, y, z, vx, vy, vz, color, size, life, opacity) {
      const p = parts[head]; head = (head + 1) % MAX;
      p.s.position.set(x, y, z); p.vx = vx; p.vy = vy; p.vz = vz;
      p.life = life; p.max = life; p.size = size; p.grow = size * 2.2; p.op = opacity || 0.5;
      p.s.material.color.setHex(color);
      p.s.visible = true;
    }
    function updateParticles(dt) {
      for (const p of parts) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; continue; }
        const k = 1 - p.life / p.max;
        p.vy -= 0.6 * dt; p.vx *= 1 - 1.5 * dt; p.vz *= 1 - 1.5 * dt;
        p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
        const sc = p.size + p.grow * k;
        p.s.scale.set(sc, sc, 1);
        p.s.material.opacity = p.op * (1 - k) * Math.min(1, k * 6 + 0.2);
      }
    }

    // ---------------- Bremsspuren ----------------
    const SK = 1400;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const skid = new THREE.InstancedMesh(geo, mat, SK);
    skid.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SK; i++) skid.setMatrixAt(i, zero);
    scene.add(skid);
    let skHead = 0;
    const dummy = new THREE.Object3D();
    function addSkid(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      if (len < 0.05 || len > 3) return;
      dummy.position.set((ax + bx) / 2, (ay + by) / 2 + 0.05, (az + bz) / 2);
      dummy.rotation.set(0, Math.atan2(dx, dz), 0);
      dummy.scale.set(0.28, 1, len + 0.04);
      dummy.updateMatrix();
      skid.setMatrixAt(skHead, dummy.matrix);
      skHead = (skHead + 1) % SK;
      skid.instanceMatrix.needsUpdate = true;
    }

    const theme = track.def.theme;
    const dustCol = { garden: 0x8a7a55, desert: 0xe0c08a, city: 0x9a9aaa, snow: 0xffffff }[theme];
    const smokeCol = theme === 'city' ? 0xbfc6ff : 0xdedede;
    const trail = new Map();

    // pro Auto pro Physik-Frame
    function carFx(car, dt) {
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const rearX = car.x - sh * 0.72, rearZ = car.z - ch * 0.72;
      const wl = { x: rearX + ch * 0.66, z: rearZ - sh * 0.66 }, wr = { x: rearX - ch * 0.66, z: rearZ + sh * 0.66 };
      let t = trail.get(car);
      if (!t) { t = { l: null, r: null, acc: 0 }; trail.set(car, t); }
      const sliding = car.grounded && car.slip > 3.2;
      const offroad = car.grounded && !car.onRoad && car.speed > 4;
      if (sliding && car.onRoad) {
        const y = car.groundY;
        if (t.l) { addSkid(t.l.x, t.l.y, t.l.z, wl.x, y, wl.z); addSkid(t.r.x, t.r.y, t.r.z, wr.x, y, wr.z); }
        t.l = { x: wl.x, y, z: wl.z }; t.r = { x: wr.x, y, z: wr.z };
      } else { t.l = t.r = null; }
      t.acc += dt;
      if (t.acc < 0.03) return;
      t.acc = 0;
      if (sliding || offroad || (car.grounded && theme === 'snow' && car.speed > 12)) {
        const col = offroad ? dustCol : (theme === 'snow' ? 0xffffff : smokeCol);
        const n = offroad ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const w = k % 2 ? wl : wr;
          emit(w.x, car.groundY + 0.3, w.z, -car.vx * 0.15 + (Math.random() - 0.5) * 2, 0.8 + Math.random(), -car.vz * 0.15 + (Math.random() - 0.5) * 2,
            col, offroad ? 0.9 : 0.7, 0.7 + Math.random() * 0.5, offroad ? 0.45 : 0.35);
        }
      }
    }
    function burst(x, y, z, color, n, power) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        emit(x, y + 0.3, z, Math.cos(a) * power * Math.random(), 1 + Math.random() * power * 0.5, Math.sin(a) * power * Math.random(), color, 1.0, 0.6 + Math.random() * 0.6, 0.5);
      }
    }

    return {
      update: updateParticles,
      carFx,
      landing(car, hard) { burst(car.x, car.groundY, car.z, car.onRoad ? smokeCol : dustCol, hard ? 14 : 7, hard ? 5 : 3); },
      crash(car) { burst(car.x, car.groundY, car.z, smokeCol, 8, 4); },
      clear() {
        for (const p of parts) { p.life = 0; p.s.visible = false; }
        for (let i = 0; i < SK; i++) skid.setMatrixAt(i, zero);
        skid.instanceMatrix.needsUpdate = true;
        trail.clear();
      }
    };
  };
})(window);
