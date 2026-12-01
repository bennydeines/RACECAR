/* RC RUSH – 3D-Welt pro Strecke (Three.js r158, globales THREE) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

  // ---------------------------------------------------------------------------
  // Themen
  // ---------------------------------------------------------------------------
  const THEMES = {
    garden: {
      skyTop: 0x3d8cf0, skyBottom: 0xd6ecff, fog: 0xcfe6fa, fogNear: 140, fogFar: 520,
      hemiSky: 0xdff1ff, hemiGround: 0x5c8a3a, hemi: 1.6, sun: 0xfff1d6, sunI: 3.0, sunDir: [0.5, 1, 0.35],
      ground: [0x4f9a3c, 0x5fae45, 0x46883a], shoulder: 0x7a6a48, steep: 0x6f8f4a,
      road: '#5a5d63', roadSpeck: '#6c7077', line: '#f4f4f4', center: '#f4f4f4', night: false
    },
    desert: {
      skyTop: 0x4f86d9, skyBottom: 0xffd9a8, fog: 0xf3d2a4, fogNear: 160, fogFar: 600,
      hemiSky: 0xffe9cc, hemiGround: 0xc08a50, hemi: 1.4, sun: 0xffe2b5, sunI: 3.4, sunDir: [-0.4, 1, 0.5],
      ground: [0xd9b27a, 0xe3bf86, 0xcfa56c], shoulder: 0xb88a58, steep: 0xb4653a,
      road: '#6b5b4e', roadSpeck: '#7d6c5d', line: '#f2e3c6', center: '#ffcc33', night: false
    },
    city: {
      skyTop: 0x05061a, skyBottom: 0x2a1650, fog: 0x1a1236, fogNear: 60, fogFar: 330,
      hemiSky: 0x5a6aff, hemiGround: 0x221133, hemi: 0.55, sun: 0x9fb4ff, sunI: 0.7, sunDir: [0.3, 1, -0.4],
      ground: [0x1c2030, 0x20253a, 0x181b28], shoulder: 0x3a3f52, steep: 0x2b2f40,
      road: '#22242c', roadSpeck: '#2d3039', line: '#00f0ff', center: '#ff2bd6', night: true
    },
    snow: {
      skyTop: 0x6f9fd0, skyBottom: 0xeef4fb, fog: 0xe6eef7, fogNear: 110, fogFar: 460,
      hemiSky: 0xffffff, hemiGround: 0x9fb0c4, hemi: 1.5, sun: 0xffffff, sunI: 2.6, sunDir: [0.6, 0.8, -0.3],
      ground: [0xf2f6fb, 0xe6eef7, 0xfafcff], shoulder: 0xcfd9e6, steep: 0x8d97a3,
      road: '#7d838c', roadSpeck: '#9aa1aa', line: '#ffffff', center: '#ffffff', night: false
    }
  };
  RC.THEMES = THEMES;

  const C = (hex) => new THREE.Color(hex);

  // ---------------------------------------------------------------------------
  // Canvas-Texturen
  // ---------------------------------------------------------------------------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 8;
    return t;
  }
  RC.canvasTex = canvasTex;

  function roadTexture(th) {
    return canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = th.road; g.fillRect(0, 0, w, h);
      const rnd = RC.rng(7);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = rnd() > 0.5 ? th.roadSpeck : 'rgba(0,0,0,0.18)';
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      // Fahrspur-Abnutzung
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(w * 0.22, 0, w * 0.12, h); g.fillRect(w * 0.66, 0, w * 0.12, h);
      // Randlinien
      g.fillStyle = th.line;
      g.fillRect(w * 0.025, 0, w * 0.03, h);
      g.fillRect(w * 0.945, 0, w * 0.03, h);
      // Mittellinie gestrichelt
      g.fillStyle = th.center;
      g.fillRect(w * 0.49, 0, w * 0.02, h * 0.5);
    }, true);
  }
  function curbTexture() {
    return canvasTex(32, 64, (g, w, h) => {
      g.fillStyle = '#e8312a'; g.fillRect(0, 0, w, h / 2);
      g.fillStyle = '#f5f5f5'; g.fillRect(0, h / 2, w, h / 2);
    }, true);
  }
  function chevronTexture() {
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#ffcc00'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#151515';
      for (let i = -2; i < 4; i++) {
        g.beginPath();
        const y = i * 48;
        g.moveTo(0, y + 40); g.lineTo(w / 2, y); g.lineTo(w, y + 40);
        g.lineTo(w, y + 64); g.lineTo(w / 2, y + 24); g.lineTo(0, y + 64); g.closePath(); g.fill();
      }
    }, true);
  }
  function checkerTexture(nx, ny) {
    return canvasTex(nx * 16, ny * 16, (g) => {
      for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
        g.fillStyle = (x + y) % 2 ? '#111' : '#fafafa'; g.fillRect(x * 16, y * 16, 16, 16);
      }
    }, false);
  }
  function bannerTexture(text, night) {
    return canvasTex(1024, 128, (g, w, h) => {
      g.fillStyle = night ? '#0b0b1e' : '#111'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) for (let y = 0; y < 32; y += 16) {
        g.fillStyle = ((x / 32 + y / 16) % 2) ? '#fff' : '#111';
        g.fillRect(x, y, 32, 16); g.fillRect(x, h - 32 + y, 32, 16);
      }
      g.fillStyle = night ? '#00f0ff' : '#ffcc00';
      g.font = 'italic 900 64px system-ui, Segoe UI, Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 2);
    }, false);
  }
  function windowTexture(seed) {
    return canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#000000'; g.fillRect(0, 0, w, h);
      const rnd = RC.rng(seed);
      for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 14) {
        const r = rnd();
        g.fillStyle = r > 0.62 ? (rnd() > 0.5 ? '#ffd27a' : '#9fe8ff') : r > 0.5 ? '#ff6ad5' : '#0c0f1a';
        g.fillRect(x, y, 8, 10);
      }
    }, true);
  }
  function glowTexture() {
    return canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, false);
  }
  RC.glowTexture = glowTexture;

  // ---------------------------------------------------------------------------
  // Band entlang der Strecke (Straße, Curbs, Neon …)
  // yfn(i, off) -> y; vScale: Meter pro Texturwiederholung
  // ---------------------------------------------------------------------------
  function ribbon(T, offA, offB, yfn, vScale, from, to) {
    const N = T.N;
    if (from === undefined) { from = 0; to = N; } // geschlossen
    const closed = (to - from) >= N;
    const count = closed ? N + 1 : (to - from + 1);
    const pos = new Float32Array(count * 2 * 3), uv = new Float32Array(count * 2 * 2);
    for (let k = 0; k < count; k++) {
      const i = (from + k) % N;
      const s = (from + k) * T.step;
      for (let side = 0; side < 2; side++) {
        const off = side === 0 ? offA : offB;
        const o = (k * 2 + side);
        pos[o * 3] = T.px[i] + T.rx[i] * off;
        pos[o * 3 + 1] = yfn(i, off);
        pos[o * 3 + 2] = T.pz[i] + T.rz[i] * off;
        uv[o * 2] = side; uv[o * 2 + 1] = s / vScale;
      }
    }
    const idx = [];
    for (let k = 0; k < count - 1; k++) {
      const a = k * 2, b = k * 2 + 1, c = (k + 1) * 2, d = (k + 1) * 2 + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // Normalen nach oben ausrichten, falls Wicklung falsch herum
    const nrm = geo.attributes.normal;
    let sumY = 0; for (let i = 0; i < nrm.count; i++) sumY += nrm.getY(i);
    if (sumY < 0) {
      for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      geo.setIndex(idx); geo.computeVertexNormals();
    }
    return geo;
  }

  // ---------------------------------------------------------------------------
  // Welt aufbauen
  // ---------------------------------------------------------------------------
  RC.buildWorld = function (T) {
    const th = THEMES[T.def.theme];
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    scene.background = C(th.fog);
    const rnd = RC.rng(T.def.id.length * 977 + T.N);
    const world = { scene, theme: th, obstacles: [], updaters: [], night: th.night, disposables: [] };

    // ---- Himmel ----
    const skyGeo = new THREE.SphereGeometry(1800, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: C(th.skyTop) }, bottom: { value: C(th.skyBottom) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0); }',
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.renderOrder = -10; sky.frustumCulled = false;
    scene.add(sky);
    world.sky = sky;
    if (th.night) {
      const n = 1400, sp = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const u = rnd() * Math.PI * 2, v = Math.acos(rnd() * 0.95);
        sp[i * 3] = Math.sin(v) * Math.cos(u) * 1500; sp[i * 3 + 1] = Math.cos(v) * 1500 + 50; sp[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 1500;
      }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
      stars.frustumCulled = false; sky.add(stars);
    }

    // ---- Licht ----
    const hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemi);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(th.sun, th.sunI);
    const sd = new THREE.Vector3().fromArray(th.sunDir).normalize();
    world.sunDir = sd;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun); scene.add(sun.target);
    world.sun = sun;

    // ---- Gelände ----
    const b = T.bounds;
    const EXT = 160, GS = 2;
    const x0 = b.minX - EXT, x1 = b.maxX + EXT, z0 = b.minZ - EXT, z1 = b.maxZ + EXT;
    const nx = Math.ceil((x1 - x0) / GS) + 1, nz = Math.ceil((z1 - z0) / GS) + 1;
    const tpos = new Float32Array(nx * nz * 3), tcol = new Float32Array(nx * nz * 3);
    const q = {};
    const gcols = th.ground.map(C), shoulder = C(th.shoulder), steep = C(th.steep);
    const tmpC = new THREE.Color();
    const heights = new Float32Array(nx * nz);
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const x = x0 + ix * GS, z = z0 + iz * GS;
      const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
      let y, ad = 999;
      if (inside) {
        T.query(x, z, q); ad = Math.abs(q.d);
        y = ad <= T.hw + T.CURB + 0.6 ? q.roadY - 0.15 : T.terrainAt(x, z);
      } else {
        // sanfter Übergang nach außen
        const ex = Math.max(b.minX - x, x - b.maxX, 0), ez = Math.max(b.minZ - z, z - b.maxZ, 0);
        const e = Math.min(1, Math.hypot(ex, ez) / 20);
        const cx = Math.max(b.minX, Math.min(b.maxX, x)), cz = Math.max(b.minZ, Math.min(b.maxZ, z));
        y = T.terrainAt(cx, cz) * (1 - e) + T.baseTerrain(x, z) * e;
        // Ränder ansteigen lassen (Kessel-Effekt, verdeckt den Horizont-Rand)
        const far = Math.max(0, Math.hypot(ex, ez) - 60);
        y += far * far * 0.004 * (T.def.theme === 'city' ? 0 : 1);
      }
      const k = iz * nx + ix;
      heights[k] = y;
      tpos[k * 3] = x; tpos[k * 3 + 1] = y; tpos[k * 3 + 2] = z;
      // Farbe
      const n = rnd();
      tmpC.copy(gcols[Math.floor(n * gcols.length) % gcols.length]);
      if (ad < T.hw + T.CURB + 2.5) tmpC.lerp(shoulder, 0.75);
      else if (T.def.theme === 'city' && ad < T.hw + T.CURB + 7) tmpC.copy(shoulder).multiplyScalar(0.9 + n * 0.2);
      tcol[k * 3] = tmpC.r; tcol[k * 3 + 1] = tmpC.g; tcol[k * 3 + 2] = tmpC.b;
    }
    // Steile Flächen einfärben
    for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
      const k = iz * nx + ix;
      const sx = (heights[k + 1] - heights[k - 1]) / (2 * GS), sz = (heights[k + nx] - heights[k - nx]) / (2 * GS);
      const s = Math.hypot(sx, sz);
      if (s > 0.45) {
        tmpC.setRGB(tcol[k * 3], tcol[k * 3 + 1], tcol[k * 3 + 2]).lerp(steep, Math.min(1, (s - 0.45) * 2.5));
        tcol[k * 3] = tmpC.r; tcol[k * 3 + 1] = tmpC.g; tcol[k * 3 + 2] = tmpC.b;
      }
    }
    const tidx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let p = 0;
    for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix, b2 = a + 1, c = a + nx, d = c + 1;
      tidx[p++] = a; tidx[p++] = c; tidx[p++] = b2; tidx[p++] = b2; tidx[p++] = c; tidx[p++] = d;
    }
    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
    tgeo.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
    tgeo.setIndex(new THREE.BufferAttribute(tidx, 1));
    tgeo.computeVertexNormals();
    const terrain = new THREE.Mesh(tgeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    terrain.receiveShadow = true;
    scene.add(terrain);

    // ---- Straße ----
    const roadTex = roadTexture(th);
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: th.night ? 0.55 : 0.9, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const road = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i) => T.py[i] + T.pr[i] + 0.02, T.def.width * 2), roadMat);
    road.receiveShadow = true;
    scene.add(road);

    // Curbs
    const curbTex = curbTexture();
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    [[-T.hw - T.CURB, -T.hw], [T.hw, T.hw + T.CURB]].forEach(([a, c]) => {
      const m = new THREE.Mesh(ribbon(T, a, c, (i, off) => T.py[i] + 0.05 + (Math.abs(off) > T.hw + 0.1 ? -0.03 : 0), 3), curbMat);
      m.receiveShadow = true; scene.add(m);
    });

    // Rampen
    const chev = chevronTexture();
    const rampTopMat = new THREE.MeshStandardMaterial({ map: chev, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const rampSideMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8 });
    T.rampInfo.forEach(r => {
      const from = r.start, to = r.start + r.len;
      const top = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i) => T.py[i] + T.pr[i] + 0.04, 4, from, to), rampTopMat);
      top.castShadow = true; top.receiveShadow = true; scene.add(top);
      // Seitenwände + Abrisskante
      const verts = [];
      const pushQuad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => { verts.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz); };
      for (let k = from; k < to; k++) {
        const i = k % T.N, j = (k + 1) % T.N;
        [-T.hw, T.hw].forEach(off => {
          const ax = T.px[i] + T.rx[i] * off, az = T.pz[i] + T.rz[i] * off;
          const bx = T.px[j] + T.rx[j] * off, bz = T.pz[j] + T.rz[j] * off;
          pushQuad(ax, T.py[i] + 0.02, az, bx, T.py[j] + 0.02, bz, bx, T.py[j] + T.pr[j] + 0.04, bz, ax, T.py[i] + T.pr[i] + 0.04, az);
        });
      }
      const e = to % T.N;
      const lx = T.px[e] - T.rx[e] * T.hw, lz = T.pz[e] - T.rz[e] * T.hw, rx2 = T.px[e] + T.rx[e] * T.hw, rz2 = T.pz[e] + T.rz[e] * T.hw;
      pushQuad(lx, T.py[e] + 0.02, lz, rx2, T.py[e] + 0.02, rz2, rx2, T.py[e] + T.pr[e] + 0.04, rz2, lx, T.py[e] + T.pr[e] + 0.04, lz);
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); sg.computeVertexNormals();
      const sm = new THREE.Mesh(sg, rampSideMat); sm.material.side = THREE.DoubleSide; sm.castShadow = true; scene.add(sm);
    });

    // Start/Ziel-Linie + Startaufstellung
    const lineGeo = ribbon(T, -T.hw, T.hw, (i) => T.py[i] + 0.035, 1, 0, 2);
    const ck = checkerTexture(16, 2);
    const line = new THREE.Mesh(lineGeo, new THREE.MeshStandardMaterial({ map: ck, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.receiveShadow = true; scene.add(line);
    const gridMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    [-3, 3].forEach(lat => {
      const i = (T.N - 6) % T.N;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.3), gridMat);
      g.position.set(T.px[i] + T.rx[i] * lat, T.py[i] + 0.04, T.pz[i] + T.rz[i] * lat);
      g.rotation.set(-Math.PI / 2, 0, 0); g.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), T.headingAt(i));
      scene.add(g);
    });
    // Torbogen
    {
      const i = 1, hgt = 6.5, off = T.hw + T.CURB + 1.0;
      const pillarMat = new THREE.MeshStandardMaterial({ color: th.night ? 0x222233 : 0xdddddd, roughness: 0.5, metalness: 0.3, emissive: th.night ? 0x00f0ff : 0x000000, emissiveIntensity: th.night ? 0.25 : 0 });
      const yb = T.py[i];
      [-off, off].forEach(o => {
        const pl = new THREE.Mesh(new THREE.BoxGeometry(0.8, hgt, 0.8), pillarMat);
        pl.position.set(T.px[i] + T.rx[i] * o, yb + hgt / 2, T.pz[i] + T.rz[i] * o);
        pl.castShadow = true; scene.add(pl);
        world.obstacles.push({ x: pl.position.x, z: pl.position.z, r: 0.6 });
      });
      const btex = bannerTexture('RC RUSH  •  ' + T.def.name.toUpperCase(), th.night);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 0.8, 1.6, 0.4),
        [pillarMat, pillarMat, pillarMat, pillarMat, new THREE.MeshBasicMaterial({ map: btex }), new THREE.MeshBasicMaterial({ map: btex })]);
      banner.position.set(T.px[i], yb + hgt - 0.6, T.pz[i]);
      banner.rotation.y = T.headingAt(i);
      banner.castShadow = true; scene.add(banner);
    }

    // ---- Neon / Laternen in der Stadt ----
    if (T.def.theme === 'city') {
      const neonL = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
      const neonR = new THREE.MeshBasicMaterial({ color: 0xff2bd6, side: THREE.DoubleSide });
      [[-1, neonL], [1, neonR]].forEach(([s, mat]) => {
        const off = s * (T.hw + T.CURB + 0.25);
        // senkrechtes Band: Offsets gleich, y unterschiedlich -> wir bauen manuell
        const N = T.N, pos = new Float32Array((N + 1) * 2 * 3), idx = [];
        for (let k = 0; k <= N; k++) {
          const i = k % N;
          const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off, y = T.py[i];
          pos.set([x, y + 0.05, z, x, y + 0.35, z], k * 6);
          if (k < N) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
        scene.add(new THREE.Mesh(g, mat));
      });
    }

    // ---- Deko & Hindernisse ----
    const dummy = new THREE.Object3D();
    function scatter(count, minRoadDist, maxSteep, cb, allowOutside) {
      let placed = 0, tries = 0;
      while (placed < count && tries < count * 30) {
        tries++;
        const out = allowOutside && rnd() < 0.45;
        const m = out ? EXT * 0.8 : 0;
        const x = b.minX - m + rnd() * (b.maxX - b.minX + 2 * m);
        const z = b.minZ - m + rnd() * (b.maxZ - b.minZ + 2 * m);
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        if (out && inside) continue;
        T.query(x, z, q);
        if (Math.abs(q.d) < minRoadDist) continue;
        const y = inside ? T.terrainAt(x, z) : heightOutside(x, z);
        if (inside) {
          const s = Math.hypot(T.terrainAt(x + 1, z) - T.terrainAt(x - 1, z), T.terrainAt(x, z + 1) - T.terrainAt(x, z - 1)) / 2;
          if (s > maxSteep) continue;
        }
        cb(x, y, z, inside);
        placed++;
      }
    }
    function heightOutside(x, z) {
      const fx = Math.max(0, Math.min(nx - 1, Math.round((x - x0) / GS)));
      const fz = Math.max(0, Math.min(nz - 1, Math.round((z - z0) / GS)));
      return heights[fz * nx + fx];
    }
    world.heightOutside = heightOutside;

    function instanced(geo, mat, list, shadow) {
      if (!list.length) return null;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, k) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        dummy.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
        dummy.updateMatrix();
        m.setMatrixAt(k, dummy.matrix);
        if (it.c !== undefined) m.setColorAt(k, C(it.c));
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = !!shadow; m.receiveShadow = true;
      scene.add(m);
      return m;
    }
    const obstacle = (x, z, r, y, h) => world.obstacles.push({ x, z, r, y, h });
    const minD = T.hw + T.CURB + 5;
    const theme = T.def.theme;

    if (theme === 'garden') {
      const trunks = [], crowns = [], bushes = [], flowers = [];
      scatter(150, minD + 2, 0.6, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 0.9;
        trunks.push({ x, y: y + 1.6 * s, z, s, sy: s });
        crowns.push({ x, y: y + (3.6 + rnd()) * s, z, s: s * (1.9 + rnd() * 0.6), ry: rnd() * 6, c: [0x2f7d32, 0x3f8f3a, 0x4a9d3f, 0x2c6b2e][Math.floor(rnd() * 4)] });
        if (inside) obstacle(x, z, 0.45 * s);
      }, true);
      scatter(160, minD - 1, 0.7, (x, y, z) => { bushes.push({ x, y: y + 0.3, z, s: 0.7 + rnd() * 0.9, ry: rnd() * 6, c: [0x3c8d2f, 0x5aa53a, 0x2f7a2a][Math.floor(rnd() * 3)] }); }, true);
      scatter(400, T.hw + T.CURB + 2, 0.7, (x, y, z) => { flowers.push({ x, y: y + 0.25, z, s: 0.25 + rnd() * 0.15, c: [0xff4d6d, 0xffd23f, 0xffffff, 0xb15cff, 0xff8c42][Math.floor(rnd() * 5)] }); }, false);
      instanced(new THREE.CylinderGeometry(0.25, 0.4, 3.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), trunks, true);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), crowns, true);
      instanced(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({ flatShading: true }), bushes, true);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), flowers, false);
      // Riesen-Fußball und Gartenzwerg-Pilze als RC-Maßstab
      const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, flatShading: true });
      scatter(3, minD + 4, 0.3, (x, y, z, inside) => {
        const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 1), ballMat);
        ball.position.set(x, y + 2.7, z); ball.castShadow = true; scene.add(ball);
        if (inside) obstacle(x, z, 2.8);
      }, false);
      const capMat = new THREE.MeshLambertMaterial({ color: 0xe53935, flatShading: true }), stemMat = new THREE.MeshLambertMaterial({ color: 0xf3ead8 });
      scatter(10, minD + 2, 0.4, (x, y, z, inside) => {
        const s = 1 + rnd() * 1.2;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 1.6 * s, 8), stemMat); st.position.set(x, y + 0.8 * s, z); st.castShadow = true; scene.add(st);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat); cap.position.set(x, y + 1.5 * s, z); cap.castShadow = true; scene.add(cap);
        if (inside) obstacle(x, z, 0.5 * s);
      }, false);
    } else if (theme === 'desert') {
      const cacti = [], arms = [], rocks = [];
      scatter(140, minD, 0.5, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 0.8;
        cacti.push({ x, y: y + 2.2 * s, z, s, sy: s });
        if (rnd() > 0.3) arms.push({ x: x + 0.7 * s, y: y + 2.6 * s, z, s: s * 0.6, rz: -0.2 });
        if (rnd() > 0.5) arms.push({ x: x - 0.7 * s, y: y + 2.0 * s, z, s: s * 0.5, rz: 0.2 });
        if (inside) obstacle(x, z, 0.5 * s);
      }, true);
      scatter(180, minD - 2, 0.9, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 2.2;
        rocks.push({ x, y: y + s * 0.3, z, s, sy: s * (0.5 + rnd() * 0.5), ry: rnd() * 6, c: [0xb4653a, 0xa0522d, 0xc9824f][Math.floor(rnd() * 3)] });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.6);
      }, true);
      const cactMat = new THREE.MeshLambertMaterial({ color: 0x3f8f45, flatShading: true });
      instanced(new THREE.CylinderGeometry(0.45, 0.5, 4.4, 7), cactMat, cacti, true);
      instanced(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 6), cactMat, arms, true);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), rocks, true);
      // Tafelberge am Horizont
      const mesaMat = new THREE.MeshLambertMaterial({ color: 0xc0703f, flatShading: true });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + rnd() * 0.3, r = 420 + rnd() * 160;
        const cx = (b.minX + b.maxX) / 2 + Math.cos(a) * r, cz = (b.minZ + b.maxZ) / 2 + Math.sin(a) * r;
        const h = 40 + rnd() * 70, w = 40 + rnd() * 60;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.8, w, h, 7), mesaMat);
        m.position.set(cx, h / 2 - 5, cz); scene.add(m);
      }
    } else if (theme === 'city') {
      const lamps = [], heads = [];
      for (let i = 0; i < T.N; i += 22) {
        [-1, 1].forEach(s => {
          const off = s * (T.hw + T.CURB + 2.5);
          const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off, y = T.py[i];
          lamps.push({ x, y: y + 3, z });
          heads.push({ x, y: y + 6.1, z, c: s < 0 ? 0x00f0ff : 0xff2bd6 });
          obstacle(x, z, 0.25);
        });
      }
      instanced(new THREE.CylinderGeometry(0.12, 0.16, 6, 6), new THREE.MeshStandardMaterial({ color: 0x333344, metalness: 0.6, roughness: 0.4 }), lamps, true);
      instanced(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), heads, false);
      // Leucht-Halos der Laternen
      const glow = glowTexture();
      heads.forEach(h => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: h.c, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        sp.position.set(h.x, h.y, h.z); sp.scale.set(3.2, 3.2, 1); scene.add(sp);
      });
      // Gebäude
      const tex = [windowTexture(3), windowTexture(9), windowTexture(21)];
      const bodyCols = [0x1b1f33, 0x22263d, 0x15182a, 0x2a2140];
      let made = 0, tries = 0;
      while (made < 110 && tries < 4000) {
        tries++;
        const w = 10 + rnd() * 16, d = 10 + rnd() * 16, h = 12 + rnd() * 60;
        const outside = rnd() < 0.6, mm = outside ? EXT * 0.9 : 0;
        const x = b.minX - mm + rnd() * (b.maxX - b.minX + 2 * mm), z = b.minZ - mm + rnd() * (b.maxZ - b.minZ + 2 * mm);
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        T.query(x, z, q);
        const need = T.hw + T.CURB + Math.hypot(w, d) / 2 + 4;
        if (Math.abs(q.d) < need) continue;
        // Überlappung vermeiden
        if (world.obstacles.some(o => o.bld && Math.hypot(o.x - x, o.z - z) < o.r + Math.max(w, d) * 0.6)) continue;
        const geo = new THREE.BoxGeometry(w, h, d);
        // UVs auf Gebäudegröße skalieren (Fensterraster bleibt gleich groß)
        const uv = geo.attributes.uv, nrm = geo.attributes.normal;
        for (let k = 0; k < uv.count; k++) {
          const ny = Math.abs(nrm.getY(k)) > 0.5, nxs = Math.abs(nrm.getX(k)) > 0.5;
          const sw = ny ? 0 : (nxs ? d : w) / 9, sh = ny ? 0 : h / 18;
          uv.setXY(k, uv.getX(k) * sw, uv.getY(k) * sh);
        }
        const t = tex[Math.floor(rnd() * tex.length)];
        const mat = new THREE.MeshStandardMaterial({ color: bodyCols[Math.floor(rnd() * bodyCols.length)], map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.7, metalness: 0.2 });
        const bm = new THREE.Mesh(geo, mat);
        const y = inside ? T.terrainAt(x, z) : heightOutside(x, z);
        bm.position.set(x, y + h / 2 - 0.5, z);
        bm.castShadow = inside; bm.receiveShadow = true;
        scene.add(bm);
        // Dach-Neon
        if (rnd() > 0.5) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.4, d + 0.3), new THREE.MeshBasicMaterial({ color: rnd() > 0.5 ? 0x00f0ff : 0xff2bd6 }));
          edge.position.set(x, y + h - 0.3, z); scene.add(edge);
        }
        world.obstacles.push({ x, z, r: Math.max(w, d) * 0.6, bld: true, skip: !inside });
        made++;
      }
      world.obstacles = world.obstacles.filter(o => !o.skip);
    } else if (theme === 'snow') {
      const trunks = [], cones1 = [], cones2 = [], caps = [], rocks = [];
      scatter(260, minD + 1, 0.7, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 1.0;
        trunks.push({ x, y: y + 0.8 * s, z, s });
        cones1.push({ x, y: y + 2.6 * s, z, s, ry: rnd() * 6 });
        cones2.push({ x, y: y + 4.2 * s, z, s: s * 0.75, ry: rnd() * 6 });
        caps.push({ x, y: y + 5.3 * s, z, s: s * 0.45, ry: rnd() * 6 });
        if (inside) obstacle(x, z, 0.5 * s);
      }, true);
      scatter(110, minD - 2, 1.0, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 1.8;
        rocks.push({ x, y: y + s * 0.25, z, s, sy: s * 0.6, ry: rnd() * 6 });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.5);
      }, true);
      instanced(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), new THREE.MeshLambertMaterial({ color: 0x5a3b22 }), trunks, true);
      const pineMat = new THREE.MeshLambertMaterial({ color: 0x1f5a3a, flatShading: true });
      instanced(new THREE.ConeGeometry(2.0, 3.2, 7), pineMat, cones1, true);
      instanced(new THREE.ConeGeometry(2.0, 3.0, 7), pineMat, cones2, true);
      instanced(new THREE.ConeGeometry(2.0, 2.0, 7), new THREE.MeshLambertMaterial({ color: 0xf5f9ff, flatShading: true }), caps, true);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7d8792, flatShading: true }), rocks, true);
      // Berge am Horizont
      const mMat = new THREE.MeshLambertMaterial({ color: 0x8796a8, flatShading: true });
      const sMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + rnd() * 0.25, r = 460 + rnd() * 200;
        const cx = (b.minX + b.maxX) / 2 + Math.cos(a) * r, cz = (b.minZ + b.maxZ) / 2 + Math.sin(a) * r;
        const h = 90 + rnd() * 150, w = 80 + rnd() * 90;
        const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), mMat); m.position.set(cx, h / 2 - 10, cz); m.rotation.y = rnd() * 6; scene.add(m);
        const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.36, h * 0.36, 6), sMat); s.position.set(cx, h - 10 - h * 0.18 + 0.5, cz); s.rotation.y = m.rotation.y; scene.add(s);
      }
      // Schneefall
      const n = 1800, sp = new Float32Array(n * 3), seeds = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { seeds[i * 3] = rnd() * 120; seeds[i * 3 + 1] = rnd() * 50; seeds[i * 3 + 2] = rnd() * 120; }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }));
      snow.frustumCulled = false; scene.add(snow);
      let st = 0;
      world.snow = {
        tick(dt) { st += dt; },
        place(cam) {
          const pa = sg.attributes.position.array;
          for (let i = 0; i < n; i++) {
            let wx = seeds[i * 3] + Math.sin(st * 0.7 + i) * 1.5, wy = seeds[i * 3 + 1] - st * 2.2, wz = seeds[i * 3 + 2] + st * 0.8;
            const mx = ((wx - cam.x) % 120 + 180) % 120 - 60, my = ((wy - cam.y) % 50 + 75) % 50 - 25, mz = ((wz - cam.z) % 120 + 180) % 120 - 60;
            pa[i * 3] = cam.x + mx; pa[i * 3 + 1] = cam.y + my; pa[i * 3 + 2] = cam.z + mz;
          }
          sg.attributes.position.needsUpdate = true;
        }
      };
    }

    // ---- Randbegrenzung (sichtbar) ----
    {
      const posts = [];
      const add = (x, z) => { posts.push({ x, y: T.terrainAt(x, z) + 0.6, z }); };
      for (let x = b.minX + 2; x <= b.maxX - 2; x += 4) { add(x, b.minZ + 1.5); add(x, b.maxZ - 1.5); }
      for (let z = b.minZ + 2; z <= b.maxZ - 2; z += 4) { add(b.minX + 1.5, z); add(b.maxX - 1.5, z); }
      const col = theme === 'city' ? 0xff2bd6 : theme === 'snow' ? 0xd23c3c : theme === 'desert' ? 0x8a5a3a : 0xf2f2f2;
      const mat = theme === 'city' ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col });
      instanced(new THREE.BoxGeometry(0.4, 1.2, 0.4), mat, posts, false);
    }

    // ---- Pylonen (umfahrbar, fliegen weg) ----
    const coneList = T.cones.map(c => ({ x0: c.x, z0: c.z, x: c.x, z: c.z, y: T.height(c.x, c.z), vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, ry: rnd() * 6, wx: 0, wz: 0, active: false }));
    coneList.forEach(c => { c.y0 = c.y; });
    const coneMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5, emissive: th.night ? 0xff6a00 : 0x000000, emissiveIntensity: 0.4 }), Math.max(1, coneList.length));
    const coneBase = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: 0x222222 }), Math.max(1, coneList.length));
    coneMesh.castShadow = true; coneBase.castShadow = true;
    coneMesh.frustumCulled = false; coneBase.frustumCulled = false;
    coneMesh.count = coneBase.count = coneList.length;
    scene.add(coneMesh); scene.add(coneBase);
    const cm = new THREE.Matrix4(), cb2 = new THREE.Matrix4(), off1 = new THREE.Matrix4().makeTranslation(0, 0.49, 0), off2 = new THREE.Matrix4().makeTranslation(0, 0.04, 0);
    const cq = new THREE.Quaternion(), ce = new THREE.Euler(), cpos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    function writeCones() {
      coneList.forEach((c, k) => {
        ce.set(c.rx, c.ry, c.rz); cq.setFromEuler(ce); cpos.set(c.x, c.y, c.z);
        cm.compose(cpos, cq, one);
        cb2.copy(cm).multiply(off2); cm.multiply(off1);
        coneMesh.setMatrixAt(k, cm); coneBase.setMatrixAt(k, cb2);
      });
      coneMesh.instanceMatrix.needsUpdate = true; coneBase.instanceMatrix.needsUpdate = true;
    }
    writeCones();
    world.cones = {
      list: coneList,
      reset() { coneList.forEach(c => { c.x = c.x0; c.z = c.z0; c.y = c.y0; c.vx = c.vy = c.vz = 0; c.rx = c.rz = 0; c.wx = c.wz = 0; c.active = false; }); writeCones(); },
      // gibt Anzahl Treffer zurück
      update(dt, cars) {
        let hits = 0, any = false;
        for (const c of coneList) {
          for (const car of cars) {
            const dx = c.x - car.x, dz = c.z - car.z;
            if (dx * dx + dz * dz < 1.3 * 1.3 && Math.abs(car.y - c.y) < 1.5 && car.speed > 1.5) {
              const d = Math.hypot(dx, dz) || 0.01;
              const sp = car.speed;
              c.vx = car.vx * 0.9 + dx / d * sp * 0.35; c.vz = car.vz * 0.9 + dz / d * sp * 0.35;
              c.vy = 2.5 + sp * 0.18;
              c.wx = (rnd() - 0.5) * 18; c.wz = (rnd() - 0.5) * 18;
              c.x += dx / d * 0.4; c.z += dz / d * 0.4;
              if (!c.active) hits++;
              c.active = true;
            }
          }
          if (!c.active) continue;
          any = true;
          c.vy -= 9.81 * dt;
          c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
          c.rx += c.wx * dt; c.rz += c.wz * dt;
          const gy = T.height(c.x, c.z);
          if (c.y < gy) {
            c.y = gy; c.vy = Math.abs(c.vy) * 0.3;
            c.vx *= 0.7; c.vz *= 0.7; c.wx *= 0.6; c.wz *= 0.6;
            if (Math.abs(c.vy) < 0.6 && Math.hypot(c.vx, c.vz) < 0.4) {
              c.vy = 0; c.vx = c.vz = 0; c.wx = c.wz = 0;
              // umgefallen liegen lassen
              c.rx = Math.round(c.rx / (Math.PI / 2)) * (Math.PI / 2);
              c.rz = Math.round(c.rz / (Math.PI / 2)) * (Math.PI / 2);
              c.active = false;
            }
          }
        }
        if (any || hits) writeCones();
        return hits;
      }
    };

    world.obstacleGrid = RC.buildObstacleGrid(world.obstacles, 20);

    // Sonne/Schatten auf Fokuspunkt setzen (pro Viewport aufgerufen)
    world.focus = function (pos, camPos) {
      sun.target.position.set(pos.x, pos.y, pos.z);
      sun.position.set(pos.x + sd.x * 150, pos.y + sd.y * 150, pos.z + sd.z * 150);
      sun.target.updateMatrixWorld();
      sky.position.copy(camPos);
      if (world.snow) world.snow.place(camPos);
    };

    world.dispose = function () {
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(m => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); });
        }
      });
    };
    return world;
  };
})(window);
