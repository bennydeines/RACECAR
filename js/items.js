/* RC RUSH – Item-Chaos: Item-Boxen, Items, Projektile (Logik ohne Three.js + optionale 3D-Ansicht)
 * Inspiriert von den Pick-ups in Re-Volt (Turbo-Batterie, Ölfleck, Feuerwerk, E-Puls, Fake-Pickup)
 * und Mario Kart (positionsabhängige Item-Verteilung). Bewusst nicht zu stark: kurze Effekte, Schild blockt.
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['items'] = 4;

  RC.ITEMS = {
    turbo: { icon: '⚡', name: 'Turbo', desc: '1,5 s Schub' },
    rocket: { icon: '🚀', name: 'Rakete', desc: 'Verfolgt das Auto vor dir – Springen weicht aus' },
    oil: { icon: '🛢️', name: 'Ölfleck', desc: 'Hinter dir ablegen – wer drüberfährt, rutscht' },
    pulse: { icon: '🌩️', name: 'E-Puls', desc: '6 s geladen: Autos in der Nähe verlieren kurz Strom' },
    shield: { icon: '🛡️', name: 'Schild', desc: '8 s, blockt einen Treffer' },
    fake: { icon: '🎁', name: 'Fake-Box', desc: 'Sieht aus wie eine Item-Box …' }
  };
  const ORDER = ['turbo', 'rocket', 'oil', 'pulse', 'shield', 'fake'];
  // Gewichte nach Platzierung (vorne / Mitte / hinten) – hinten gibt es eher Angriff & Tempo
  const W_FIRST = { turbo: 14, rocket: 0, oil: 30, pulse: 4, shield: 30, fake: 22 };
  const W_MID = { turbo: 26, rocket: 24, oil: 14, pulse: 14, shield: 12, fake: 10 };
  const W_LAST = { turbo: 40, rocket: 30, oil: 0, pulse: 20, shield: 10, fake: 0 };

  RC.rollItem = function (frac, rnd) {
    const a = frac < 0.5 ? W_FIRST : W_MID, b = frac < 0.5 ? W_MID : W_LAST;
    const t = frac < 0.5 ? frac * 2 : (frac - 0.5) * 2;
    let sum = 0;
    const w = ORDER.map(k => { const v = a[k] + (b[k] - a[k]) * t; sum += v; return v; });
    let r = rnd() * sum;
    for (let i = 0; i < ORDER.length; i++) { r -= w[i]; if (r <= 0) return ORDER[i]; }
    return 'turbo';
  };

  // racer: { car, item, roulette, pending, rank, progress, human, name }
  RC.createItemSystem = function (T, view, seed) {
    const rnd = RC.rng(seed || 7);
    const sys = { boxes: [], oils: [], fakes: [], rockets: [], events: [], hazards: [], racers: [] };
    const lanes = [-0.63, -0.21, 0.21, 0.63];
    T.itemRows.forEach((idx, row) => {
      lanes.forEach(f => {
        const lat = f * T.hw;
        const x = T.px[idx] + T.rx[idx] * lat, z = T.pz[idx] + T.rz[idx] * lat;
        sys.boxes.push({ idx, row, lat, x, z, y: T.roadY(idx, lat) + 1.0, active: true, timer: 0, grow: 1 });
      });
    });
    if (view) view.init(sys);

    function emit(type, racer, extra) { const e = Object.assign({ type, racer }, extra || {}); sys.events.push(e); return e; }
    const dist2 = (a, b) => { const dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz; };

    sys.findTarget = function (racer) {
      let best = null, bestD = 170;
      for (const o of sys.racers) {
        if (o === racer || o.finished) continue;
        const d = o.progress - racer.progress;
        if (d > 0 && d < bestD) { bestD = d; best = o; }
      }
      return best;
    };

    function dropPos(car, back) {
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const x = car.x - sh * back, z = car.z - ch * back;
      const q = T.query(x, z, {}, car.idx);
      const lat = Math.max(-T.hw, Math.min(T.hw, q.d));
      return { x, z, y: q.y, lat, idx: q.idx, bank: q.bank };
    }

    sys.use = function (racer) {
      const item = racer.item;
      if (!item) return;
      racer.item = null;
      const car = racer.car;
      switch (item) {
        case 'turbo':
          car.boostT = Math.max(car.boostT, 1.5); car.boostCd = 0.3; car.events.push('boost');
          break;
        case 'shield':
          car.shieldT = 8;
          break;
        case 'pulse':
          car.pulseT = 6; racer.pulseHits = new Set();
          break;
        case 'oil': {
          if (sys.oils.length >= 10) { const o = sys.oils.shift(); if (view) view.removeOil(o); }
          const p = dropPos(car, 2.6);
          const o = Object.assign(p, { r: 2.0, life: 25, arm: 1.2, owner: racer, kind: 'oil' });
          sys.oils.push(o); if (view) view.addOil(o);
          break;
        }
        case 'fake': {
          if (sys.fakes.length >= 8) { const f = sys.fakes.shift(); if (view) view.removeFake(f); }
          const p = dropPos(car, 2.8);
          const f = Object.assign(p, { y: p.y + 1.0, r: 1.5, life: 40, arm: 1.0, owner: racer, kind: 'fake' });
          sys.fakes.push(f); if (view) view.addFake(f);
          break;
        }
        case 'rocket': {
          const r = { s: car.idx + 2.5, lat: car.lat || 0, owner: racer, target: sys.findTarget(racer), life: 5, speed: 56, x: car.x, y: car.y + 0.6, z: car.z, passed: 0 };
          sys.rockets.push(r); if (view) view.addRocket(r);
          break;
        }
      }
      emit('use', racer, { item });
    };

    sys.update = function (dt, racers) {
      sys.racers = racers;
      const N = T.N;
      // Boxen
      for (const b of sys.boxes) {
        if (!b.active) { b.timer -= dt; if (b.timer <= 0) { b.active = true; b.grow = 0; } continue; }
        b.grow = Math.min(1, b.grow + dt * 3);
        for (const r of racers) {
          const c = r.car;
          if (dist2(c, b) < 2.0 * 2.0 && Math.abs(c.y + 0.4 - b.y) < 1.8) {
            b.active = false; b.timer = 2.5;
            if (!r.item && !r.roulette) {
              const n = racers.length;
              r.pending = RC.rollItem(n > 1 ? r.rank / (n - 1) : 0.5, rnd);
              r.roulette = 0.9;
            }
            emit('pickup', r, { x: b.x, y: b.y, z: b.z });
            break;
          }
        }
      }
      for (const r of racers) {
        if (r.roulette > 0) { r.roulette -= dt; if (r.roulette <= 0) { r.roulette = 0; r.item = r.pending; r.pending = null; emit('ready', r); } }
        // E-Puls
        const c = r.car;
        if (c.pulseT > 0 && r.pulseHits) {
          for (const o of racers) {
            if (o === r || r.pulseHits.has(o)) continue;
            const d2 = dist2(c, o.car);
            if (d2 < 6.5 * 6.5 && Math.abs(c.y - o.car.y) < 2.5) {
              r.pulseHits.add(o);
              o.car.applyHit('zap');
              emit('zap', r, { victim: o });
              if (r.pulseHits.size >= 3) c.pulseT = 0;
            }
          }
        }
      }
      // Öl
      for (let i = sys.oils.length - 1; i >= 0; i--) {
        const o = sys.oils[i];
        o.life -= dt; o.arm -= dt;
        if (o.life <= 0) { sys.oils.splice(i, 1); if (view) view.removeOil(o); continue; }
        for (const r of racers) {
          if (r === o.owner && o.arm > 0) continue;
          const c = r.car;
          if (c.grounded && c.oilT <= 0 && c.hitCd <= 0 && dist2(c, o) < (o.r + 0.5) * (o.r + 0.5) && Math.abs(c.y - o.y) < 1.2) {
            if (c.applyHit('oil')) emit('oiled', r, { x: c.x, y: c.y, z: c.z });
          }
        }
      }
      // Fake-Boxen
      for (let i = sys.fakes.length - 1; i >= 0; i--) {
        const f = sys.fakes[i];
        f.life -= dt; f.arm -= dt;
        let gone = f.life <= 0;
        if (!gone) {
          for (const r of racers) {
            if (r === f.owner && f.arm > 0) continue;
            const c = r.car;
            if (dist2(c, f) < 1.9 * 1.9 && Math.abs(c.y + 0.4 - f.y) < 1.8) {
              c.applyHit('fake');
              emit('boom', r, { x: f.x, y: f.y, z: f.z });
              gone = true; break;
            }
          }
        }
        if (gone) { sys.fakes.splice(i, 1); if (view) view.removeFake(f); }
      }
      // Raketen
      for (let i = sys.rockets.length - 1; i >= 0; i--) {
        const rk = sys.rockets[i];
        rk.life -= dt;
        rk.s += rk.speed * dt / T.step;
        const s = ((rk.s % N) + N) % N, i0 = Math.floor(s), i1 = (i0 + 1) % N, u = s - i0;
        if (rk.target && !rk.target.finished) {
          const tl = rk.target.car.lat || 0;
          rk.lat += Math.max(-9 * dt, Math.min(9 * dt, tl - rk.lat));
          let ahead = rk.target.car.idx - i0; if (ahead < -N / 2) ahead += N; if (ahead > N / 2) ahead -= N;
          if (ahead < -8) rk.passed += dt;
        }
        rk.lat = Math.max(-T.hw, Math.min(T.hw, rk.lat));
        const cx = T.px[i0] + (T.px[i1] - T.px[i0]) * u, cz = T.pz[i0] + (T.pz[i1] - T.pz[i0]) * u;
        rk.px = rk.x; rk.pz = rk.z;
        rk.x = cx + T.rx[i0] * rk.lat; rk.z = cz + T.rz[i0] * rk.lat;
        rk.y = T.height(rk.x, rk.z, i0) + 0.6;
        let hit = null;
        for (const r of racers) {
          if (r === rk.owner) continue;
          const c = r.car;
          const dy = (c.y + 0.4) - rk.y;
          if (dist2(c, rk) < 1.6 * 1.6 && Math.abs(dy) < 1.0) { hit = r; break; }
        }
        if (hit) {
          hit.car.applyHit('rocket');
          emit('boom', hit, { x: rk.x, y: rk.y, z: rk.z });
        }
        if (hit || rk.life <= 0 || rk.passed > 1.2) {
          if (!hit) emit('fizzle', rk.owner, { x: rk.x, y: rk.y, z: rk.z });
          sys.rockets.splice(i, 1); if (view) view.removeRocket(rk);
        }
      }
      // Gefahrenliste für die KI
      sys.hazards.length = 0;
      for (const o of sys.oils) sys.hazards.push(o);
      for (const f of sys.fakes) sys.hazards.push(f);
      if (view) view.update(dt, sys);
    };

    sys.reset = function () {
      sys.oils.forEach(o => view && view.removeOil(o));
      sys.fakes.forEach(f => view && view.removeFake(f));
      sys.rockets.forEach(r => view && view.removeRocket(r));
      sys.oils.length = sys.fakes.length = sys.rockets.length = 0;
      sys.boxes.forEach(b => { b.active = true; b.timer = 0; b.grow = 1; });
      sys.events.length = 0;
    };
    sys.dispose = function () { if (view) view.dispose(); };
    return sys;
  };

  // ---------------------------------------------------------------------------
  // 3D-Ansicht (Three.js)
  // ---------------------------------------------------------------------------
  RC.createItemView = function (scene, T, fx) {
    const view = {};
    const objs = [];
    const boxTex = RC.canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#ff3cac'); gr.addColorStop(0.5, '#784ba0'); gr.addColorStop(1, '#2b86c5');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#fff'; g.font = '900 84px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', w / 2, h / 2 + 4);
    }, false);
    const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, emissive: 0xffffff, emissiveMap: boxTex, emissiveIntensity: 0.55, transparent: true, opacity: 0.92, roughness: 0.3 });
    const boxGeo = new THREE.BoxGeometry(1.25, 1.25, 1.25);
    let boxMesh = null, fakeMesh = null;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
    let t = 0;

    view.init = function (sys) {
      const n = Math.max(1, sys.boxes.length);
      boxMesh = new THREE.InstancedMesh(boxGeo, boxMat, n);
      boxMesh.count = sys.boxes.length; boxMesh.frustumCulled = false; boxMesh.castShadow = true;
      scene.add(boxMesh); objs.push(boxMesh);
      // Fake-Boxen: gleich, nur minimal rötlicher (aufmerksame Fahrer sehen es)
      const fm = boxMat.clone(); fm.color = new THREE.Color(0xffb0b0);
      fakeMesh = new THREE.InstancedMesh(boxGeo, fm, 8);
      fakeMesh.count = 0; fakeMesh.frustumCulled = false; fakeMesh.castShadow = true;
      scene.add(fakeMesh); objs.push(fakeMesh);
    };

    // Öl
    const oilGeo = new THREE.CircleGeometry(1, 28); oilGeo.rotateX(-Math.PI / 2);
    const oilMat = new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.05, metalness: 0.7, transparent: true, opacity: 0.93, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, depthWrite: false });
    const oilPool = [];
    const up = new THREE.Vector3(0, 1, 0);
    view.addOil = function (o) {
      let m = oilPool.pop();
      if (!m) { m = new THREE.Mesh(oilGeo, oilMat); m.renderOrder = 2; objs.push(m); }
      const i = o.idx;
      V.set(-T.rx[i] * o.bank, 1, -T.rz[i] * o.bank).normalize();
      m.quaternion.setFromUnitVectors(up, V);
      m.position.set(o.x, o.y + 0.05, o.z);
      m.scale.setScalar(0.2);
      o.mesh = m; o.anim = 0;
      scene.add(m);
    };
    view.removeOil = function (o) { if (o.mesh) { scene.remove(o.mesh); oilPool.push(o.mesh); o.mesh = null; } };

    // Fake-Boxen
    view.addFake = function () { };
    view.removeFake = function () { };

    // Raketen
    const rocketPool = [];
    function makeRocket() {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4, metalness: 0.3 }));
      body.rotation.x = Math.PI / 2; g.add(body);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 10), new THREE.MeshStandardMaterial({ color: 0xe02020, roughness: 0.4 }));
      tip.rotation.x = Math.PI / 2; tip.position.z = 0.62; g.add(tip);
      const finMat = new THREE.MeshStandardMaterial({ color: 0xe02020, roughness: 0.5 });
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.25), finMat); f.position.z = -0.38; f.rotation.z = k * Math.PI / 2; f.position.x = Math.cos(k * Math.PI / 2) * 0.15; f.position.y = Math.sin(k * Math.PI / 2) * 0.15; g.add(f); }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.rotation.x = -Math.PI / 2; flame.position.z = -0.72; g.add(flame);
      g.userData.flame = flame;
      objs.push(g);
      return g;
    }
    view.addRocket = function (r) { const g = rocketPool.pop() || makeRocket(); g.position.set(r.x, r.y, r.z); r.mesh = g; scene.add(g); };
    view.removeRocket = function (r) { if (r.mesh) { scene.remove(r.mesh); rocketPool.push(r.mesh); r.mesh = null; } };

    // Blitz-Linien (E-Puls)
    const zapMat = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const zaps = [];
    for (let k = 0; k < 4; k++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
      const l = new THREE.Line(g, zapMat); l.visible = false; l.frustumCulled = false; scene.add(l); objs.push(l);
      zaps.push({ line: l, t: 0, a: null, b: null });
    }
    view.zap = function (a, b) {
      const z = zaps.find(q => q.t <= 0) || zaps[0];
      z.t = 0.35; z.a = a; z.b = b; z.line.visible = true;
    };

    view.update = function (dt, sys) {
      t += dt;
      // Boxen drehen + wippen
      sys.boxes.forEach((b, k) => {
        const sc = b.active ? (1 - Math.pow(1 - b.grow, 3)) : 0;
        E.set(t * 0.9 + k, t * 1.3 + k * 0.5, 0); Q.setFromEuler(E);
        V.set(b.x, b.y + Math.sin(t * 2.2 + k) * 0.18, b.z); S.setScalar(Math.max(0.0001, sc));
        M.compose(V, Q, S); boxMesh.setMatrixAt(k, M);
      });
      boxMesh.instanceMatrix.needsUpdate = true;
      fakeMesh.count = sys.fakes.length;
      sys.fakes.forEach((f, k) => {
        E.set(t * 0.9 + k, t * 1.3, 0); Q.setFromEuler(E);
        V.set(f.x, f.y + Math.sin(t * 2.2 + k) * 0.18, f.z); S.setScalar(1);
        M.compose(V, Q, S); fakeMesh.setMatrixAt(k, M);
      });
      fakeMesh.instanceMatrix.needsUpdate = true;
      // Öl breitet sich aus, verblasst am Ende
      for (const o of sys.oils) {
        if (!o.mesh) continue;
        o.anim = Math.min(1, o.anim + dt * 4);
        const s = o.r * (1 - Math.pow(1 - o.anim, 3));
        o.mesh.scale.setScalar(Math.max(0.01, s * (o.life < 1 ? o.life : 1)));
      }
      // Raketen ausrichten + Rauch
      for (const r of sys.rockets) {
        if (!r.mesh) continue;
        r.mesh.position.set(r.x, r.y, r.z);
        if (r.px !== undefined) { V.set(r.x + (r.x - r.px) * 5, r.y, r.z + (r.z - r.pz) * 5); r.mesh.lookAt(V); }
        const f = r.mesh.userData.flame; f.scale.y = 0.7 + Math.random() * 0.6;
        if (fx && Math.random() < 0.7) fx.emit(r.x, r.y, r.z, (Math.random() - 0.5), 0.5, (Math.random() - 0.5), 0xd8d8d8, 0.7, 0.6, 0.45, false);
      }
      // Blitze
      for (const z of zaps) {
        if (z.t <= 0) continue;
        z.t -= dt;
        if (z.t <= 0) { z.line.visible = false; continue; }
        const pa = z.line.geometry.attributes.position.array;
        for (let k = 0; k < 10; k++) {
          const u = k / 9, j = (k === 0 || k === 9) ? 0 : 0.6;
          pa[k * 3] = z.a.x + (z.b.x - z.a.x) * u + (Math.random() - 0.5) * j;
          pa[k * 3 + 1] = z.a.y + 0.8 + (z.b.y - z.a.y) * u + (Math.random() - 0.5) * j;
          pa[k * 3 + 2] = z.a.z + (z.b.z - z.a.z) * u + (Math.random() - 0.5) * j;
        }
        z.line.geometry.attributes.position.needsUpdate = true;
        z.line.material.opacity = Math.min(1, z.t * 5);
      }
    };

    // Für das Vorkompilieren der Shader (verhindert Ruckler beim ersten Einsatz)
    let warm = [];
    view.prewarm = function (on) {
      if (on) {
        const r = rocketPool.pop() || makeRocket(); r.position.set(T.px[0], T.py[0] + 2, T.pz[0]); scene.add(r);
        const o = new THREE.Mesh(oilGeo, oilMat); o.position.set(T.px[0], T.py[0], T.pz[0]); scene.add(o);
        zaps[0].line.visible = true; fakeMesh.count = Math.max(1, fakeMesh.count);
        warm = [r, o];
      } else {
        scene.remove(warm[0]); rocketPool.push(warm[0]); scene.remove(warm[1]);
        zaps[0].line.visible = false; fakeMesh.count = 0; warm = [];
      }
    };
    view.dispose = function () {
      objs.forEach(o => { scene.remove(o); o.traverse && o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); });
      oilGeo.dispose(); oilMat.dispose(); boxGeo.dispose(); boxMat.dispose(); boxTex.dispose(); zapMat.dispose();
    };
    return view;
  };
})(typeof window !== 'undefined' ? window : globalThis);
