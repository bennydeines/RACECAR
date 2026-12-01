/* RC RUSH – Streckendaten + Streckengeometrie (reines JS, kein Three.js) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};

  // ---------------------------------------------------------------------------
  // Streckendefinitionen. Punkte: [x, z, y]  (Meter). Geschlossene Schleife.
  // ramps: at = Position in Metern ab Start/Ziel, len = Länge, h = Höhe
  // ---------------------------------------------------------------------------
  RC.TRACK_DEFS = [
    {
      id: 'garten',
      name: 'Gartenparty',
      desc: 'Sonniger Garten, flüssige Kurven, ein Kicker. Ideal zum Einfahren.',
      theme: 'garden',
      width: 14,
      grip: 1.0,
      points: [
        [0, -60, 0], [70, -60, 0], [112, -42, 0], [118, 0, 0], [92, 26, 0],
        [52, 22, 0], [30, 48, 0], [48, 82, 0], [18, 108, 0], [-40, 102, 0],
        [-82, 70, 0], [-94, 18, 0], [-78, -32, 0], [-42, -58, 0]
      ],
      ramps: [{ frac: 0.765, len: 12, h: 1.4 }]
    },
    {
      id: 'canyon',
      name: 'Canyon Rush',
      desc: 'Wüste mit Höhenmetern und zwei großen Sprüngen.',
      theme: 'desert',
      width: 15,
      grip: 0.92,
      points: [
        [0, -80, 0], [90, -80, 0], [142, -50, 3], [152, 10, 7], [124, 62, 8],
        [62, 74, 5], [22, 44, 1], [-22, 44, 0], [-62, 84, 3], [-122, 74, 6],
        [-152, 22, 6], [-142, -40, 3], [-84, -80, 0]
      ],
      ramps: [{ frac: 0.045, len: 14, h: 2.0 }, { frac: 0.235, len: 12, h: 1.6 }]
    },
    {
      id: 'neon',
      name: 'Neon City',
      desc: 'Nachtfahrt durch die Stadt. Enge Ecken, Neonlicht, Brücke.',
      theme: 'city',
      width: 13,
      grip: 1.05,
      points: [
        [0, -56, 0], [62, -56, 0], [86, -34, 0], [86, 12, 0], [64, 34, 0],
        [34, 34, 0], [14, 54, 2], [14, 84, 4], [-8, 104, 4], [-48, 104, 3],
        [-72, 82, 1], [-72, 40, 0], [-98, 18, 0], [-98, -32, 0], [-76, -56, 0]
      ],
      ramps: [{ frac: 0.93, len: 10, h: 1.2 }]
    },
    {
      id: 'schnee',
      name: 'Schneepass',
      desc: 'Wenig Grip, viele Höhenmeter. Driften erwünscht.',
      theme: 'snow',
      width: 15,
      grip: 0.68,
      points: [
        [0, -100, 0], [80, -110, 2], [150, -80, 7], [172, -20, 12], [142, 30, 14],
        [82, 42, 11], [42, 82, 7], [72, 132, 5], [22, 172, 4], [-60, 162, 6],
        [-112, 112, 10], [-122, 42, 11], [-92, -8, 7], [-112, -60, 3], [-70, -100, 0]
      ],
      ramps: [{ frac: 0.575, len: 13, h: 1.6 }]
    }
  ];

  // ---------------------------------------------------------------------------
  // Hilfsfunktionen
  // ---------------------------------------------------------------------------
  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function smoothstep(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  // Deterministischer Zufall (gleiche Deko bei jedem Laden)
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

  // ---------------------------------------------------------------------------
  // Strecke bauen
  // ---------------------------------------------------------------------------
  RC.buildTrack = function (def) {
    const P = def.points, n = P.length;
    // 1) dicht abtasten
    const dense = [];
    const SUB = 40;
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < SUB; k++) {
        const t = k / SUB;
        dense.push([
          catmull(p0[0], p1[0], p2[0], p3[0], t),
          catmull(p0[1], p1[1], p2[1], p3[1], t),
          catmull(p0[2], p1[2], p2[2], p3[2], t)
        ]);
      }
    }
    // 2) Bogenlänge
    const cum = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const length = cum[cum.length - 1];
    const N = Math.round(length); // ~1 m Abstand
    const step = length / N;
    // 3) gleichmäßig neu abtasten
    const px = new Float32Array(N), pz = new Float32Array(N), py = new Float32Array(N), pr = new Float32Array(N);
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
    // Höhenprofil leicht glätten
    for (let pass = 0; pass < 3; pass++) {
      const c = py.slice();
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let k = -6; k <= 6; k++) sum += c[(i + k + N) % N];
        py[i] = sum / 13;
      }
    }
    // 4) Tangenten / Normalen (rechts = (-tz, tx) bei Blick in +Tangente)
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
      const h1 = Math.atan2(tx[a], tz[a]), h2 = Math.atan2(tx[b], tz[b]);
      let dh = h2 - h1;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      curv[i] = dh / (8 * step); // 1/m, Vorzeichen = Richtung
    }
    // 5) Rampen
    const rampInfo = [];
    (def.ramps || []).forEach(r => {
      const s0 = Math.round(r.frac * N);
      const len = Math.round(r.len / step);
      for (let k = 0; k <= len; k++) {
        const i = (s0 + k) % N;
        const u = k / len;
        pr[i] = r.h * Math.pow(u, 1.5);
      }
      rampInfo.push({ start: s0, len: len, h: r.h });
    });

    const hw = def.width / 2;
    const CURB = 1.3;

    // Bounding Box
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]);
      minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]);
    }
    const MARGIN = 55;
    const bounds = { minX: minX - MARGIN, maxX: maxX + MARGIN, minZ: minZ - MARGIN, maxZ: maxZ + MARGIN };

    // 6) Spatial Hash
    const CELL = 12;
    const hash = new Map();
    const key = (cx, cz) => cx * 100003 + cz;
    for (let i = 0; i < N; i++) {
      const k = key(Math.floor(px[i] / CELL), Math.floor(pz[i] / CELL));
      let arr = hash.get(k);
      if (!arr) { arr = []; hash.set(k, arr); }
      arr.push(i);
    }

    function nearestIndex(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      let best = -1, bestD = Infinity;
      for (let r = 0; r < 40; r++) {
        // Ring r absuchen
        for (let ix = -r; ix <= r; ix++) {
          for (let iz = -r; iz <= r; iz++) {
            if (Math.max(Math.abs(ix), Math.abs(iz)) !== r) continue;
            const arr = hash.get(key(cx + ix, cz + iz));
            if (!arr) continue;
            for (let q = 0; q < arr.length; q++) {
              const i = arr[q];
              const dx = px[i] - x, dz = pz[i] - z;
              const d = dx * dx + dz * dz;
              if (d < bestD) { bestD = d; best = i; }
            }
          }
        }
        // Abbruch, wenn sicher kein näherer Punkt mehr kommen kann
        if (best >= 0 && Math.sqrt(bestD) < r * CELL) break;
      }
      if (best < 0) { // Fallback brute force
        for (let i = 0; i < N; i++) {
          const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; best = i; }
        }
      }
      return best;
    }

    function baseTerrain(x, z) {
      const a = def.theme === 'desert' ? 2.2 : def.theme === 'snow' ? 2.6 : def.theme === 'garden' ? 0.6 : 0.0;
      if (a === 0) return 0;
      return a * (Math.sin(x * 0.031) * Math.cos(z * 0.027) + 0.5 * Math.sin(x * 0.071 + z * 0.053));
    }

    // Projektion auf die Mittellinie rund um Stützpunkt i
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
      return out;
    }

    // ---- Gelände-Höhenfeld vorberechnen (glatte Böschungen, keine Kanten) ----
    let maxRoadY = 0;
    for (let i = 0; i < N; i++) maxRoadY = Math.max(maxRoadY, Math.abs(py[i]));
    const FALL0 = 8, FALLK = 2.4;
    const RCAP = hw + CURB + FALL0 + FALLK * (maxRoadY + 3);
    const G = 1; // Rasterweite 1 m
    const gw = Math.ceil((bounds.maxX - bounds.minX) / G) + 1;
    const gh = Math.ceil((bounds.maxZ - bounds.minZ) / G) + 1;
    const hf = new Float32Array(gw * gh);
    const pj = {};
    // Jeder Stützpunkt im Umkreis zieht das Gelände auf seine Höhe (stetig, auch bei 3+ Streckenteilen)
    const rings = Math.ceil(RCAP / CELL);
    const RCAP2 = RCAP * RCAP;
    const inner = hw + CURB;
    function computeTerrain(x, z) {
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
            const dist = Math.sqrt(d2);
            const dy = py[i] - base;
            const fall = FALL0 + FALLK * Math.abs(dy);
            const w = 1 - smoothstep((dist - inner) / fall);
            if (w <= 0) continue;
            const w4 = w * w * w * w;
            sw += w4; swd += w4 * dy;
            if (w > wmax) wmax = w;
          }
        }
      }
      if (sw <= 0) return base;
      return base + wmax * (swd / sw);
    }
    for (let gz = 0; gz < gh; gz++) {
      for (let gx = 0; gx < gw; gx++) {
        hf[gz * gw + gx] = computeTerrain(bounds.minX + gx * G, bounds.minZ + gz * G);
      }
    }
    function terrainAt(x, z) {
      let fx = (x - bounds.minX) / G, fz = (z - bounds.minZ) / G;
      fx = Math.max(0, Math.min(gw - 1.001, fx));
      fz = Math.max(0, Math.min(gh - 1.001, fz));
      const ix = Math.floor(fx), iz = Math.floor(fz);
      const u = fx - ix, v = fz - iz;
      const i0 = iz * gw + ix;
      const h00 = hf[i0], h10 = hf[i0 + 1], h01 = hf[i0 + gw], h11 = hf[i0 + gw + 1];
      return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
    }

    // Abfrage: Höhe + Infos an Position (x,z). out-Objekt wird wiederverwendet.
    const qp = {};
    function query(x, z, out) {
      out = out || {};
      const i = nearestIndex(x, z);
      project(i, x, z, qp);
      const a = qp.a, b = qp.b, t = qp.t, d = qp.d, yb = qp.yb;
      const ad = Math.abs(d);
      let ramp = 0;
      if (pr[a] > 0 || pr[b] > 0) {
        if (pr[a] > 0 && pr[b] === 0) ramp = pr[a];        // harte Abrisskante
        else ramp = pr[a] + (pr[b] - pr[a]) * t;
      }
      let y;
      if (ad <= hw) y = yb + ramp;
      else if (ad <= hw + CURB) y = yb;
      else y = terrainAt(x, z);
      out.y = y;
      out.d = d;
      out.idx = (t > 0.5) ? b : a;
      out.onRoad = ad <= hw + CURB;
      out.onCurb = ad > hw && ad <= hw + CURB;
      out.ramp = ad <= hw ? ramp : 0;
      out.roadY = yb;
      return out;
    }

    const tmpQ = {};
    function height(x, z) { return query(x, z, tmpQ).y; }

    // Kegel-Positionen an engen Kurven
    const cones = [];
    for (let i = 0; i < N; i += 7) {
      if (Math.abs(curv[i]) > 0.028) {
        const side = curv[i] > 0 ? -1 : 1; // Innenseite der Kurve
        const off = (hw + CURB + 1.2) * side;
        cones.push({ x: px[i] + rx[i] * off, z: pz[i] + rz[i] * off });
      }
    }

    return {
      def, N, step, length, hw, CURB, px, pz, py, pr, tx, tz, rx, rz, curv,
      rampInfo, bounds, cones, nearestIndex, query, height, baseTerrain, terrainAt,
      headingAt: i => Math.atan2(tx[i], tz[i])
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
