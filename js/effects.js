/* RC RUSH – Partikel (1 GPU-Punktwolke statt hunderter Sprites), Bremsspuren, Drift-Funken, Windschatten */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['effects'] = 4;

  // Gemeinsamer Uniform: Bildschirmhöhe / (2·tan(fov/2)) -> Punktgröße in Weltmetern
  RC.pointScale = RC.pointScale || { value: 600 };

  const VS = [
    'attribute float aSize; attribute float aAlpha; attribute vec3 aColor;',
    'uniform float uScale; varying float vA; varying vec3 vC;',
    'void main(){ vA = aAlpha; vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0);',
    ' gl_PointSize = aAlpha > 0.003 ? aSize * uScale / max(0.5, -mv.z) : 0.0; gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  const FS = [
    'varying float vA; varying vec3 vC;',
    'void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.05, d) * vA;',
    ' if (a < 0.01) discard; gl_FragColor = vec4(vC, a);', '#include <colorspace_fragment>', '}'
  ].join('\n');

  RC.makePointMaterial = function (additive) {
    return new THREE.ShaderMaterial({
      uniforms: { uScale: RC.pointScale }, vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
  };

  function pointSystem(scene, max, additive) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const pts = new THREE.Points(g, RC.makePointMaterial(additive));
    pts.frustumCulled = false; pts.renderOrder = 6;
    scene.add(pts);
    const P = [];
    for (let i = 0; i < max; i++) P.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, op: 1, grav: 0 });
    let head = 0, alive = 0;
    const tmpC = new THREE.Color();
    return {
      pts,
      emit(x, y, z, vx, vy, vz, color, s, life, op, grav, grow) {
        const i = head; head = (head + 1) % max;
        const p = P[i];
        p.life = life; p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.s0 = s; p.s1 = s * (grow === undefined ? 3 : grow); p.op = op; p.grav = grav;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        tmpC.setHex(color); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
        alive = max;
      },
      update(dt) {
        if (!alive) return;
        let any = 0;
        for (let i = 0; i < max; i++) {
          const p = P[i];
          if (p.life <= 0) { if (alpha[i] !== 0) alpha[i] = 0; continue; }
          any++;
          p.life -= dt;
          if (p.life <= 0) { alpha[i] = 0; continue; }
          const k = 1 - p.life / p.max;
          p.vy -= p.grav * dt; p.vx *= 1 - 1.5 * dt; p.vz *= 1 - 1.5 * dt;
          pos[i * 3] += p.vx * dt; pos[i * 3 + 1] += p.vy * dt; pos[i * 3 + 2] += p.vz * dt;
          size[i] = p.s0 + (p.s1 - p.s0) * k;
          alpha[i] = p.op * (1 - k) * Math.min(1, k * 6 + 0.25);
        }
        g.attributes.position.needsUpdate = true; g.attributes.aColor.needsUpdate = true;
        g.attributes.aSize.needsUpdate = true; g.attributes.aAlpha.needsUpdate = true;
        if (!any) alive = 0;
      },
      clear() { for (let i = 0; i < max; i++) { P[i].life = 0; alpha[i] = 0; } g.attributes.aAlpha.needsUpdate = true; alive = 0; }
    };
  }

  RC.createEffects = function (scene, track) {
    const T = track;
    const smoke = pointSystem(scene, 420, false);
    const glow = pointSystem(scene, 360, true);

    // ---- Bremsspuren als echte Vierecke (folgen auch geneigten Steilkurven) ----
    const SK = 1600;
    const sPos = new Float32Array(SK * 4 * 3);
    const sIdx = new Uint32Array(SK * 6);
    for (let i = 0; i < SK; i++) { const v = i * 4; sIdx.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], i * 6); }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setIndex(new THREE.BufferAttribute(sIdx, 1));
    const sMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const skid = new THREE.Mesh(sGeo, sMat);
    skid.frustumCulled = false; skid.renderOrder = 1;
    scene.add(skid);
    let skHead = 0, skDirty = false;
    function addSkid(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len < 0.05 || len > 3) return;
      const nx = -dz / len * 0.14, nz = dx / len * 0.14;
      const o = skHead * 12;
      sPos[o] = a.x + nx; sPos[o + 1] = a.y + 0.06; sPos[o + 2] = a.z + nz;
      sPos[o + 3] = a.x - nx; sPos[o + 4] = a.y + 0.06; sPos[o + 5] = a.z - nz;
      sPos[o + 6] = b.x + nx; sPos[o + 7] = b.y + 0.06; sPos[o + 8] = b.z + nz;
      sPos[o + 9] = b.x - nx; sPos[o + 10] = b.y + 0.06; sPos[o + 11] = b.z - nz;
      skHead = (skHead + 1) % SK;
      skDirty = true;
    }

    const theme = T.def.theme;
    const dustCol = { garden: 0x8a7a55, desert: 0xe0c08a, city: 0x9a9aaa, snow: 0xffffff, autumn: 0x9a7448, construction: 0xb59a74, toyroom: 0xe8d4b8, skyline: 0x9a9aaa }[theme];
    const smokeCol = (theme === 'city' || theme === 'skyline') ? 0xbfc6ff : theme === 'construction' ? 0xc9b48e : 0xdedede;
    const trail = new Map();
    const q = {};

    function wheel(car, side) {
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const x = car.x - sh * 0.72 + side * ch * 0.66, z = car.z - ch * 0.72 - side * sh * 0.66;
      return { x, z, y: T.query(x, z, q, car.idx).y };
    }

    function carFx(car, dt) {
      let t = trail.get(car);
      if (!t) { t = { l: null, r: null, acc: 0 }; trail.set(car, t); }
      const sliding = car.grounded && car.slip > 3.2;
      const offroad = car.grounded && !car.onRoad && car.speed > 4;
      const dirt = theme === 'construction' && car.grounded && car.speed > 10;
      t.acc += dt;
      const tick = t.acc >= 0.033;
      if (sliding && car.onRoad) {
        if (tick || !t.l) {
          const wl = wheel(car, 1), wr = wheel(car, -1);
          if (t.l) { addSkid(t.l, wl); addSkid(t.r, wr); }
          t.l = wl; t.r = wr;
        }
      } else { t.l = t.r = null; }
      if (!tick) return;
      t.acc = 0;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const rx = car.x - sh * 0.8, rz = car.z - ch * 0.8;
      if (sliding || offroad || dirt || (car.grounded && theme === 'snow' && car.speed > 12)) {
        const col = (offroad || dirt) ? dustCol : (theme === 'snow' ? 0xffffff : smokeCol);
        const n = offroad ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const side = k % 2 ? 0.66 : -0.66;
          smoke.emit(rx + ch * side, car.groundY + 0.3, rz - sh * side, -car.vx * 0.15 + (Math.random() - 0.5) * 2, 0.8 + Math.random(), -car.vz * 0.15 + (Math.random() - 0.5) * 2,
            col, offroad ? 0.9 : 0.7, 0.7 + Math.random() * 0.5, (offroad || dirt) ? 0.4 : 0.35, 0.6);
        }
      }
      if (car.boostT > 0) glow.emit(rx, car.y + 0.5, rz, -car.vx * 0.3, 0.3, -car.vz * 0.3, 0x66f6ff, 0.6, 0.3, 0.7, 0, 0.3);
      // Drift-Funken: blau = Stufe 1, orange = Stufe 2 (Mario-Kart-Mini-Turbo)
      if (car.driftLvl > 0 && car.grounded) {
        const col = car.driftLvl === 2 ? 0xff9a2a : 0x4fb8ff;
        for (const side of [-0.66, 0.66]) {
          glow.emit(rx + ch * side, car.groundY + 0.15, rz - sh * side, (Math.random() - 0.5) * 3 - car.vx * 0.2, 1 + Math.random() * 2, (Math.random() - 0.5) * 3 - car.vz * 0.2, col, 0.32, 0.3, 1, 9, 0.2);
        }
      }
      // Windschatten: weiße Luftlinien
      if (car.drafting) {
        const side = (Math.random() - 0.5) * 2.2;
        glow.emit(car.x + sh * 2 + ch * side, car.y + 0.4 + Math.random() * 0.6, car.z + ch * 2 - sh * side, -car.vx * 0.6, 0, -car.vz * 0.6, 0xffffff, 0.18, 0.25, 0.5, 0, 0.5);
      }
      // E-Puls aktiv: Funkeln
      if (car.pulseT > 0) glow.emit(car.x + (Math.random() - 0.5) * 2, car.y + 0.6 + Math.random(), car.z + (Math.random() - 0.5) * 2, 0, 0.5, 0, 0x9fe8ff, 0.35, 0.25, 1, 0, 0.2);
      if (car.stunT > 0) glow.emit(car.x + (Math.random() - 0.5), car.y + 1.1, car.z + (Math.random() - 0.5), 0, 0.8, 0, 0xffe066, 0.25, 0.35, 1, 0, 0.5);
    }
    function burst(x, y, z, color, n, power, additive) {
      const sys = additive ? glow : smoke;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        sys.emit(x, y + 0.3, z, Math.cos(a) * power * Math.random(), 1 + Math.random() * power * 0.5, Math.sin(a) * power * Math.random(), color, 1.0, 0.6 + Math.random() * 0.6, additive ? 0.9 : 0.5, additive ? 4 : 0.6);
      }
    }
    function sparks(car, n) {
      const i = car.idx, s = Math.sign(car.lat || 1);
      const x = car.x + T.rx[i] * s * 0.7, z = car.z + T.rz[i] * s * 0.7;
      for (let k = 0; k < n; k++) {
        glow.emit(x, car.y + 0.4, z, car.vx * 0.5 + (Math.random() - 0.5) * 5 - T.rx[i] * s * 2, 2 + Math.random() * 3, car.vz * 0.5 + (Math.random() - 0.5) * 5 - T.rz[i] * s * 2,
          Math.random() > 0.5 ? 0xffc040 : 0xfff2a0, 0.3, 0.35 + Math.random() * 0.25, 1, 12, 0.2);
      }
    }

    return {
      emit(x, y, z, vx, vy, vz, color, s, life, op, additive) { (additive ? glow : smoke).emit(x, y, z, vx, vy, vz, color, s, life, op, additive ? 2 : 0.4); },
      update(dt) {
        smoke.update(dt); glow.update(dt);
        if (skDirty) { sGeo.attributes.position.needsUpdate = true; skDirty = false; }
      },
      carFx, sparks,
      landing(car, hard) { burst(car.x, car.groundY, car.z, car.onRoad ? smokeCol : dustCol, hard ? 14 : 7, hard ? 5 : 3); },
      crash(car) { burst(car.x, car.groundY, car.z, smokeCol, 8, 4); },
      boost(car) { burst(car.x, car.y, car.z, 0x66f6ff, 10, 3, true); },
      explosion(x, y, z) { burst(x, y, z, 0xff9a2a, 18, 7, true); burst(x, y, z, 0x555555, 12, 4); },
      pickup(x, y, z) { burst(x, y - 0.3, z, 0xff8af0, 10, 3, true); },
      oilSplash(car) { burst(car.x, car.groundY, car.z, 0x222222, 8, 2.5); },
      shieldBreak(car) { burst(car.x, car.y + 0.5, car.z, 0x66f6ff, 16, 5, true); },
      clear() {
        smoke.clear(); glow.clear();
        sPos.fill(0); sGeo.attributes.position.needsUpdate = true;
        trail.clear();
      },
      prewarm(on) { /* Punkte-Shader werden mit der Szene kompiliert */ }
    };
  };
})(window);
