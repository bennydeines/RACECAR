/* RC RUSH – Streckendaten + Streckengeometrie (reines JS, kein Three.js)
 * Punkte: [x, z, y] in Metern, geschlossene Schleife.
 * ramps  : Kicker-Rampen  {frac, len, h}
 * humps  : Sprunghügel     {frac, len, h}
 * boosts : Boost-Pads      {frac, lat}
 * walls  : Banden -> man kann die Strecke NICHT verlassen
 * deck   : Fahrbahn auf Stützen über flachem Boden
 * bank   : Steilkurven-Faktor (nur mit walls)
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['tracks'] = 4;

  RC.DIFF = ['Leicht', 'Mittel', 'Schwer', 'Extrem'];

  RC.TRACK_DEFS = [
    {
      id: 'garten', name: 'Gartenparty', theme: 'garden', diff: 0,
      desc: 'Sonniger Garten, flüssige Kurven, ein Kicker. Ideal zum Einfahren.',
      width: 14, grip: 1.0,
      points: [
        [0, -60, 0], [70, -60, 0], [112, -42, 0], [118, 0, 0], [92, 26, 0],
        [52, 22, 0], [30, 48, 0], [48, 82, 0], [18, 108, 0], [-40, 102, 0],
        [-82, 70, 0], [-94, 18, 0], [-78, -32, 0], [-42, -58, 0]
      ],
      ramps: [{ frac: 0.765, len: 12, h: 1.4 }],
      boosts: [{ frac: 0.02, lat: 0 }]
    },
    {
      id: 'canyon', name: 'Canyon Rush', theme: 'desert', diff: 1,
      desc: 'Wüste mit Höhenmetern und zwei großen Sprüngen.',
      width: 15, grip: 0.92,
      points: [
        [0, -80, 0], [90, -80, 0], [142, -50, 3], [152, 10, 7], [124, 62, 8],
        [62, 74, 5], [22, 44, 1], [-22, 44, 0], [-62, 84, 3], [-122, 74, 6],
        [-152, 22, 6], [-142, -40, 3], [-84, -80, 0]
      ],
      ramps: [{ frac: 0.045, len: 14, h: 2.0 }, { frac: 0.235, len: 12, h: 1.6 }]
    },
    {
      id: 'neon', name: 'Neon City', theme: 'city', diff: 1,
      desc: 'Nachtfahrt durch die Stadt. Enge Ecken, Neonlicht.',
      width: 13, grip: 1.05,
      points: [
        [0, -56, 0], [62, -56, 0], [86, -34, 0], [86, 12, 0], [64, 34, 0],
        [34, 34, 0], [14, 54, 2], [14, 84, 4], [-8, 104, 4], [-48, 104, 3],
        [-72, 82, 1], [-72, 40, 0], [-98, 18, 0], [-98, -32, 0], [-76, -56, 0]
      ],
      ramps: [{ frac: 0.93, len: 10, h: 1.2 }],
      boosts: [{ frac: 0.62, lat: 0 }]
    },
    {
      id: 'stunt', name: 'Stunt-Park', theme: 'construction', diff: 1,
      desc: 'Baustelle mit Banden: Kicker, Sprunghügel und Boost-Pads. Hier wird geflogen!',
      width: 15, grip: 0.9, walls: true, wallH: 1.3, bank: 3,
      points: [
        [0, -80, 0], [60, -80, 0], [110, -80, 0], [140, -60, 0], [146, -20, 2], [140, 20, 4],
        [118, 50, 4], [80, 56, 3], [50, 40, 2], [18, 56, 2], [-12, 72, 3], [-52, 76, 4],
        [-92, 70, 4], [-122, 44, 3], [-128, 4, 2], [-122, -40, 1], [-92, -76, 0], [-46, -82, 0]
      ],
      ramps: [], humps: [], boosts: []   // automatisch auf die Geraden verteilt (autoPlaceStunt)
    },
    {
      id: 'schnee', name: 'Schneepass', theme: 'snow', diff: 2,
      desc: 'Wenig Grip, viele Höhenmeter. Driften erwünscht.',
      width: 15, grip: 0.68,
      points: [
        [0, -100, 0], [80, -110, 2], [150, -80, 7], [172, -20, 12], [142, 30, 14],
        [82, 42, 11], [42, 82, 7], [72, 132, 5], [22, 172, 4], [-60, 162, 6],
        [-112, 112, 10], [-122, 42, 11], [-92, -8, 7], [-112, -60, 3], [-70, -100, 0]
      ],
      ramps: [{ frac: 0.575, len: 13, h: 1.6 }]
    },
    {
      id: 'herbst', name: 'Herbstwald', theme: 'autumn', diff: 2,
      desc: 'Kurvige Serpentinen durch den bunten Wald. Kein Meter geradeaus.',
      width: 13, grip: 0.95,
      points: [
        [0, -90, 0], [48, -92, 0], [84, -76, 2], [96, -46, 4], [76, -20, 5], [46, -12, 5],
        [30, 14, 6], [48, 40, 8], [84, 44, 9], [112, 64, 9], [108, 100, 8], [72, 118, 6],
        [38, 102, 5], [12, 124, 6], [-26, 128, 7], [-52, 102, 6], [-38, 70, 4], [-62, 44, 3],
        [-98, 50, 4], [-118, 20, 3], [-102, -16, 2], [-72, -26, 1], [-62, -58, 0], [-36, -88, 0]
      ],
      humps: [{ frac: 0.30, len: 12, h: 1.1 }],
      boosts: [{ frac: 0.965, lat: 0 }]
    },
    {
      id: 'zimmer', name: 'Kinderzimmer', theme: 'toyroom', diff: 2,
      desc: 'Orange Spielzeugbahn: rauf auf die Bücherstapel, Steilkurven, Kicker.',
      width: 12, grip: 1.0, walls: true, wallH: 1.1, deck: true, bank: 4.5,
      points: [
        [0, -70, 0], [50, -70, 0], [86, -56, 3], [98, -22, 7], [82, 8, 10], [48, 14, 12],
        [26, 40, 12], [40, 70, 10], [76, 80, 7], [102, 104, 4], [84, 136, 2], [44, 134, 1],
        [12, 112, 0], [-20, 126, 1], [-56, 122, 4], [-78, 92, 7], [-62, 56, 9], [-82, 24, 9],
        [-102, -6, 6], [-88, -42, 3], [-50, -68, 0]
      ],
      ramps: [{ frac: 0.03, len: 10, h: 1.4 }],
      boosts: [{ frac: 0.004, lat: 0 }]
    },
    {
      id: 'dach', name: 'Rooftop Run', theme: 'skyline', diff: 3,
      desc: 'Nachts 16–38 m über der Stadt: steile Auf- und Abfahrten, Steilkurven, Glasbanden.',
      width: 13, grip: 1.0, walls: true, wallH: 1.6, deck: true, bank: 5, base: 0,
      points: [
        [0, -100, 20], [60, -100, 20], [110, -86, 24], [136, -50, 30], [132, -6, 36], [100, 20, 38],
        [60, 16, 34], [30, 36, 28], [36, 76, 22], [70, 96, 18], [110, 110, 16], [122, 150, 18],
        [86, 176, 22], [36, 166, 26], [-4, 140, 28], [-44, 150, 32], [-86, 136, 34], [-102, 96, 30],
        [-82, 56, 24], [-102, 16, 18], [-122, -30, 16], [-96, -76, 18], [-50, -100, 20]
      ],
      ramps: [{ frac: 0.897, len: 11, h: 1.4 }],
      humps: [{ frac: 0.40, len: 12, h: 1.3 }],
      boosts: [{ frac: 0.015, lat: 0 }, { frac: 0.55, lat: 0 }]
    }
  ];

  RC.AUTO_STUNT = { id: 'stunt', ramps: 4, humps: 4, boosts: 3 };

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function smoothstep(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  RC.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  RC.trackKey = (id, rev) => id + (rev ? '@r' : '');

  // ---------------------------------------------------------------------------
  RC.buildTrack = function (def, reverse) {
    let P = def.points;
    if (reverse) P = [P[0]].concat(P.slice(1).reverse());
    const n = P.length;
    const dense = [];
    const SUB = 40;
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < SUB; k++) {
        const t = k / SUB;
        dense.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t), catmull(p0[2], p1[2], p2[2], p3[2], t)]);
      }
    }
    const cum = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const length = cum[cum.length - 1];
    const N = Math.round(length);
    const step = length / N;
    const px = new Float32Array(N), pz = new Float32Array(N), py = new Float32Array(N), pr = new Float32Array(N), pb = new Float32Array(N);
    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = i * step;
      while (cum[j + 1] < s) j++;
      const a = dense[j], b = dense[(j + 1) % dense.length];
      const t = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
      px[i] = a[0] + (b[0] - a[0]) * t;
      pz[i] = a[1] + (b[1] - a[1]) * t;
      py[i] = a[2] + (b[2] - a[2]) * t;
    }
    for (let pass = 0; pass < 3; pass++) {
      const c = py.slice();
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let k = -6; k <= 6; k++) sum += c[(i + k + N) % N];
        py[i] = sum / 13;
      }
    }
    const tx = new Float32Array(N), tz = new Float32Array(N), rx = new Float32Array(N), rz = new Float32Array(N);
    const curv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      let dx = px[b] - px[a], dz = pz[b] - pz[a];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      tx[i] = dx; tz[i] = dz;
      rx[i] = -dz; rz[i] = dx;
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 4 + N) % N, b = (i + 4) % N;
      let dh = Math.atan2(tx[b], tz[b]) - Math.atan2(tx[a], tz[a]);
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      curv[i] = dh / (8 * step);
    }
    const straightness = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let m = 0;
      for (let k = -25; k < 45; k++) m = Math.max(m, Math.abs(curv[(i + k + N) % N]));
      straightness[i] = m;
    }
    const placeIdx = (frac, len) => {
      let f = frac;
      if (reverse) f = 1 - frac - (len || 0) / length;
      return ((Math.round(f * N) % N) + N) % N;
    };

    let ramps = (def.ramps || []).slice(), humps = (def.humps || []).slice(), boosts = (def.boosts || []).slice();
    if (def._auto) { ramps = def._auto.ramps; humps = def._auto.humps; boosts = def._auto.boosts; }

    const humpInfo = [];
    humps.forEach(hm => {
      const s0 = placeIdx(hm.frac, hm.len), len = Math.round(hm.len / step);
      for (let k = 0; k <= len; k++) { const s = Math.sin(Math.PI * k / len); py[(s0 + k) % N] += hm.h * s * s; }
      humpInfo.push({ start: s0, len: len, h: hm.h });
    });
    const rampInfo = [];
    ramps.forEach(r => {
      const s0 = placeIdx(r.frac, r.len), len = Math.round(r.len / step);
      for (let k = 0; k <= len; k++) pr[(s0 + k) % N] = r.h * Math.pow(k / len, 1.5);
      rampInfo.push({ start: s0, len: len, h: r.h });
    });
    const boostInfo = boosts.map(b => ({ start: placeIdx(b.frac, 4), len: Math.round(4 / step), lat: reverse ? -(b.lat || 0) : (b.lat || 0) }));

    if (def.walls && def.bank) {
      const raw = new Float32Array(N);
      for (let i = 0; i < N; i++) raw[i] = Math.max(-0.32, Math.min(0.32, curv[i] * def.bank));
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let k = -8; k <= 8; k++) s += raw[(i + k + N) % N];
        pb[i] = s / 17;
      }
      const flat = (s0, len) => { for (let k = -6; k <= len + 6; k++) pb[(s0 + k + N) % N] = 0; };
      rampInfo.forEach(r => flat(r.start, r.len)); humpInfo.forEach(r => flat(r.start, r.len)); flat(N - 34, 40);
    }

    const hw = def.width / 2;
    const CURB = 1.3;
    const EDGE = hw + CURB;
    const walls = !!def.walls;
    const wallLimit = EDGE - 0.7;
    // niedrigste Kante der (evtl. geneigten) Fahrbahn – Gelände bleibt darunter
    const pyLow = new Float32Array(N);
    for (let i = 0; i < N; i++) pyLow[i] = walls ? py[i] - EDGE * Math.abs(pb[i]) - 0.6 : py[i];

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]);
      minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]);
    }
    const MARGIN = 55;
    const bounds = { minX: minX - MARGIN, maxX: maxX + MARGIN, minZ: minZ - MARGIN, maxZ: maxZ + MARGIN };

    const CELL = 12;
    const hash = new Map();
    const key = (cx, cz) => cx * 100003 + cz;
    for (let i = 0; i < N; i++) {
      const k = key(Math.floor(px[i] / CELL), Math.floor(pz[i] / CELL));
      let arr = hash.get(k);
      if (!arr) { arr = []; hash.set(k, arr); }
      arr.push(i);
    }

    function hashNearest(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      let best = -1, bestD = Infinity;
      for (let r = 0; r < 40; r++) {
        for (let ix = -r; ix <= r; ix++) {
          for (let iz = -r; iz <= r; iz++) {
            if (Math.max(Math.abs(ix), Math.abs(iz)) !== r) continue;
            const arr = hash.get(key(cx + ix, cz + iz));
            if (!arr) continue;
            for (let q = 0; q < arr.length; q++) {
              const i = arr[q], dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
              if (d < bestD) { bestD = d; best = i; }
            }
          }
        }
        if (best >= 0 && Math.sqrt(bestD) < r * CELL) break;
      }
      if (best < 0) {
        for (let i = 0; i < N; i++) { const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz; if (d < bestD) { bestD = d; best = i; } }
      }
      return best;
    }
    // Schnellweg: vom letzten bekannten Index aus "bergab" laufen (für Autos, ~20x schneller)
    function nearestIndex(x, z, hint) {
      if (hint !== undefined && hint >= 0 && hint < N) {
        let i = hint, dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
        for (let k = 0; k < 80; k++) {
          const a = i + 1 === N ? 0 : i + 1, b = i === 0 ? N - 1 : i - 1;
          let ax = px[a] - x, az = pz[a] - z; const da = ax * ax + az * az;
          ax = px[b] - x; az = pz[b] - z; const db = ax * ax + az * az;
          if (da < d && da <= db) { i = a; d = da; } else if (db < d) { i = b; d = db; } else break;
        }
        if (d < 400) return i; // innerhalb 20 m: eindeutig (Streckenteile liegen > 49 m auseinander)
      }
      return hashNearest(x, z);
    }

    const groundBase = def.base || 0;
    function baseTerrain(x, z) {
      if (def.deck) return groundBase;
      const a = { desert: 2.2, snow: 2.6, garden: 0.6, autumn: 2.0, construction: 1.2 }[def.theme] || 0;
      if (a === 0) return 0;
      return a * (Math.sin(x * 0.031) * Math.cos(z * 0.027) + 0.5 * Math.sin(x * 0.071 + z * 0.053));
    }

    function project(i, x, z, out) {
      let a = i, b = (i + 1) % N;
      let dx = px[b] - px[a], dz = pz[b] - pz[a];
      let L2 = dx * dx + dz * dz;
      let t = ((x - px[a]) * dx + (z - pz[a]) * dz) / L2;
      if (t < 0) {
        a = (i - 1 + N) % N; b = i;
        dx = px[b] - px[a]; dz = pz[b] - pz[a];
        L2 = dx * dx + dz * dz;
        t = ((x - px[a]) * dx + (z - pz[a]) * dz) / L2;
      }
      t = Math.max(0, Math.min(1, t));
      const ix = x - (px[a] + dx * t), iz = z - (pz[a] + dz * t);
      const nrx = rx[a] + (rx[b] - rx[a]) * t, nrz = rz[a] + (rz[b] - rz[a]) * t;
      out.a = a; out.b = b; out.t = t;
      out.d = ix * nrx + iz * nrz;
      out.yb = py[a] + (py[b] - py[a]) * t;
      out.bank = pb[a] + (pb[b] - pb[a]) * t;
      return out;
    }

    // Gelände-Höhenfeld (lazy)
    let hf = null, gw = 0, gh = 0;
    const G = 1;
    function buildHeightfield() {
      let maxRoadY = 0;
      for (let i = 0; i < N; i++) maxRoadY = Math.max(maxRoadY, Math.abs(pyLow[i]));
      const FALL0 = 8, FALLK = 2.4;
      const RCAP = EDGE + FALL0 + FALLK * (maxRoadY + 3);
      gw = Math.ceil((bounds.maxX - bounds.minX) / G) + 1;
      gh = Math.ceil((bounds.maxZ - bounds.minZ) / G) + 1;
      hf = new Float32Array(gw * gh);
      if (def.deck) { hf.fill(groundBase); return; }
      const rings = Math.ceil(RCAP / CELL), RCAP2 = RCAP * RCAP, inner = EDGE;
      for (let gz = 0; gz < gh; gz++) {
        for (let gx = 0; gx < gw; gx++) {
          const x = bounds.minX + gx * G, z = bounds.minZ + gz * G;
          const base = baseTerrain(x, z);
          const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
          let sw = 0, swd = 0, wmax = 0;
          for (let ix = -rings; ix <= rings; ix++) {
            for (let iz = -rings; iz <= rings; iz++) {
              const arr = hash.get(key(cx + ix, cz + iz));
              if (!arr) continue;
              for (let q = 0; q < arr.length; q++) {
                const i = arr[q];
                const dx = px[i] - x, dz = pz[i] - z, d2 = dx * dx + dz * dz;
                if (d2 > RCAP2) continue;
                const dy = pyLow[i] - base;
                const w = 1 - smoothstep((Math.sqrt(d2) - inner) / (FALL0 + FALLK * Math.abs(dy)));
                if (w <= 0) continue;
                const w4 = w * w * w * w;
                sw += w4; swd += w4 * dy;
                if (w > wmax) wmax = w;
              }
            }
          }
          hf[gz * gw + gx] = sw <= 0 ? base : base + wmax * (swd / sw);
        }
      }
    }
    function terrainAt(x, z) {
      if (!hf) buildHeightfield();
      let fx = (x - bounds.minX) / G, fz = (z - bounds.minZ) / G;
      fx = Math.max(0, Math.min(gw - 1.001, fx));
      fz = Math.max(0, Math.min(gh - 1.001, fz));
      const ix = Math.floor(fx), iz = Math.floor(fz);
      const u = fx - ix, v = fz - iz;
      const i0 = iz * gw + ix;
      return (hf[i0] * (1 - u) + hf[i0 + 1] * u) * (1 - v) + (hf[i0 + gw] * (1 - u) + hf[i0 + gw + 1] * u) * v;
    }

    const qp = {};
    function query(x, z, out, hint) {
      out = out || {};
      const i = nearestIndex(x, z, hint);
      project(i, x, z, qp);
      const a = qp.a, b = qp.b, t = qp.t, d = qp.d, yb = qp.yb, bank = qp.bank;
      const ad = Math.abs(d);
      let ramp = 0;
      if (pr[a] > 0 || pr[b] > 0) {
        if (pr[a] > 0 && pr[b] === 0) ramp = pr[a];
        else ramp = pr[a] + (pr[b] - pr[a]) * t;
      }
      let y;
      if (ad <= hw) y = yb + ramp + d * bank;
      else if (ad <= EDGE) y = yb + d * bank;
      else if (walls) y = yb + Math.sign(d) * EDGE * bank;
      else y = terrainAt(x, z);
      out.y = y;
      out.d = d;
      out.idx = (t > 0.5) ? b : a;
      out.onRoad = walls || ad <= EDGE;
      out.onCurb = ad > hw && ad <= EDGE;
      out.ramp = ad <= hw ? ramp : 0;
      out.roadY = yb;
      out.bank = bank;
      return out;
    }
    const tmpQ = {};
    function height(x, z, hint) { return query(x, z, tmpQ, hint).y; }
    // Höhe der sichtbaren Geländeoberfläche (für das Terrain-Mesh): immer unter der Fahrbahn
    const vq = {};
    function visualGround(x, z) {
      query(x, z, vq);
      const ad = Math.abs(vq.d);
      if (walls) return ad <= EDGE + 3 ? vq.roadY - EDGE * Math.abs(vq.bank) - 0.6 : terrainAt(x, z);
      return ad <= EDGE + 0.6 ? vq.roadY - 0.15 : terrainAt(x, z);
    }

    const cones = [];
    if (!walls) {
      for (let i = 0; i < N; i += 7) {
        if (Math.abs(curv[i]) > 0.028) {
          const side = curv[i] > 0 ? -1 : 1;
          const off = (EDGE + 1.2) * side;
          cones.push({ x: px[i] + rx[i] * off, z: pz[i] + rz[i] * off });
        }
      }
    }

    // Item-Box-Reihen (Item-Chaos): 4 Reihen, nicht auf Rampen / Hügeln / Boosts / Start
    const blocked = new Uint8Array(N);
    const block = (s, len, pad) => { for (let k = -pad; k <= len + pad; k++) blocked[(s + k + N) % N] = 1; };
    rampInfo.forEach(r => block(r.start, r.len, 16)); humpInfo.forEach(r => block(r.start, r.len, 12));
    boostInfo.forEach(r => block(r.start, r.len, 10)); block(N - 40, 60, 0);
    const itemRows = [];
    [0.22, 0.47, 0.7, 0.9].forEach(f => {
      let best = -1, bestS = Infinity;
      const c = Math.round(f * N), span = Math.round(0.09 * N);
      for (let k = -span; k <= span; k += 2) {
        const i = (c + k + N) % N;
        if (blocked[i]) continue;
        const s = straightness[i] + Math.abs(k) / N * 0.05;
        if (s < bestS) { bestS = s; best = i; }
      }
      if (best >= 0) { itemRows.push(best); block(best, 0, 30); }
    });
    itemRows.sort((a, b) => a - b);

    return {
      def, key: RC.trackKey(def.id, reverse), reverse: !!reverse,
      N, step, length, hw, CURB, EDGE, walls, wallLimit, px, pz, py, pr, pb, pyLow, tx, tz, rx, rz, curv, straightness,
      rampInfo, humpInfo, boostInfo, itemRows, bounds, cones, nearestIndex, query, height, baseTerrain, terrainAt, visualGround,
      headingAt: i => Math.atan2(tx[i], tz[i]),
      roadY: (i, off) => py[i] + off * pb[i]
    };
  };

  RC.autoPlaceStunt = function () {
    const def = RC.TRACK_DEFS.find(d => d.id === RC.AUTO_STUNT.id);
    if (!def || def._auto) return;
    const T = RC.buildTrack(def, false);
    const N = T.N, used = new Uint8Array(N);
    const free = (s, len) => { for (let k = -18; k < len + 26; k++) if (used[(s + k + N) % N]) return false; return true; };
    const mark = (s, len) => { for (let k = 0; k < len; k++) used[(s + k) % N] = 1; };
    mark(N - 40, 60);
    const cand = [];
    for (let i = 0; i < N; i += 2) cand.push(i);
    cand.sort((a, b) => T.straightness[a] - T.straightness[b]);
    const pick = (len, maxCurv) => {
      for (const i of cand) {
        if (T.straightness[i] > maxCurv) break;
        if (free(i, len)) { mark(i, len); return i / N; }
      }
      return null;
    };
    const auto = { ramps: [], humps: [], boosts: [] };
    for (let k = 0; k < Math.max(RC.AUTO_STUNT.ramps, RC.AUTO_STUNT.humps); k++) {
      if (k < RC.AUTO_STUNT.ramps) { const f = pick(14, 0.02); if (f !== null) auto.ramps.push({ frac: f, len: 13, h: 1.8 }); }
      if (k < RC.AUTO_STUNT.humps) { const f = pick(14, 0.03); if (f !== null) auto.humps.push({ frac: f, len: 11, h: 1.2 }); }
    }
    const lats = [0, -4, 4];
    for (let k = 0; k < RC.AUTO_STUNT.boosts; k++) { const f = pick(6, 0.035); if (f !== null) auto.boosts.push({ frac: f, lat: lats[k % 3] }); }
    def._auto = auto;
  };
})(typeof window !== 'undefined' ? window : globalThis);
