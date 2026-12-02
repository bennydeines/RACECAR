/* RC RUSH – 3D-Welt pro Strecke (Three.js r158, globales THREE)
 * v4: Deko zu wenigen Draw-Calls zusammengefasst, Wetter auf der GPU, Deko-Abstandsprüfung zur Fahrbahn.
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['world'] = 4;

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
      hemiSky: 0x6a7aff, hemiGround: 0x24113a, hemi: 0.75, sun: 0xa8bcff, sunI: 0.9, sunDir: [-0.3, 1, 0.4],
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
      if (th.tracks) {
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
  RC.glowTexture = function () {
    return canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, false);
  };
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
    g.fillStyle = '#ffffff'; for (let y = 16; y < h; y += 64) for (let x = 8; x < w; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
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
  // Geometrie-Helfer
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
    for (let k = 0; k < count - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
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
  // Viele kleine Geometrien zu EINER zusammenfügen (1 Draw-Call statt hunderte)
  function Merger() {
    const parts = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    return {
      add(geo, x, y, z, rx, ry, rz, sx, sy, sz, color, uvScale) {
        e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); q.setFromEuler(e); p.set(x, y, z); s.set(sx || 1, sy || sx || 1, sz || sx || 1);
        parts.push({ geo, m: m4.clone().compose(p, q, s), color: color === undefined ? 0xffffff : color, uvScale });
      },
      get count() { return parts.length; },
      build() {
        let nv = 0, ni = 0;
        parts.forEach(pt => { nv += pt.geo.attributes.position.count; ni += pt.geo.index ? pt.geo.index.count : pt.geo.attributes.position.count; });
        const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
        const v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
        let vo = 0, io = 0;
        for (const pt of parts) {
          const g = pt.geo, P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
          nm.getNormalMatrix(pt.m); c.set(pt.color);
          for (let k = 0; k < P.count; k++) {
            v.fromBufferAttribute(P, k).applyMatrix4(pt.m);
            pos[(vo + k) * 3] = v.x; pos[(vo + k) * 3 + 1] = v.y; pos[(vo + k) * 3 + 2] = v.z;
            v.fromBufferAttribute(Nn, k).applyMatrix3(nm).normalize();
            nrm[(vo + k) * 3] = v.x; nrm[(vo + k) * 3 + 1] = v.y; nrm[(vo + k) * 3 + 2] = v.z;
            if (U) {
              let u0 = U.getX(k), u1 = U.getY(k);
              if (pt.uvScale) { const sc = pt.uvScale(k, Nn); u0 *= sc[0]; u1 *= sc[1]; }
              uv[(vo + k) * 2] = u0; uv[(vo + k) * 2 + 1] = u1;
            }
            col[(vo + k) * 3] = c.r; col[(vo + k) * 3 + 1] = c.g; col[(vo + k) * 3 + 2] = c.b;
          }
          if (g.index) { for (let k = 0; k < g.index.count; k++) idx[io + k] = g.index.getX(k) + vo; io += g.index.count; }
          else { for (let k = 0; k < P.count; k++) idx[io + k] = vo + k; io += P.count; }
          vo += P.count;
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        out.setAttribute('color', new THREE.BufferAttribute(col, 3));
        out.setIndex(new THREE.BufferAttribute(idx, 1));
        out.computeBoundingSphere();
        return out;
      }
    };
  }

  // Statische leuchtende Punkte (Laternen-Halos, Verkehr) – ein Draw-Call
  function glowPoints(list, additive) {
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
    const c = new THREE.Color();
    list.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); c.setHex(p.c); col.set([c.r, c.g, c.b], i * 3); size[i] = p.s; alpha[i] = p.a === undefined ? 0.6 : p.a; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    const pts = new THREE.Points(g, RC.makePointMaterial(additive !== false));
    pts.frustumCulled = false; pts.renderOrder = 4;
    return pts;
  }

  // Wetter komplett im Shader (keine CPU-Arbeit pro Bild)
  function weather(scene, rnd, color, size, count, fall, sway, opacity) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { pos[i * 3] = rnd() * 120; pos[i * 3 + 1] = rnd() * 50; pos[i * 3 + 2] = rnd() * 120; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uFall: { value: fall }, uSway: { value: sway }, uSize: { value: size }, uScale: RC.pointScale, uColor: { value: C(color) }, uOp: { value: opacity } },
      vertexShader: [
        'uniform float uTime; uniform vec3 uCam; uniform float uFall; uniform float uSway; uniform float uSize; uniform float uScale;',
        'void main(){ vec3 w = position + vec3(sin(uTime*0.7+position.y)*uSway, -uTime*uFall, uTime*0.8 + cos(uTime*0.5+position.x)*uSway);',
        ' vec3 rel = mod(w - uCam + vec3(60.0,25.0,60.0), vec3(120.0,50.0,120.0)) - vec3(60.0,25.0,60.0);',
        ' vec4 mv = modelViewMatrix * vec4(uCam + rel, 1.0); gl_PointSize = uSize * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor; uniform float uOp;',
        'void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uColor, uOp * smoothstep(0.5, 0.2, d));', '#include <colorspace_fragment>', '}'
      ].join('\n'),
      transparent: true, depthWrite: false
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.renderOrder = 5;
    scene.add(pts);
    return {
      tick(dt) { mat.uniforms.uTime.value += dt; },
      place(cam) { mat.uniforms.uCam.value.copy(cam); },
      density(f) { g.setDrawRange(0, Math.floor(count * f)); }
    };
  }

  // ---------------------------------------------------------------------------
  RC.buildWorld = function (T) {
    const def = T.def, theme = def.theme;
    const th = THEMES[theme];
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    scene.background = C(th.fog);
    const rnd = RC.rng(def.id.length * 977 + T.N);
    const world = { scene, theme: th, obstacles: [], night: th.night, updaters: [], prewarmObjs: [] };
    const roadY = T.roadY;
    const EDGE = T.EDGE;
    const q = {};

    // ---- Himmel ----
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: C(th.skyTop) }, bottom: { value: C(th.skyBottom) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
    sky.renderOrder = -10; sky.frustumCulled = false;
    scene.add(sky);
    if (th.night) {
      const n = 1400, sp = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const u = rnd() * Math.PI * 2, v = Math.acos(rnd() * 0.95);
        sp[i * 3] = Math.sin(v) * Math.cos(u) * 1300; sp[i * 3 + 1] = Math.cos(v) * 1300 + 50; sp[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 1300;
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
    const sc = sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 400;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
    scene.add(sun); scene.add(sun.target);
    world.sun = sun;

    // ---- Boden ----
    const b = T.bounds;
    const EXT = 160, GS = 2.5;
    const x0 = b.minX - EXT, x1 = b.maxX + EXT, z0 = b.minZ - EXT, z1 = b.maxZ + EXT;
    const nx = Math.ceil((x1 - x0) / GS) + 1, nz = Math.ceil((z1 - z0) / GS) + 1;
    const heights = new Float32Array(nx * nz);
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
          y = T.visualGround(x, z);
          T.query(x, z, q); ad = Math.abs(q.d);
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
    // Abstand eines Kreises (x,z,r) zur Fahrbahn inkl. Bande – true = frei
    const roadClear = (x, z, r, extra) => Math.abs(T.query(x, z, q).d) > EDGE + 1 + r + (extra || 0);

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
      let inner, top, outer, glass = false;
      if (theme === 'construction') {
        inner = new THREE.MeshStandardMaterial({ map: stripeTexture('#d8d8d2', '#c0302a'), roughness: 0.85, side: THREE.DoubleSide });
        top = new THREE.MeshStandardMaterial({ color: 0xcfcfc8, roughness: 0.9, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0xb4b4ad, roughness: 0.9, side: THREE.DoubleSide });
      } else if (theme === 'toyroom') {
        inner = new THREE.MeshStandardMaterial({ color: 0xff7d1f, roughness: 0.4, side: THREE.DoubleSide });
        top = new THREE.MeshStandardMaterial({ color: 0xffa04d, roughness: 0.4, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0xe86a10, roughness: 0.45, side: THREE.DoubleSide });
      } else {
        // Glas: undurchsichtig-getönt statt echter Transparenz -> kein Flackern durch Sortierung
        inner = new THREE.MeshStandardMaterial({ color: 0x1a6f8a, emissive: 0x0b3f55, emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55, depthWrite: true, side: THREE.DoubleSide });
        top = new THREE.MeshBasicMaterial({ color: 0xff2bd6, side: THREE.DoubleSide });
        outer = new THREE.MeshStandardMaterial({ color: 0x1a1c28, roughness: 0.6, side: THREE.DoubleSide });
        glass = true;
      }
      [-1, 1].forEach(s => {
        const oi = s * EDGE, oo = s * (EDGE + TH);
        const P = (i, off, dy) => [T.px[i] + T.rx[i] * off, roadY(i, oi) + dy, T.pz[i] + T.rz[i] * off];
        // Unterkante bis unter das Gelände (auch auf der hohen Seite von Steilkurven)
        const below = (i) => (def.deck ? -0.9 : (T.pyLow[i] - 0.3 - roadY(i, oi)));
        if (glass) {
          const gm = new THREE.Mesh(strip(T, i => P(i, oi + s * 0.1, 0.25), i => P(i, oi + s * 0.1, H), 6), inner);
          gm.renderOrder = 3; scene.add(gm);
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, H), i => P(i, oo, H), 6), top));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, 0.25), i => P(i, oo, 0.25), 6), top));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, 0.25), i => P(i, oi, -0.05), 6), outer));
          scene.add(new THREE.Mesh(strip(T, i => P(i, oo, 0.25), i => P(i, oo, below(i)), 6), outer));
        } else {
          const mI = new THREE.Mesh(strip(T, i => P(i, oi, -0.05), i => P(i, oi, H), H * 1.2), inner);
          mI.castShadow = true; mI.receiveShadow = true; scene.add(mI);
          scene.add(new THREE.Mesh(strip(T, i => P(i, oi, H), i => P(i, oo, H), 6), top));
          const mO = new THREE.Mesh(strip(T, i => P(i, oo, H), i => P(i, oo, below(i)), 6), outer);
          scene.add(mO);
        }
      });
    }

    // ---- Aufgeständerte Bahn ----
    if (def.deck) {
      const under = new THREE.Mesh(ribbon(T, -EDGE - 0.5, EDGE + 0.5, (i, off) => roadY(i, off) - 0.9, 10),
        new THREE.MeshStandardMaterial({ color: theme === 'toyroom' ? 0xd96010 : 0x2a2c38, roughness: 0.8, side: THREE.DoubleSide }));
      scene.add(under);
      const dummy = new THREE.Object3D();
      if (theme === 'toyroom') {
        const books = [];
        const bc = [0xd7263d, 0x1b998b, 0x2e86de, 0xf4a259, 0x8e44ad, 0x3d9970, 0xf1c40f];
        for (let i = 0; i < T.N; i += 13) {
          const top = Math.min(T.py[i], roadY(i, -EDGE), roadY(i, EDGE)) - 0.95;
          if (top < 0.5) continue;
          let y = 0, k = 0;
          while (y < top - 0.05 && k < 60) {
            const hgt = Math.min(0.5 + rnd() * 0.5, top - y);
            books.push({ x: T.px[i] + (rnd() - 0.5) * 0.6, y: y + hgt / 2, z: T.pz[i] + (rnd() - 0.5) * 0.6, sx: 5 + rnd() * 1.5, sy: hgt, sz: 3.6 + rnd(), ry: T.headingAt(i) + Math.PI / 2 + (rnd() - 0.5) * 0.25, c: bc[Math.floor(rnd() * bc.length)] });
            y += hgt; k++;
          }
        }
        if (books.length) {
          const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), books.length);
          books.forEach((it, k) => { dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.ry, 0); dummy.scale.set(it.sx, it.sy, it.sz); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, C(it.c)); });
          m.castShadow = true; m.receiveShadow = true; scene.add(m);
        }
      } else {
        const cols = [];
        for (let i = 0; i < T.N; i += 16) {
          const top = T.py[i] - 0.9 - (def.base || 0);
          if (top < 1) continue;
          cols.push({ x: T.px[i], z: T.pz[i], h: top });
        }
        if (cols.length) {
          const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.15, 1, 10), new THREE.MeshStandardMaterial({ color: 0x3a3d4c, roughness: 0.8, metalness: 0.2 }), cols.length);
          cols.forEach((c, k) => { dummy.position.set(c.x, (def.base || 0) + c.h / 2, c.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, c.h, 1); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); });
          scene.add(m);
        }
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

    if (T.humpInfo.length) {
      const hm = new THREE.MeshStandardMaterial({ map: stripeTexture('rgba(255,204,0,0.85)', 'rgba(20,20,20,0.85)'), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      T.humpInfo.forEach(h => {
        [0, h.len - 2].forEach(o => scene.add(new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + 0.04, 2, h.start + o, h.start + o + 2), hm)));
      });
    }

    // ---- Boost-Pads ----
    const boostTex = boostTexture();
    const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    const boostGlows = [];
    T.boostInfo.forEach(bp => {
      const m = new THREE.Mesh(ribbon(T, bp.lat - 1.7, bp.lat + 1.7, (i, off) => roadY(i, off) + T.pr[i] + 0.05, 4, bp.start, bp.start + bp.len), boostMat);
      m.renderOrder = 2; scene.add(m);
      const mid = (bp.start + (bp.len >> 1)) % T.N;
      boostGlows.push({ x: T.px[mid] + T.rx[mid] * bp.lat, y: roadY(mid, bp.lat) + 0.6, z: T.pz[mid] + T.rz[mid] * bp.lat, c: 0x00f0ff, s: 4, a: 0.45 });
    });
    if (boostGlows.length) scene.add(glowPoints(boostGlows));
    world.updaters.push(dt => { boostTex.offset.y = (boostTex.offset.y - dt * 1.6) % 1; });

    // ---- Start/Ziel ----
    const line = new THREE.Mesh(ribbon(T, -T.hw, T.hw, (i, off) => roadY(i, off) + 0.035, 1, 0, 2),
      new THREE.MeshStandardMaterial({ map: checkerTexture(16, 2), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.receiveShadow = true; scene.add(line);
    {
      const i = 1, hgt = 6.5, off = EDGE + 1.0;
      const pillarMat = new THREE.MeshStandardMaterial({ color: th.night ? 0x222233 : 0xdddddd, roughness: 0.5, metalness: 0.3, emissive: th.night ? 0x00f0ff : 0x000000, emissiveIntensity: th.night ? 0.25 : 0 });
      const yb = T.py[i];
      [-off, off].forEach(o => {
        const x = T.px[i] + T.rx[i] * o, z = T.pz[i] + T.rz[i] * o;
        const base = def.deck ? (def.base || 0) : Math.min(yb, groundAt(x, z)) - 0.5;   // Säulen stehen auf dem Boden
        const pl = new THREE.Mesh(new THREE.BoxGeometry(0.8, yb + hgt - base, 0.8), pillarMat);
        pl.position.set(x, (base + yb + hgt) / 2, z);
        pl.castShadow = true; scene.add(pl);
        if (!T.walls) world.obstacles.push({ x, z, r: 0.6 });
      });
      const btex = bannerTexture('RC RUSH  •  ' + def.name.toUpperCase() + (T.reverse ? '  ⟲' : ''), th.night);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 0.8, 1.6, 0.4),
        [pillarMat, pillarMat, pillarMat, pillarMat, new THREE.MeshBasicMaterial({ map: btex }), new THREE.MeshBasicMaterial({ map: btex })]);
      banner.position.set(T.px[i], yb + hgt - 0.6, T.pz[i]);
      banner.rotation.y = T.headingAt(i);
      banner.castShadow = true; scene.add(banner);
    }

    if (theme === 'city') {
      [[-1, 0x00f0ff], [1, 0xff2bd6]].forEach(([s, col]) => {
        const off = s * (EDGE + 0.25);
        const P = (i, dy) => [T.px[i] + T.rx[i] * off, T.py[i] + dy, T.pz[i] + T.rz[i] * off];
        scene.add(new THREE.Mesh(strip(T, i => P(i, 0.05), i => P(i, 0.35), 4), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })));
      });
    }

    // ---- Deko ----
    const dummy = new THREE.Object3D();
    function scatter(count, clearR, maxSteep, cb, allowOutside) {
      let placed = 0, tries = 0;
      while (placed < count && tries < count * 30) {
        tries++;
        const out = allowOutside && rnd() < 0.45;
        const m = out ? EXT * 0.8 : 0;
        const x = b.minX - m + rnd() * (b.maxX - b.minX + 2 * m);
        const z = b.minZ - m + rnd() * (b.maxZ - b.minZ + 2 * m);
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        if (out && inside) continue;
        if (!roadClear(x, z, clearR)) continue;
        const y = groundAt(x, z);
        if (inside && !def.deck) {
          const s = Math.hypot(T.terrainAt(x + 1, z) - T.terrainAt(x - 1, z), T.terrainAt(x, z + 1) - T.terrainAt(x, z - 1)) / 2;
          if (s > maxSteep) continue;
        }
        if (cb(x, y, z, inside) !== false) placed++;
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
    const merged = (mg, mat, shadow) => { if (!mg.count) return null; const m = new THREE.Mesh(mg.build(), mat); m.castShadow = !!shadow; m.receiveShadow = true; scene.add(m); return m; };
    const obstacle = (x, z, r, y, h) => world.obstacles.push({ x, z, r, y, h });

    function trees(palette, count) {
      const trunks = [], crowns = [], bushes = [];
      scatter(count, 3.5, 0.6, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 0.9;
        trunks.push({ x, y: y + 1.6 * s, z, s, sy: s });
        crowns.push({ x, y: y + (3.6 + rnd()) * s, z, s: s * (1.9 + rnd() * 0.6), ry: rnd() * 6, c: palette[Math.floor(rnd() * palette.length)] });
        if (inside) obstacle(x, z, 0.45 * s);
      }, true);
      scatter(Math.round(count * 1.1), 2, 0.7, (x, y, z) => { bushes.push({ x, y: y + 0.3, z, s: 0.7 + rnd() * 0.9, ry: rnd() * 6, c: palette[Math.floor(rnd() * palette.length)] }); }, true);
      instanced(new THREE.CylinderGeometry(0.25, 0.4, 3.2, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), trunks, true);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), crowns, true);
      instanced(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({ flatShading: true }), bushes, false);
    }
    function mushrooms(n) {
      const stems = Merger(), caps = Merger();
      const stemG = new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8), capG = new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      scatter(n, 3, 0.4, (x, y, z, inside) => {
        const s = 1 + rnd() * 1.2;
        stems.add(stemG, x, y + 0.8 * s, z, 0, 0, 0, s, s, s, 0xf3ead8);
        caps.add(capG, x, y + 1.5 * s, z, 0, rnd() * 6, 0, s, s, s, 0xe53935);
        if (inside) obstacle(x, z, 0.5 * s);
      }, false);
      merged(stems, new THREE.MeshLambertMaterial({ vertexColors: true }), true);
      merged(caps, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), true);
    }
    function buildings(count, hMin, hMax, clear) {
      const tex = [windowTexture(3), windowTexture(9), windowTexture(21)];
      const groups = tex.map(() => Merger());
      const roofs = Merger();
      const bodyCols = [0x1b1f33, 0x22263d, 0x15182a, 0x2a2140];
      const boxG = new THREE.BoxGeometry(1, 1, 1);
      let made = 0, tries = 0;
      const placed = [];
      while (made < count && tries < 5000) {
        tries++;
        const w = 10 + rnd() * 16, d = 10 + rnd() * 16, h = hMin + rnd() * (hMax - hMin);
        const outside = rnd() < 0.55, mm = outside ? EXT * 0.9 : 0;
        const x = b.minX - mm + rnd() * (b.maxX - b.minX + 2 * mm), z = b.minZ - mm + rnd() * (b.maxZ - b.minZ + 2 * mm);
        const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
        if (!roadClear(x, z, Math.hypot(w, d) / 2, clear)) continue;
        if (placed.some(o => Math.hypot(o.x - x, o.z - z) < o.r + Math.max(w, d) * 0.6)) continue;
        const y = groundAt(x, z);
        const ti = Math.floor(rnd() * tex.length);
        groups[ti].add(boxG, x, y + h / 2 - 0.5, z, 0, 0, 0, w, h, d, bodyCols[Math.floor(rnd() * bodyCols.length)], (k, Nn) => {
          const ny = Math.abs(Nn.getY(k)) > 0.5, nxs = Math.abs(Nn.getX(k)) > 0.5;
          return ny ? [0, 0] : [(nxs ? d : w) / 9, h / 18];
        });
        if (rnd() > 0.45) roofs.add(boxG, x, y + h - 0.3, z, 0, 0, 0, w + 0.3, 0.4, d + 0.3, rnd() > 0.5 ? 0x00f0ff : 0xff2bd6);
        placed.push({ x, z, r: Math.max(w, d) * 0.6 });
        if (inside) obstacle(x, z, Math.max(w, d) * 0.6);
        made++;
      }
      groups.forEach((g, i) => merged(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex[i], emissiveMap: tex[i], emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.7, metalness: 0.2 }), false));
      merged(roofs, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    }

    if (theme === 'garden') {
      trees([0x2f7d32, 0x3f8f3a, 0x4a9d3f, 0x2c6b2e], 150);
      const flowers = [];
      scatter(400, 1, 0.7, (x, y, z) => { flowers.push({ x, y: y + 0.25, z, s: 0.25 + rnd() * 0.15, c: [0xff4d6d, 0xffd23f, 0xffffff, 0xb15cff, 0xff8c42][Math.floor(rnd() * 5)] }); }, false);
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), flowers, false);
      const balls = Merger(), ballG = new THREE.IcosahedronGeometry(3, 1);
      scatter(3, 4, 0.3, (x, y, z, inside) => { balls.add(ballG, x, y + 2.7, z, 0, rnd() * 6, 0, 1, 1, 1, 0xffffff); if (inside) obstacle(x, z, 2.8); }, false);
      merged(balls, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, flatShading: true }), true);
      mushrooms(10);
    } else if (theme === 'autumn') {
      trees([0xd9622b, 0xe8a33d, 0xc23b22, 0xa58a2b, 0xf2c14e, 0x6f8a2c], 230);
      mushrooms(14);
      const rocks = [];
      scatter(60, 2, 0.9, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 1.6;
        rocks.push({ x, y: y + s * 0.25, z, s, sy: s * 0.6, ry: rnd() * 6 });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.5);
      }, true);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7a7468, flatShading: true }), rocks, true);
      world.weather = weather(scene, rnd, 0xe8782a, 0.35, 700, 1.2, 3, 0.9);
    } else if (theme === 'desert') {
      const cacti = [], arms = [], rocks = [];
      scatter(140, 3, 0.5, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 0.8;
        cacti.push({ x, y: y + 2.2 * s, z, s, sy: s });
        if (rnd() > 0.3) arms.push({ x: x + 0.7 * s, y: y + 2.6 * s, z, s: s * 0.6, rz: -0.2 });
        if (rnd() > 0.5) arms.push({ x: x - 0.7 * s, y: y + 2.0 * s, z, s: s * 0.5, rz: 0.2 });
        if (inside) obstacle(x, z, 0.5 * s);
      }, true);
      scatter(180, 3, 0.9, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 2.2;
        rocks.push({ x, y: y + s * 0.3, z, s, sy: s * (0.5 + rnd() * 0.5), ry: rnd() * 6, c: [0xb4653a, 0xa0522d, 0xc9824f][Math.floor(rnd() * 3)] });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.6);
      }, true);
      const cactMat = new THREE.MeshLambertMaterial({ color: 0x3f8f45, flatShading: true });
      instanced(new THREE.CylinderGeometry(0.45, 0.5, 4.4, 7), cactMat, cacti, true);
      instanced(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 6), cactMat, arms, true);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), rocks, true);
      const mesas = Merger(), mesaG = new THREE.CylinderGeometry(0.8, 1, 1, 7);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + rnd() * 0.3, r = 420 + rnd() * 160, w = 40 + rnd() * 60, h = 40 + rnd() * 70;
        mesas.add(mesaG, (b.minX + b.maxX) / 2 + Math.cos(a) * r, h / 2 - 5, (b.minZ + b.maxZ) / 2 + Math.sin(a) * r, 0, rnd() * 6, 0, w, h, w, 0xc0703f);
      }
      merged(mesas, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), false);
    } else if (theme === 'construction') {
      const contCols = [0xd9472b, 0x2c6fbb, 0x3f9a4a, 0xe0a526, 0x8a8f96];
      const cont = [], piles = [], pipes = [], barrels = [];
      scatter(26, 6, 0.35, (x, y, z) => { const ry = rnd() * Math.PI; cont.push({ x, y: y + 1.3, z, sx: 2.5, sy: 2.6, sz: 6.1, ry, c: contCols[Math.floor(rnd() * contCols.length)] }); if (rnd() > 0.5) cont.push({ x, y: y + 3.9, z, sx: 2.5, sy: 2.6, sz: 6.1, ry: ry + (rnd() - 0.5) * 0.2, c: contCols[Math.floor(rnd() * contCols.length)] }); }, true);
      scatter(40, 6, 0.6, (x, y, z) => { const s = 2 + rnd() * 4; piles.push({ x, y: y + s * 0.45, z, s, sy: s * 0.9, ry: rnd() * 6 }); }, true);
      scatter(18, 5, 0.4, (x, y, z) => { pipes.push({ x, y: y + 0.6, z, sx: 1, sy: 4 + rnd() * 3, sz: 1, rz: Math.PI / 2, ry: rnd() * 6 }); }, false);
      scatter(60, 1.5, 0.6, (x, y, z) => { barrels.push({ x, y: y + 0.55, z, c: rnd() > 0.5 ? 0xff6a13 : 0x2c6fbb }); }, false);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 }), cont, true);
      instanced(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0x8c6a45, flatShading: true }), piles, true);
      instanced(new THREE.CylinderGeometry(0.6, 0.6, 1, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }), pipes, true);
      instanced(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 10), new THREE.MeshStandardMaterial({ roughness: 0.5 }), barrels, false);
      const crane = Merger(), boxG = new THREE.BoxGeometry(1, 1, 1);
      scatter(2, 14, 0.3, (x, y, z) => {
        const ry = rnd() * 6;
        crane.add(boxG, x, y + 21, z, 0, 0, 0, 1.6, 42, 1.6, 0xf2b705);
        crane.add(boxG, x + Math.sin(ry) * 14, y + 41, z + Math.cos(ry) * 14, 0, ry, 0, 1.2, 1.2, 46, 0xf2b705);
        crane.add(boxG, x - Math.sin(ry) * 7, y + 40, z - Math.cos(ry) * 7, 0, ry, 0, 3, 2.5, 3, 0x555555);
        crane.add(boxG, x, y + 43.5, z, 0, ry, 0, 2.6, 2.4, 2.6, 0xf2b705);
      }, false);
      merged(crane, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), true);
      const cones = [];
      for (let i = 0; i < T.N; i += 9) [-1, 1].forEach(s => { if (rnd() > 0.6) { const off = s * (EDGE + 1.6); const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off; cones.push({ x, y: groundAt(x, z) + 0.45, z }); } });
      instanced(new THREE.ConeGeometry(0.32, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5 }), cones, false);
      world.weather = weather(scene, rnd, 0xcdb48c, 0.18, 300, 0.4, 4, 0.5);
    } else if (theme === 'city') {
      const lamps = [], heads = [];
      for (let i = 0; i < T.N; i += 22) {
        [-1, 1].forEach(s => {
          const off = s * (EDGE + 2.5);
          const x = T.px[i] + T.rx[i] * off, z = T.pz[i] + T.rz[i] * off, y = T.py[i];
          lamps.push({ x, y: y + 3, z });
          heads.push({ x, y: y + 6.1, z, c: s < 0 ? 0x00f0ff : 0xff2bd6, s: 3.2, a: 0.55 });
          obstacle(x, z, 0.25);
        });
      }
      instanced(new THREE.CylinderGeometry(0.12, 0.16, 6, 6), new THREE.MeshStandardMaterial({ color: 0x333344, metalness: 0.6, roughness: 0.4 }), lamps, true);
      instanced(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), heads.map(h => ({ x: h.x, y: h.y, z: h.z })), false);
      scene.add(glowPoints(heads));
      buildings(110, 12, 72, 4);
    } else if (theme === 'skyline') {
      buildings(140, 10, 95, 8);
      const traffic = [];
      for (let i = 0; i < 500; i++) traffic.push({ x: x0 + rnd() * (x1 - x0), y: 0.5, z: z0 + rnd() * (z1 - z0), c: rnd() > 0.5 ? 0xffd27a : 0xff3355, s: 1.2, a: 0.9 });
      scene.add(glowPoints(traffic));
    } else if (theme === 'snow') {
      const trunks = [], cones1 = [], cones2 = [], caps = [], rocks = [];
      scatter(260, 3, 0.7, (x, y, z, inside) => {
        const s = 0.8 + rnd() * 1.0;
        trunks.push({ x, y: y + 0.8 * s, z, s });
        cones1.push({ x, y: y + 2.6 * s, z, s, ry: rnd() * 6 });
        cones2.push({ x, y: y + 4.2 * s, z, s: s * 0.75, ry: rnd() * 6 });
        caps.push({ x, y: y + 5.3 * s, z, s: s * 0.45, ry: rnd() * 6 });
        if (inside) obstacle(x, z, 0.5 * s);
      }, true);
      scatter(110, 3, 1.0, (x, y, z, inside) => {
        const s = 0.6 + rnd() * 1.8;
        rocks.push({ x, y: y + s * 0.25, z, s, sy: s * 0.6, ry: rnd() * 6 });
        if (inside && s > 1.2) obstacle(x, z, s * 0.8, y, s * 0.5);
      }, true);
      instanced(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), new THREE.MeshLambertMaterial({ color: 0x5a3b22 }), trunks, false);
      const pineMat = new THREE.MeshLambertMaterial({ color: 0x1f5a3a, flatShading: true });
      instanced(new THREE.ConeGeometry(2.0, 3.2, 7), pineMat, cones1, true);
      instanced(new THREE.ConeGeometry(2.0, 3.0, 7), pineMat, cones2, true);
      instanced(new THREE.ConeGeometry(2.0, 2.0, 7), new THREE.MeshLambertMaterial({ color: 0xf5f9ff, flatShading: true }), caps, false);
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7d8792, flatShading: true }), rocks, true);
      const mts = Merger(), coneG = new THREE.ConeGeometry(1, 1, 6);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + rnd() * 0.25, r = 460 + rnd() * 200;
        const cx = (b.minX + b.maxX) / 2 + Math.cos(a) * r, cz = (b.minZ + b.maxZ) / 2 + Math.sin(a) * r;
        const h = 90 + rnd() * 150, w = 80 + rnd() * 90, ry = rnd() * 6;
        mts.add(coneG, cx, h / 2 - 10, cz, 0, ry, 0, w, h, w, 0x8796a8);
        mts.add(coneG, cx, h - 10 - h * 0.18 + 0.5, cz, 0, ry, 0, w * 0.36, h * 0.36, w * 0.36, 0xffffff);
      }
      merged(mts, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), false);
      world.weather = weather(scene, rnd, 0xffffff, 0.22, 1800, 2.2, 1.5, 0.9);
    } else if (theme === 'toyroom') {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = (x1 - x0) * 0.8, D = (z1 - z0) * 0.8, H = 160;
      const wp = wallpaperTexture(); wp.repeat.set(W / 12, H / 12);
      const wallMat = new THREE.MeshStandardMaterial({ map: wp, roughness: 0.9, side: THREE.DoubleSide });
      const skirt = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      [[cx, cz - D / 2, 0, W], [cx, cz + D / 2, Math.PI, W], [cx - W / 2, cz, Math.PI / 2, D], [cx + W / 2, cz, -Math.PI / 2, D]].forEach(([x, z, ry, len]) => {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat); w.position.set(x, H / 2, z); w.rotation.y = ry; scene.add(w);
        const s = new THREE.Mesh(new THREE.BoxGeometry(len, 3, 0.6), skirt); s.position.set(x, 1.5, z); s.rotation.y = ry; scene.add(s);
      });
      // Teppich nur dort, wo keine Bahn am Boden liegt
      const rug = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ map: stripeTexture('#5b8bd9', '#4a78c4'), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      rug.material.map.repeat.set(10, 10); rug.rotation.x = -Math.PI / 2; rug.position.set(cx, 0.01, cz); rug.receiveShadow = true; scene.add(rug);
      // Bauklötze (je Buchstaben-Material EIN Mesh)
      const letters = 'RCRUSH';
      const bgCols = ['#e63946', '#2a9d8f', '#457b9d', '#f4a261', '#8e44ad', '#2ecc71'];
      const blockGroups = letters.split('').map(() => Merger());
      const cube = new THREE.BoxGeometry(1, 1, 1);
      scatter(40, 5, 1, (x, y, z) => {
        const s = 3 + rnd() * 3;
        blockGroups[Math.floor(rnd() * 6)].add(cube, x, s / 2, z, 0, rnd() * Math.PI, 0, s, s, s);
        if (rnd() > 0.6) blockGroups[Math.floor(rnd() * 6)].add(cube, x, s * 1.5, z, 0, rnd() * Math.PI, 0, s, s, s);
      }, true);
      blockGroups.forEach((g, i) => merged(g, new THREE.MeshStandardMaterial({ map: letterTexture(letters[i], bgCols[i]), roughness: 0.6 }), true));
      const balls = Merger(), ballG = new THREE.SphereGeometry(1, 24, 16);
      const ballCols = [0xe63946, 0xffd166, 0x06d6a0, 0x118ab2];
      scatter(10, 8, 1, (x, y, z) => { const r = 3 + rnd() * 4; balls.add(ballG, x, r, z, 0, 0, 0, r, r, r, ballCols[Math.floor(rnd() * 4)]); }, true);
      merged(balls, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), true);
      // Buntstifte: liegen flach – beide Enden müssen weit genug von der Bahn weg sein
      const pens = Merger();
      const bodyG = new THREE.CylinderGeometry(0.6, 0.6, 14, 6), woodG = new THREE.ConeGeometry(0.6, 1.8, 6), tipG = new THREE.ConeGeometry(0.22, 0.65, 6);
      const penCols = [0xe63946, 0x2a9d8f, 0xffd166, 0x118ab2, 0x8e44ad];
      scatter(26, 3, 1, (x, y, z) => {
        const ry = rnd() * Math.PI * 2, dx = Math.sin(ry), dz = Math.cos(ry);
        if (!roadClear(x + dx * 8, z + dz * 8, 1) || !roadClear(x - dx * 8, z - dz * 8, 1)) return false;
        const col = penCols[Math.floor(rnd() * penCols.length)];
        // Stift liegt entlang (dx,dz): Zylinder-Achse y -> um x kippen, dann um y drehen
        pens.add(bodyG, x, 0.6, z, Math.PI / 2, ry, 0, 1, 1, 1, col);
        pens.add(woodG, x + dx * 7.9, 0.6, z + dz * 7.9, Math.PI / 2, ry, 0, 1, 1, 1, 0xf2d1a0);
        pens.add(tipG, x + dx * 8.55, 0.6, z + dz * 8.55, Math.PI / 2, ry, 0, 1, 1, 1, col);
      }, true);
      merged(pens, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), true);
      const stacks = [];
      const bc = [0xd7263d, 0x1b998b, 0x2e86de, 0xf4a259, 0x8e44ad];
      scatter(18, 6, 1, (x, y, z) => { let yy = 0; const n = 2 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) { const hgt = 0.7 + rnd() * 0.5; stacks.push({ x: x + (rnd() - 0.5), y: yy + hgt / 2, z: z + (rnd() - 0.5), sx: 7, sy: hgt, sz: 5, ry: rnd() * 0.4, c: bc[Math.floor(rnd() * bc.length)] }); yy += hgt; } }, true);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), stacks, true);
    }

    // ---- Randbegrenzung (nur offene Strecken) ----
    if (!T.walls) {
      const posts = [];
      const add = (x, z) => { posts.push({ x, y: T.terrainAt(x, z) + 0.6, z }); };
      for (let x = b.minX + 2; x <= b.maxX - 2; x += 4) { add(x, b.minZ + 1.5); add(x, b.maxZ - 1.5); }
      for (let z = b.minZ + 2; z <= b.maxZ - 2; z += 4) { add(b.minX + 1.5, z); add(b.maxX - 1.5, z); }
      const col = { city: 0xff2bd6, snow: 0xd23c3c, desert: 0x8a5a3a, autumn: 0x6b4a2b }[theme] || 0xf2f2f2;
      const mat = theme === 'city' ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col });
      instanced(new THREE.BoxGeometry(0.4, 1.2, 0.4), mat, posts, false);
    }

    // ---- Pylonen ----
    const coneList = T.cones.map(c => ({ x0: c.x, z0: c.z, x: c.x, z: c.z, y: T.height(c.x, c.z), vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, ry: rnd() * 6, wx: 0, wz: 0, active: false }));
    coneList.forEach(c => { c.y0 = c.y; });
    const coneMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.5, emissive: th.night ? 0xff6a00 : 0x000000, emissiveIntensity: 0.4 }), Math.max(1, coneList.length));
    const coneBase = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: 0x222222 }), Math.max(1, coneList.length));
    coneMesh.castShadow = true;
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
    // Schatten folgen dem Fokus; size = halbe Kantenlänge des Schattenbereichs
    world.focus = function (pos, camPos, size) {
      const s = size || 60;
      if (sc.right !== s) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.updateProjectionMatrix(); }
      // Texel-genaues Einrasten verhindert Schatten-Flimmern beim Fahren
      const texel = (2 * s) / sun.shadow.mapSize.x;
      const fx = Math.round(pos.x / texel) * texel, fz = Math.round(pos.z / texel) * texel;
      sun.target.position.set(fx, pos.y, fz);
      sun.position.set(fx + sd.x * 150, pos.y + sd.y * 150, fz + sd.z * 150);
      sun.target.updateMatrixWorld();
      sky.position.copy(camPos);
      if (world.weather) world.weather.place(camPos);
    };
    // nur Himmel/Wetter zur Kamera verschieben (Schatten bleiben, wo sie sind)
    world.place = function (camPos) {
      sky.position.copy(camPos);
      if (world.weather) world.weather.place(camPos);
    };
    world.setShadowSize = function (n) {
      if (sun.shadow.mapSize.x === n) return;
      sun.shadow.mapSize.set(n, n);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    };
    world.dispose = function () {
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(m => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); });
        }
      });
      if (sun.shadow.map) sun.shadow.map.dispose();
    };
    return world;
  };
})(window);
