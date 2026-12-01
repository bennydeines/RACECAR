/* RC RUSH – 3D-Welt pro Strecke (Three.js r158, globales THREE) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['world'] = 3;

  const THEMES = {
    garden: {
      skyTop: 0x3d8cf0, skyBottom: 0xd6ecff, fog: 0xcfe6fa, fogNear: 140, fogFar: 520,
      hemiSky: 0xdff1ff, hemiGround: 0x5c8a3a, hemi: 1.6, sun: 0xfff1d6, sunI: 3.0, sunDir: [0.5, 1, 0.35],
      ground: [0x4f9a3c, 0x5fae45, 0x46883a], shoulder: 0x7a6a48, steep: 0x6f8f4a,
      road: '#5a5d63', roadSpeck: '#6c7077', line: '#f4f4f4', center: '#f4f4f4', night: false
    },
    autumn: {
      skyTop: 0x5b8fd6, skyBottom: 0xffe2bd, fog: 0xf1d9b8, fogNear: 110, fogFar: 470,
      hemiSky: 0xffe9cc, hemiGround: 0x7a5a2a, hemi: 1.5, sun: 0xffd9a0, sunI: 2.9, sunDir: [-0.6, 0.75, 0.4],
      ground: [0x8f9a3c, 0xa07a34, 0xb8682c, 0x7f8c36], shoulder: 0x6e5236, steep: 0x7a5a3a,
      road: '#54565b', roadSpeck: '#66686e', line: '#f4f4f4', center: '#ffd23f', night: false
    },
    desert: {
      skyTop: 0x4f86d9, skyBottom: 0xffd9a8, fog: 0xf3d2a4, fogNear: 160, fogFar: 600,
      hemiSky: 0xffe9cc, hemiGround: 0xc08a50, hemi: 1.4, sun: 0xffe2b5, sunI: 3.4, sunDir: [-0.4, 1, 0.5],
      ground: [0xd9b27a, 0xe3bf86, 0xcfa56c], shoulder: 0xb88a58, steep: 0xb4653a,
      road: '#6b5b4e', roadSpeck: '#7d6c5d', line: '#f2e3c6', center: '#ffcc33', night: false
    },
    construction: {
      skyTop: 0x5d9be0, skyBottom: 0xe6eef3, fog: 0xdde4e8, fogNear: 140, fogFar: 520,
      hemiSky: 0xeef6ff, hemiGround: 0x8a6c48, hemi: 1.5, sun: 0xfff0d8, sunI: 3.1, sunDir: [0.45, 1, -0.4],
      ground: [0x9b7b55, 0xa8865c, 0x8e6f4b], shoulder: 0x7d6448, steep: 0x7a5c3e,
      road: '#8a7458', roadSpeck: '#9e8865', line: '#c9b48e', center: null, night: false, tracks: true
    },
    city: {
      skyTop: 0x05061a, skyBottom: 0x2a1650, fog: 0x1a1236, fogNear: 60, fogFar: 330,
      hemiSky: 0x5a6aff, hemiGround: 0x221133, hemi: 0.55, sun: 0x9fb4ff, sunI: 0.7, sunDir: [0.3, 1, -0.4],
      ground: [0x1c2030, 0x20253a, 0x181b28], shoulder: 0x3a3f52, steep: 0x2b2f40,
      road: '#22242c', roadSpeck: '#2d3039', line: '#00f0ff', center: '#ff2bd6', night: true
    },
    skyline: {
      skyTop: 0x060818, skyBottom: 0x3a1d5c, fog: 0x1d1538, fogNear: 110, fogFar: 560,
      hemiSky: 0x6a7aff, hemiGround: 0x24113a, hemi: 0.65, sun: 0xa8bcff, sunI: 0.8, sunDir: [-0.3, 1, 0.4],
      ground: [0x111320], shoulder: 0x111320, steep: 0x111320,
      road: '#1b1d25', roadSpeck: '#262934', line: '#00f0ff', center: '#ff2bd6', night: true
    },
    snow: {
      skyTop: 0x6f9fd0, skyBottom: 0xeef4fb, fog: 0xe6eef7, fogNear: 110, fogFar: 460,
      hemiSky: 0xffffff, hemiGround: 0x9fb0c4, hemi: 1.5, sun: 0xffffff, sunI: 2.6, sunDir: [0.6, 0.8, -0.3],
      ground: [0xf2f6fb, 0xe6eef7, 0xfafcff], shoulder: 0xcfd9e6, steep: 0x8d97a3,
      road: '#7d838c', roadSpeck: '#9aa1aa', line: '#ffffff', center: '#ffffff', night: false
    },
    toyroom: {
      skyTop: 0xf3dfc0, skyBottom: 0xfff3df, fog: 0xf1dfc3, fogNear: 170, fogFar: 640,
      hemiSky: 0xfff6e8, hemiGround: 0xb07a45, hemi: 1.7, sun: 0xfff0d0, sunI: 2.6, sunDir: [0.35, 1, 0.25],
      ground: [0xc8915a], shoulder: 0xc8915a, steep: 0xc8915a,
      road: '#ff7a1a', roadSpeck: '#ff8a30', line: '#ffd2a8', center: null, night: false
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
        g.fillStyle = rnd() > 0.5 ? th.roadSpeck : 'rgba(0,0,0,0.15)';
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      if (th.tracks) { // Reifenspuren im Dreck
        g.fillStyle = 'rgba(60,40,20,0.22)';
        [0.2, 0.3, 0.66, 0.76].forEach(x => g.fillRect(w * x, 0, w * 0.05, h));
      } else {
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(w * 0.22, 0, w * 0.12, h); g.fillRect(w * 0.66, 0, w * 0.12, h);
      }
      g.fillStyle = th.line;
      g.fillRect(w * 0.025, 0, w * 0.03, h);
      g.fillRect(w * 0.945, 0, w * 0.03, h);
      if (th.center) { g.fillStyle = th.center; g.fillRect(w * 0.49, 0, w * 0.02, h * 0.5); }
    }, true);
  }
  const curbTexture = () => canvasTex(32, 64, (g, w, h) => {
    g.fillStyle = '#e8312a'; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#f5f5f5'; g.fillRect(0, h / 2, w, h / 2);
  }, true);
  const chevronTexture = () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffcc00'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#151515';
    for (let i = -2; i < 4; i++) {
      const y = i * 48;
      g.beginPath();
      g.moveTo(0, y + 40); g.lineTo(w / 2, y); g.lineTo(w, y + 40);
      g.lineTo(w, y + 64); g.lineTo(w / 2, y + 24); g.lineTo(0, y + 64); g.closePath(); g.fill();
    }
  }, true);
  const boostTexture = () => canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,30,40,0.55)'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2; k++) {
      const y = k * 128;
      const gr = g.createLinearGradient(0, y + 110, 0, y + 10);
      gr.addColorStop(0, 'rgba(0,240,255,0.15)'); gr.addColorStop(1, 'rgba(160,255,255,1)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(10, y + 110); g.lineTo(w / 2, y + 30); g.lineTo(w - 10, y + 110);
      g.lineTo(w - 34, y + 110); g.lineTo(w / 2, y + 62); g.lineTo(34, y + 110); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(0,240,255,0.9)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  }, true);
  const stripeTexture = (a, b) => canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + 64, h); g.lineTo(i * 32 + 64, h); g.closePath(); g.fill(); }
  }, true);
  const checkerTexture = (nx, ny) => canvasTex(nx * 16, ny * 16, (g) => {
    for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fafafa'; g.fillRect(x * 16, y * 16, 16, 16); }
  }, false);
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
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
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
  const parquetTexture = () => canvasTex(256, 256, (g, w, h) => {
    const rnd = RC.rng(5);
    const cols = ['#c8915a', '#be8550', '#d29d66', '#b97f4b'];
    for (let y = 0; y < h; y += 32) {
      let x = -rnd() * 128;
      while (x < w) {
        const len = 96 + rnd() * 64;
        g.fillStyle = cols[Math.floor(rnd() * cols.length)];
        g.fillRect(x, y, len, 32);
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, y, 2, 32);
        for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,50,20,0.12)'; g.fillRect(x, y + 4 + rnd() * 24, len, 1); }
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, w, 2);
    }
  }, true);
  const wallpaperTexture = () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#bfe0f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a9d4ea'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 16, h);
    g.fillStyle = '#ffffff'; for (let y = 16; y < h; y += 64) for (let x = 8; x < w; x += 32) { g.beginPath(); g.arc(x + (y % 128 > 32 ? 16 : 0), y, 4, 0, 7); g.fill(); }
  }, true);
  const streetTexture = () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0c0e16'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1e2a'; g.fillRect(0, 110, w, 36); g.fillRect(110, 0, 36, h);
    g.fillStyle = '#e8c35a'; for (let x = 0; x < w; x += 24) { g.fillRect(x, 127, 12, 2); g.fillRect(127, x, 2, 12); }
  }, true);
  function letterTexture(ch, bg) {
    return canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#fff'; g.font = '900 88px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ch, w / 2, h / 2 + 4);
    }, false);
  }

  // ---------------------------------------------------------------------------
  // Band entlang der Strecke
  // ---------------------------------------------------------------------------
  function ribbon(T, offA, offB, yfn, vScale, from, to) {
    const N = T.N;
    if (from === undefined) { from = 0; to = N; }
    const closed = (to - from) >= N;
    const count = closed ? N + 1 : (to - from + 1);
    const pos = new Float32Array(count * 6), uv = new Float32Array(count * 4);
    for (let k = 0; k < count; k++) {
      const i = (from + k) % N;
      const s = (from + k) * T.step;
      for (let side = 0; side < 2; side++) {
        const off = side === 0 ? offA : offB;
        const o = k * 2 + side;
        pos[o * 3] = T.px[i] + T.rx[i] * off;
        pos[o * 3 + 1] = yfn(i, off);
        pos[o * 3 + 2] = T.pz[i] + T.rz[i] * off;
        uv[o * 2] = side; uv[o * 2 + 1] = s / vScale;
      }
    }
    const idx = [];
    for (let k = 0; k < count - 1; k++) {
      const a = k * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    let sumY = 0; for (let i = 0; i < nrm.count; i++) sumY += nrm.getY(i);
    if (sumY < 0) {
      for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      geo.setIndex(idx); geo.computeVertexNormals();
    }
    return geo;
  }
  // Senkrechtes / beliebiges Band zwischen zwei Punktfunktionen p(i) -> [x,y,z]
  function strip(T, fa, fb, vScale) {
    const N = T.N, count = N + 1;
    const pos = new Float32Array(count * 6), uv = new Float32Array(count * 4), idx = [];
    for (let k = 0; k < count; k++) {
      const i = k % N, a = fa(i), b = fb(i), s = k * T.step / vScale;
      pos.set(a, k * 6); pos.set(b, k * 6 + 3);
      uv.set([s, 0, s, 1], k * 4);
      if (k < count - 1) { const o = k * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // ---------------------------------------------------------------------------
  // Welt aufbauen
  // ---------------------------------------------------------------------------
  RC.buildWorld = function (T) {
    const def = T.def, theme = def.theme;
    const th = THEMES[theme];
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    scene.background = C(th.fog);
    const rnd = RC.rng(def.id.length * 977 + T.N);
    const world = { scene, theme: th, obstacles: [], night: th.night, updaters: [] };
    const roadY = (i, off) => T.py[i] + off * T.pb[i];
    const EDGE = T.hw + T.CURB;

    // ---- Himmel ----
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: C(th.skyTop) }, bottom: { value: C(th.skyBottom) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0); }',
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat);
    sky.renderOrder = -10; sky.frustumCulled = false;
    scene.add(sky);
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
    scene.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemi));
    const sun = new THREE.DirectionalLight(th.sun, th.sunI);
    const sd = new THREE.Vector3().fromArray(th.sunDir).normalize();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun); scene.add(sun.target);

    // ---- Boden ----
    const b = T.bounds;
    const EXT = 160, GS = 2;
    const x0 = b.minX - EXT, x1 = b.maxX + EXT, z0 = b.minZ - EXT, z1 = b.maxZ + EXT;
    const nx = Math.ceil((x1 - x0) / GS) + 1, nz = Math.ceil((z1 - z0) / GS) + 1;
    const heights = new Float32Array(nx * nz);
    const q = {};
    if (def.deck) {
      heights.fill(def.base || 0);
      const tex = theme === 'toyroom' ? parquetTexture() : streetTexture();
      const W = x1 - x0, H = z1 - z0;
      tex.repeat.set(W / (theme === 'toyroom' ? 14 : 40), H / (theme === 'toyroom' ? 14 : 40));
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, roughness: theme === 'toyroom' ? 0.45 : 0.9, metalness: 0.05 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.set((x0 + x1) / 2, (def.base || 0) - 0.01, (z0 + z1) / 2);
      ground.receiveShadow = true;
      scene.add(ground);
    } else {
      const tpos = new Float32Array(nx * nz * 3), tcol = new Float32Array(nx * nz * 3);
      const gcols = th.ground.map(C), shoulder = C(th.shoulder), steep = C(th.steep);
      const tmpC = new THREE.Color();
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        const x = x0 + ix * GS, z = z0 + iz * GS;
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        let y, ad = 999;
        if (inside) {
          T.query(x, z, q); ad = Math.abs(q.d);
          if (T.walls && ad <= EDGE + 3) y = Math.min(q.y, q.roadY) - 0.35;
          else y = ad <= EDGE + 0.6 ? q.roadY - 0.15 : T.terrainAt(x, z);
        } else {
          const ex = Math.max(b.minX - x, x - b.maxX, 0), ez = Math.max(b.minZ - z, z - b.maxZ, 0);
          const e = Math.min(1, Math.hypot(ex, ez) / 20);
          const cx = Math.max(b.minX, Math.min(b.maxX, x)), cz = Math.max(b.minZ, Math.min(b.maxZ, z));
          y = T.terrainAt(cx, cz) * (1 - e) + T.baseTerrain(x, z) * e;
          const far = Math.max(0, Math.hypot(ex, ez) - 60);
          y += far * far * 0.004 * (theme === 'city' ? 0 : 1);
        }
        const k = iz * nx + ix;
        heights[k] = y;
        tpos[k * 3] = x; tpos[k * 3 + 1] = y; tpos[k * 3 + 2] = z;
        const n = rnd();
        tmpC.copy(gcols[Math.floor(n * gcols.length) % gcols.length]);
        if (ad < EDGE + 2.5) tmpC.lerp(shoulder, 0.75);
        else if (theme === 'city' && ad < EDGE + 7) tmpC.copy(shoulder).multiplyScalar(0.9 + n * 0.2);
        tcol[k * 3] = tmpC.r; tcol[k * 3 + 1] = tmpC.g; tcol[k * 3 + 2] = tmpC.b;
      }
      for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
        const k = iz * nx + ix;
        const s = Math.hypot((heights[k + 1] - heights[k - 1]) / (2 * GS), (heights[k + nx] - heights[k - nx]) / (2 * GS));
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
    }
    function heightOutside(x, z) {
      const fx = Math.max(0, Math.min(nx - 1, Math.round((x - x0) / GS)));
      const fz = Math.max(0, Math.min(nz - 1, Math.round((z - z0) / GS)));
      return heights[fz * nx + fx];
    }
    const groundAt = (x, z) => {
      const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
      return def.deck ? (def.base || 0) : (inside ? T.terrainAt(x, z) : heightOutside(x, z));
    };

    // ---- Straße ----
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(th), roughness: th.night ? 0.5 : (theme === 'toyroom' ? 0.45 : 0.9), metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const road = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + T.pr[i] + 0.02, def.width * 2), roadMat);
    road.receiveShadow = true; scene.add(road);

    const curbMat = theme === 'toyroom'
      ? new THREE.MeshStandardMaterial({ color: 0xff6400, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      : new THREE.MeshStandardMaterial({ map: curbTexture(), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    [[-EDGE, -T.hw], [T.hw, EDGE]].forEach(([a, c]) => {
      const m = new THREE.Mesh(ribbon(T, a, c, (i, off) => roadY(i, off) + 0.05 + (Math.abs(off) > T.hw + 0.1 && !T.walls ? -0.03 : 0), 3), curbMat);
      m.receiveShadow = true; scene.add(m);
    });

    // ---- Banden ----
    if (T.walls) {
      const H = def.wallH || 1.2, TH = 0.5;
      let inner, top, outer, neon = null;
      if (theme === 'construction') {
        const t = stripeTexture('#d8d8d2', '#c0302a'); t.repeat.set(1, 1);
        inner = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide });
        top = new THREE.MeshStandardMaterial({ color: 0xcfcfc8, roughness: 0.9, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0xb4b4ad, roughness: 0.9, side: THREE.DoubleSide });
      } else if (theme === 'toyroom') {
        inner = new THREE.MeshStandardMaterial({ color: 0xff7d1f, roughness: 0.4, side: THREE.DoubleSide });
        top = new THREE.MeshStandardMaterial({ color: 0xffa04d, roughness: 0.4, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0xe86a10, roughness: 0.45, side: THREE.DoubleSide });
      } else {
        inner = new THREE.MeshStandardMaterial({ color: 0x66e8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
        top = new THREE.MeshBasicMaterial({ color: 0xff2bd6, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0x1a1c28, roughness: 0.6, side: THREE.DoubleSide });
        neon = true;
      }
      [-1, 1].forEach(s => {
        const oi = s * EDGE, oo = s * (EDGE + TH);
        const P = (i, off, dy) => [T.px[i] + T.rx[i] * off, roadY(i, oi) + dy, T.pz[i] + T.rz[i] * off];
        const below = (i) => def.deck ? -0.9 : Math.min(0, T.py[i] - roadY(i, oi)) - 0.8;
        if (neon) {
          // Glasbande: transparente Scheibe + Neon-Kante oben + dunkler Sockel
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi + s * 0.1, 0), i => P(i, oi + s * 0.1, H), 6), inner));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, H), i => P(i, oo, H), 6), top));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, 0.25), i => P(i, oo, 0.25), 6), top));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oo, 0.25), i => P(i, oo, below(i)), 6), outer));
        } else {
          const mI = new THREE.Mesh(strip(T, i => P(i, oi, -0.05), i => P(i, oi, H), H * 1.2), inner);
          mI.castShadow = true; mI.receiveShadow = true; scene.add(mI);
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, H), i => P(i, oo, H), 6), top));
          const mO = new THREE.Mesh(strip(T, i => P(i, oo, H), i => P(i, oo, below(i)), 6), outer);
          mO.castShadow = true; scene.add(mO);
        }
      });
    }

    // ---- Aufgeständerte Bahn: Unterseite + Stützen ----
    if (def.deck) {
      const under = new THREE.Mesh(ribbon(T, -EDGE - 0.5, EDGE + 0.5, (i, off) => roadY(i, off) - 0.9, 10),
        new THREE.MeshStandardMaterial({ color: theme === 'toyroom' ? 0xd96010 : 0x2a2c38, roughness: 0.8, side: THREE.DoubleSide }));
      scene.add(under);
      const dummy = new THREE.Object3D();
      if (theme === 'toyroom') {
        // Bücherstapel als Stützen
        const books = [];
        const bc = [0xd7263d, 0x1b998b, 0x2e86de, 0xf4a259, 0x8e44ad, 0x3d9970, 0xf1c40f];
        for (let i = 0; i < T.N; i += 13) {
          const top = T.py[i] - 0.9;
          if (top < 0.5) continue;
          let y = 0, k = 0;
          while (y < top - 0.05 && k < 60) {
            const hgt = Math.min(0.5 + rnd() * 0.5, top - y);
            books.push({ x: T.px[i] + (rnd() - 0.5) * 0.6, y: y + hgt / 2, z: T.pz[i] + (rnd() - 0.5) * 0.6, sx: 5 + rnd() * 1.5, sy: hgt, sz: 3.6 + rnd(), ry: T.headingAt(i) + (rnd() - 0.5) * 0.25, c: bc[Math.floor(rnd() * bc.length)] });
            y += hgt; k++;
          }
        }
        const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), Math.max(1, books.length));
        books.forEach((it, k) => { dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.ry, 0); dummy.scale.set(it.sx, it.sy, it.sz); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, C(it.c)); });
        m.count = books.length; m.castShadow = true; m.receiveShadow = true; scene.add(m);
      } else {
        const cols = [];
        for (let i = 0; i < T.N; i += 16) {
          const top = T.py[i] - 0.9 - (def.base || 0);
          if (top < 1) continue;
          cols.push({ x: T.px[i], z: T.pz[i], h: top });
        }
        const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.15, 1, 10), new THREE.MeshStandardMaterial({ color: 0x3a3d4c, roughness: 0.8, metalness: 0.2 }), Math.max(1, cols.length));
        cols.forEach((c, k) => { dummy.position.set(c.x, (def.base || 0) + c.h / 2, c.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, c.h, 1); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); });
        m.count = cols.length; scene.add(m);
      }
    }

    // ---- Rampen ----
    const rampTopMat = new THREE.MeshStandardMaterial({ map: chevronTexture(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const rampSideMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.8, side: THREE.DoubleSide });
    T.rampInfo.forEach(r => {
      const from = r.start, to = r.start + r.len;
      const top = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + T.pr[i] + 0.04, 4, from, to), rampTopMat);
      top.castShadow = true; top.receiveShadow = true; scene.add(top);
      const verts = [];
      const quad = (a, b2, c, d) => verts.push(...a, ...b2, ...c, ...a, ...c, ...d);
      const pt = (i, off, y) => [T.px[i] + T.rx[i] * off, y, T.pz[i] + T.rz[i] * off];
      for (let k = from; k < to; k++) {
        const i = k % T.N, j = (k + 1) % T.N;
        [-T.hw, T.hw].forEach(off => quad(pt(i, off, roadY(i, off) + 0.02), pt(j, off, roadY(j, off) + 0.02), pt(j, off, roadY(j, off) + T.pr[j] + 0.04), pt(i, off, roadY(i, off) + T.pr[i] + 0.04)));
      }
      const e = to % T.N;
      quad(pt(e, -T.hw, roadY(e, -T.hw) + 0.02), pt(e, T.hw, roadY(e, T.hw) + 0.02), pt(e, T.hw, roadY(e, T.hw) + T.pr[e] + 0.04), pt(e, -T.hw, roadY(e, -T.hw) + T.pr[e] + 0.04));
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); sg.computeVertexNormals();
      const sm = new THREE.Mesh(sg, rampSideMat); sm.castShadow = true; scene.add(sm);
    });

    // ---- Sprunghügel-Markierung ----
    if (T.humpInfo.length) {
      const ht = stripeTexture('rgba(255,204,0,0.85)', 'rgba(20,20,20,0.85)');
      const hm = new THREE.MeshStandardMaterial({ map: ht, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      T.humpInfo.forEach(h => {
        [0, h.len - 2].forEach(o => scene.add(new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + 0.04, 2, h.start + o, h.start + o + 2), hm)));
      });
    }

    // ---- Boost-Pads ----
    const boostTex = boostTexture();
    const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    T.boostInfo.forEach(bp => {
      const m = new THREE.Mesh(ribbon(T, bp.lat - 1.7, bp.lat + 1.7, (i, off) => roadY(i, off) + T.pr[i] + 0.05, 4, bp.start, bp.start + bp.len), boostMat);
      scene.add(m);
      const mid = (bp.start + (bp.len >> 1)) % T.N;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x00f0ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(T.px[mid] + T.rx[mid] * bp.lat, roadY(mid, bp.lat) + 0.6, T.pz[mid] + T.rz[mid] * bp.lat);
      glow.scale.set(5, 2.2, 1); scene.add(glow);
    });
    world.updaters.push(dt => { boostTex.offset.y = (boostTex.offset.y - dt * 1.6) % 1; });

    // ---- Start/Ziel ----
    const line = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + 0.035, 1, 0, 2),
      new THREE.MeshStandardMaterial({ map: checkerTexture(16, 2), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.receiveShadow = true; scene.add(line);
    const gridMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    [-3, 3].forEach(lat => {
      const i = (T.N - 6) % T.N;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.3), gridMat);
      g.position.set(T.px[i] + T.rx[i] * lat, roadY(i, lat) + 0.04, T.pz[i] + T.rz[i] * lat);
      g.rotation.set(-Math.PI / 2, 0, 0); g.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), T.headingAt(i));
      scene.add(g);
    });
    {
      const i = 1, hgt = 6.5, off = EDGE + 1.0;
      const pillarMat = new THREE.MeshStandardMaterial({ color: th.night ? 0x222233 : 0xdddddd, roughness: 0.5, metalness: 0.3, emissive: th.night ? 0x00f0ff : 0x000000, emissiveIntensity: th.night ? 0.25 : 0 });
      const yb = T.py[i];
      [-off, off].forEach(o => {
        const base = def.deck ? yb - 0.9 : yb - 1;
        const pl = new THREE.Mesh(new THREE.BoxGeometry(0.8, hgt + (yb - base), 0.8), pillarMat);
        pl.position.set(T.px[i] + T.rx[i] * o, (base + yb + hgt) / 2, T.pz[i] + T.rz[i] * o);
        pl.castShadow = true; scene.add(pl);
        world.obstacles.push({ x: pl.position.x, z: pl.position.z, r: 0.6 });
      });
      const btex = bannerTexture('RC RUSH  •  ' + def.name.toUpperCase() + (T.reverse ? '  ⟲' : ''), th.night);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 0.8, 1.6, 0.4),
        [pillarMat, pillarMat, pillarMat, pillarMat, new THREE.MeshBasicMaterial({ map: btex }), new THREE.MeshBasicMaterial({ map: btex })]);
      banner.position.set(T.px[i], yb + hgt - 0.6, T.pz[i]);
      banner.rotation.y = T.headingAt(i);
      banner.castShadow = true; scene.add(banner);
    }

    // ---- Neon-Streifen in der Stadt ----
    if (theme === 'city') {
      [[-1, 0x00f0ff], [1, 0xff2bd6]].forEach(([s, col]) => {
        const off = s * (EDGE + 0.25);
        const P = (i, dy) => [T.px[i] + T.rx[i] * off, T.py[i] + dy, T.pz[i] + T.rz[i] * off];
        scene.add(new THREE.Mesh(strip(T, i => P(i, 0.05), i => P(i, 0.35), 4), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })));
      });
    }

    // ---- Deko ----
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
        const y = groundAt(x, z);
        if (inside && !def.deck) {
          const s = Math.hypot(T.terrainAt(x + 1, z) - T.terrainAt(x - 1, z), T.terrainAt(x, z + 1) - T.terrainAt(x, z - 1)) / 2;
          if (s > maxSteep) continue;
        }
        cb(x, y, z, inside);
        placed++;
      }
    }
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
    const minD = EDGE + 5;

    function makeWeather(color, size, count, fall, sway, opacity) {
      const n = count, sp = new Float32Array(n * 3), seeds = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { seeds[i * 3] = rnd() * 120; seeds[i * 3 + 1] = rnd() * 50; seeds[i * 3 + 2] = rnd() * 120; }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const pts = new THREE.Points(sg, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
      pts.frustumCulled = false; scene.add(pts);
      let st = 0;
      return {
        tick(dt) { st += dt; },
        place(cam) {
          const pa = sg.attributes.position.array;
          for (let i = 0; i < n; i++) {
            const wx = seeds[i * 3] + Math.sin(st * 0.7 + i) * sway, wy = seeds[i * 3 + 1] - st * fall, wz = seeds[i * 3 + 2] + st * 0.8 + Math.cos(st * 0.5 + i) * sway;
            pa[i * 3] = cam.x + (((wx - cam.x) % 120 + 180) % 120 - 60);
            pa[i * 3 + 1] = cam.y + (((wy - cam.y) % 50 + 75) % 50 - 25);
            pa[i * 3 + 2] = cam.z + (((wz - cam.z) % 120 + 180) % 120 - 60);
          }
          sg.attributes.position.needsUpdate = true;
        }
      };
    }

    function trees(palette, count) {
      const trunks = [], crowns = [], bushes = [];
      scatter(count, minD + 2, 0.6, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 0.9;
        trunks.push({ x, y: y + 1.6 * s, z, s, sy: s });
        crowns.push({ x, y: y + (3.6 + rnd()) * s, z, s: s * (1.9 + rnd() * 0.6), ry: rnd() * 6, c: palette[Math.floor(rnd() * palette.length)] });
        if (inside) obstacle(x, z, 0.45 * s);
      }, true);
      scatter(Math.round(count * 1.1), minD - 1, 0.7, (x, y, z) => { bushes.push({ x, y: y + 0.3, z, s: 0.7 + rnd() * 0.9, ry: rnd() * 6, c: palette[Math.floor(rnd() * palette.length)] }); }, true);
      instanced(new THREE.CylinderGeometry(0.25, 0.4, 3.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), trunks, true);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), crowns, true);
      instanced(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({ flatShading: true }), bushes, true);
    }
    function mushrooms(n) {
      const capMat = new THREE.MeshLambertMaterial({ color: 0xe53935, flatShading: true }), stemMat = new THREE.MeshLambertMaterial({ color: 0xf3ead8 });
      scatter(n, minD + 2, 0.4, (x, y, z, inside) => {
        const s = 1 + rnd() * 1.2;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 1.6 * s, 8), stemMat); st.position.set(x, y + 0.8 * s, z); st.castShadow = true; scene.add(st);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat); cap.position.set(x, y + 1.5 * s, z); cap.castShadow = true; scene.add(cap);
        if (inside) obstacle(x, z, 0.5 * s);
      }, false);
    }
    function buildings(count, hMin, hMax, deckClear) {
      const tex = [windowTexture(3), windowTexture(9), windowTexture(21)];
      const bodyCols = [0x1b1f33, 0x22263d, 0x15182a, 0x2a2140];
      let made = 0, tries = 0;
      const placed = [];
      while (made < count && tries < 5000) {
        tries++;
        const w = 10 + rnd() * 16, d = 10 + rnd() * 16, h = hMin + rnd() * (hMax - hMin);
        const outside = rnd() < 0.55, mm = outside ? EXT * 0.9 : 0;
        const x = b.minX - mm + rnd() * (b.maxX - b.minX + 2 * mm), z = b.minZ - mm + rnd() * (b.maxZ - b.minZ + 2 * mm);
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        T.query(x, z, q);
        if (Math.abs(q.d) < EDGE + Math.hypot(w, d) / 2 + (deckClear || 4)) continue;
        if (placed.some(o => Math.hypot(o.x - x, o.z - z) < o.r + Math.max(w, d) * 0.6)) continue;
        const geo = new THREE.BoxGeometry(w, h, d);
        const uv = geo.attributes.uv, nrm = geo.attributes.normal;
        for (let k = 0; k < uv.count; k++) {
          const ny = Math.abs(nrm.getY(k)) > 0.5, nxs = Math.abs(nrm.getX(k)) > 0.5;
          const sw = ny ? 0 : (nxs ? d : w) / 9, sh = ny ? 0 : h / 18;
          uv.setXY(k, uv.getX(k) * sw, uv.getY(k) * sh);
        }
        const t = tex[Math.floor(rnd() * tex.length)];
        const mat = new THREE.MeshStandardMaterial({ color: bodyCols[Math.floor(rnd() * bodyCols.length)], map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.7, metalness: 0.2 });
        const bm = new THREE.Mesh(geo, mat);
        const y = groundAt(x, z);
        bm.position.set(x, y + h / 2 - 0.5, z);
        bm.castShadow = inside && h < 60; bm.receiveShadow = true;
        scene.add(bm);
        if (rnd() > 0.45) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.4, d + 0.3), new THREE.MeshBasicMaterial({ color: rnd() > 0.5 ? 0x00f0ff : 0xff2bd6 }));
          edge.position.set(x, y + h - 0.3, z); scene.add(edge);
        }
        placed.push({ x, z, r: Math.max(w, d) * 0.6 });
        if (inside) obstacle(x, z, Math.max(w, d) * 0.6);
        made++;
      }
    }

    if (theme === 'garden') {
      trees([0x2f7d32, 0x3f8f3a, 0x4a9d3f, 0x2c6b2e], 150);
      const flowers = [];
      scatter(400, EDGE + 2, 0.7, (x, y, z) => { flowers.push({ x, y: y + 0.25, z, s: 0.25 + rnd() * 0.15, c: [0xff4d6d, 0xffd23f, 0xffffff, 0xb15cff, 0xff8c42][Math.floor(rnd() * 5)] }); }, false);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), flowers, false);
      const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, flatShading: true });
      scatter(3, minD + 4, 0.3, (x, y, z, inside) => {
        const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 1), ballMat);
        ball.position.set(x, y + 2.7, z); ball.castShadow = true; scene.add(ball);
        if (inside) obstacle(x, z, 2.8);
      }, false);
      mushrooms(10);
    } else if (theme === 'autumn') {
      trees([0xd9622b, 0xe8a33d, 0xc23b22, 0xa58a2b, 0xf2c14e, 0x6f8a2c], 230);
      mushrooms(14);
      const rocks = [];
      scatter(60, minD - 2, 0.9, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 1.6;
        rocks.push({ x, y: y + s * 0.25, z, s, sy: s * 0.6, ry: rnd() * 6 });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.5);
      }, true);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7a7468, flatShading: true }), rocks, true);
      world.weather = makeWeather(0xe8782a, 0.35, 700, 1.2, 3, 0.9);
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
      const mesaMat = new THREE.MeshLambertMaterial({ color: 0xc0703f, flatShading: true });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + rnd() * 0.3, r = 420 + rnd() * 160;
        const m = new THREE.Mesh(new THREE.CylinderGeometry((40 + rnd() * 60) * 0.8, 40 + rnd() * 60, 40 + rnd() * 70, 7), mesaMat);
        m.position.set((b.minX + b.maxX) / 2 + Math.cos(a) * r, 20, (b.minZ + b.maxZ) / 2 + Math.sin(a) * r); scene.add(m);
      }
    } else if (theme === 'construction') {
      // Container, Erdhaufen, Rohre, Fässer, Kran
      const contCols = [0xd9472b, 0x2c6fbb, 0x3f9a4a, 0xe0a526, 0x8a8f96];
      const cont = [], piles = [], pipes = [], barrels = [];
      scatter(26, minD + 6, 0.35, (x, y, z) => { const ry = rnd() * Math.PI; cont.push({ x, y: y + 1.3, z, sx: 2.5, sy: 2.6, sz: 6.1, ry, c: contCols[Math.floor(rnd() * contCols.length)] }); if (rnd() > 0.5) cont.push({ x, y: y + 3.9, z, sx: 2.5, sy: 2.6, sz: 6.1, ry: ry + (rnd() - 0.5) * 0.2, c: contCols[Math.floor(rnd() * contCols.length)] }); }, true);
      scatter(40, minD + 2, 0.6, (x, y, z) => { const s = 2 + rnd() * 4; piles.push({ x, y: y + s * 0.45, z, s, sy: s * 0.9, ry: rnd() * 6 }); }, true);
      scatter(18, minD + 3, 0.4, (x, y, z) => { pipes.push({ x, y: y + 0.6, z, sx: 1, sy: 4 + rnd() * 3, sz: 1, rz: Math.PI / 2, ry: rnd() * 6 }); }, false);
      scatter(60, minD - 2, 0.6, (x, y, z) => { barrels.push({ x, y: y + 0.55, z, c: rnd() > 0.5 ? 0xff6a13 : 0x2c6fbb }); }, false);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 }), cont, true);
      instanced(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0x8c6a45, flatShading: true }), piles, true);
      instanced(new THREE.CylinderGeometry(0.6, 0.6, 1, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }), pipes, true);
      instanced(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 10), new THREE.MeshStandardMaterial({ roughness: 0.5 }), barrels, true);
      const craneMat = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.5, metalness: 0.4 });
      scatter(2, minD + 12, 0.3, (x, y, z) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 42, 1.6), craneMat); tower.position.set(x, y + 21, z); tower.castShadow = true; scene.add(tower);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 46), craneMat); const ry = rnd() * 6;
        arm.position.set(x + Math.sin(ry) * 14, y + 41, z + Math.cos(ry) * 14); arm.rotation.y = ry; arm.castShadow = true; scene.add(arm);
        const cw = new THREE.Mesh(new THREE.BoxGeometry(3, 2.5, 3), new THREE.MeshStandardMaterial({ color: 0x555555 })); cw.position.set(x - Math.sin(ry) * 7, y + 40, z - Math.cos(ry) * 7); scene.add(cw);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.6), craneMat); cab.position.set(x, y + 43.5, z); scene.add(cab);
      }, false);
      // Pylonen hinter der Bande
      const cones = [];
      for (let i = 0; i < T.N; i += 9) [-1, 1].forEach(s => { if (rnd() > 0.6) { const off = s * (EDGE + 1.6); const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off; cones.push({ x, y: groundAt(x, z) + 0.45, z }); } });
      instanced(new THREE.ConeGeometry(0.32, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5 }), cones, false);
      world.weather = makeWeather(0xcdb48c, 0.18, 300, 0.4, 4, 0.5);
    } else if (theme === 'city') {
      const lamps = [], heads = [];
      for (let i = 0; i < T.N; i += 22) {
        [-1, 1].forEach(s => {
          const off = s * (EDGE + 2.5);
          const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off, y = T.py[i];
          lamps.push({ x, y: y + 3, z });
          heads.push({ x, y: y + 6.1, z, c: s < 0 ? 0x00f0ff : 0xff2bd6 });
          obstacle(x, z, 0.25);
        });
      }
      instanced(new THREE.CylinderGeometry(0.12, 0.16, 6, 6), new THREE.MeshStandardMaterial({ color: 0x333344, metalness: 0.6, roughness: 0.4 }), lamps, true);
      instanced(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), heads, false);
      const glow = glowTexture();
      heads.forEach(h => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: h.c, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        sp.position.set(h.x, h.y, h.z); sp.scale.set(3.2, 3.2, 1); scene.add(sp);
      });
      buildings(110, 12, 72, 4);
    } else if (theme === 'skyline') {
      buildings(150, 10, 95, 7);
      // Lichtpunkte auf der Straße unten (Verkehr)
      const n = 500, sp = new Float32Array(n * 3), cl = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        sp[i * 3] = x0 + rnd() * (x1 - x0); sp[i * 3 + 1] = 0.5; sp[i * 3 + 2] = z0 + rnd() * (z1 - z0);
        const c = C(rnd() > 0.5 ? 0xffd27a : 0xff3355); cl.set([c.r, c.g, c.b], i * 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sp, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.4, vertexColors: true, transparent: true, opacity: 0.9 })));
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
      const mMat = new THREE.MeshLambertMaterial({ color: 0x8796a8, flatShading: true });
      const sMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + rnd() * 0.25, r = 460 + rnd() * 200;
        const cx = (b.minX + b.maxX) / 2 + Math.cos(a) * r, cz = (b.minZ + b.maxZ) / 2 + Math.sin(a) * r;
        const h = 90 + rnd() * 150, w = 80 + rnd() * 90;
        const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), mMat); m.position.set(cx, h / 2 - 10, cz); m.rotation.y = rnd() * 6; scene.add(m);
        const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.36, h * 0.36, 6), sMat); s.position.set(cx, h - 10 - h * 0.18 + 0.5, cz); s.rotation.y = m.rotation.y; scene.add(s);
      }
      world.weather = makeWeather(0xffffff, 0.22, 1800, 2.2, 1.5, 0.9);
    } else if (theme === 'toyroom') {
      // Zimmerwände
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = (x1 - x0) * 0.8, D = (z1 - z0) * 0.8, H = 160;
      const wp = wallpaperTexture(); wp.repeat.set(W / 12, H / 12);
      const wallMat = new THREE.MeshStandardMaterial({ map: wp, roughness: 0.9, side: THREE.DoubleSide });
      const skirt = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      [[cx, cz - D / 2, 0, W], [cx, cz + D / 2, Math.PI, W], [cx - W / 2, cz, Math.PI / 2, D], [cx + W / 2, cz, -Math.PI / 2, D]].forEach(([x, z, ry, len]) => {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat); w.position.set(x, H / 2, z); w.rotation.y = ry; scene.add(w);
        const s = new THREE.Mesh(new THREE.BoxGeometry(len, 3, 0.6), skirt); s.position.set(x, 1.5, z); s.rotation.y = ry; scene.add(s);
      });
      // Teppich
      const rug = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshStandardMaterial({ map: stripeTexture('#5b8bd9', '#4a78c4'), roughness: 1 }));
      rug.material.map.repeat.set(10, 10); rug.rotation.x = -Math.PI / 2; rug.position.set(cx + 10, 0.02, cz + 20); rug.receiveShadow = true; scene.add(rug);
      // Bauklötze mit Buchstaben
      const letters = 'RCRUSHABC';
      const bgCols = ['#e63946', '#2a9d8f', '#457b9d', '#f4a261', '#8e44ad', '#2ecc71'];
      const blockMats = [];
      for (let k = 0; k < 6; k++) blockMats.push(new THREE.MeshStandardMaterial({ map: letterTexture(letters[k % letters.length], bgCols[k]), roughness: 0.6 }));
      scatter(40, minD + 4, 1, (x, y, z, inside) => {
        const s = 3 + rnd() * 3;
        const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), blockMats[Math.floor(rnd() * blockMats.length)]);
        m.position.set(x, s / 2, z); m.rotation.y = rnd() * Math.PI; m.castShadow = true; m.receiveShadow = true; scene.add(m);
        if (rnd() > 0.6) { const m2 = m.clone(); m2.material = blockMats[Math.floor(rnd() * blockMats.length)]; m2.position.y = s * 1.5; m2.rotation.y += 0.4; scene.add(m2); }
      }, true);
      // Bälle
      const ballCols = [0xe63946, 0xffd166, 0x06d6a0, 0x118ab2];
      scatter(10, minD + 6, 1, (x, y, z) => {
        const r = 3 + rnd() * 4;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color: ballCols[Math.floor(rnd() * ballCols.length)], roughness: 0.3 }));
        ball.position.set(x, r, z); ball.castShadow = true; scene.add(ball);
      }, true);
      // Buntstifte
      const penCols = [0xe63946, 0x2a9d8f, 0xffd166, 0x118ab2, 0x8e44ad];
      scatter(26, minD + 2, 1, (x, y, z) => {
        const g = new THREE.Group(); const col = penCols[Math.floor(rnd() * penCols.length)];
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 14, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
        const wood = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 6), new THREE.MeshStandardMaterial({ color: 0xf2d1a0 })); wood.position.y = 7.9;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 6), new THREE.MeshStandardMaterial({ color: col })); tip.position.y = 8.55;
        g.add(body, wood, tip); g.rotation.z = Math.PI / 2; g.rotation.y = rnd() * 6; g.position.set(x, 0.6, z);
        g.traverse(o => { o.castShadow = true; }); scene.add(g);
      }, true);
      // Buchstapel als Deko
      const stacks = [];
      const bc = [0xd7263d, 0x1b998b, 0x2e86de, 0xf4a259, 0x8e44ad];
      scatter(18, minD + 5, 1, (x, y, z) => { let yy = 0; const n = 2 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) { const hgt = 0.7 + rnd() * 0.5; stacks.push({ x: x + (rnd() - 0.5), y: yy + hgt / 2, z: z + (rnd() - 0.5), sx: 7, sy: hgt, sz: 5, ry: rnd() * 0.4, c: bc[Math.floor(rnd() * bc.length)] }); yy += hgt; } }, true);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), stacks, true);
    }

    // ---- Randbegrenzung (sichtbar, nur offene Strecken) ----
    if (!T.walls) {
      const posts = [];
      const add = (x, z) => { posts.push({ x, y: T.terrainAt(x, z) + 0.6, z }); };
      for (let x = b.minX + 2; x <= b.maxX - 2; x += 4) { add(x, b.minZ + 1.5); add(x, b.maxZ - 1.5); }
      for (let z = b.minZ + 2; z <= b.maxZ - 2; z += 4) { add(b.minX + 1.5, z); add(b.maxX - 1.5, z); }
      const col = { city: 0xff2bd6, snow: 0xd23c3c, desert: 0x8a5a3a, autumn: 0x6b4a2b }[theme] || 0xf2f2f2;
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
      update(dt, cars) {
        let hits = 0, any = false;
        for (const c of coneList) {
          for (const car of cars) {
            const dx = c.x - car.x, dz = c.z - car.z;
            if (dx * dx + dz * dz < 1.69 && Math.abs(car.y - c.y) < 1.5 && car.speed > 1.5) {
              const d = Math.hypot(dx, dz) || 0.01, sp = car.speed;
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

    world.update = function (dt) {
      world.updaters.forEach(f => f(dt));
      if (world.weather) world.weather.tick(dt);
    };
    world.focus = function (pos, camPos) {
      sun.target.position.set(pos.x, pos.y, pos.z);
      sun.position.set(pos.x + sd.x * 150, pos.y + sd.y * 150, pos.z + sd.z * 150);
      sun.target.updateMatrixWorld();
      sky.position.copy(camPos);
      if (world.weather) world.weather.place(camPos);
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
