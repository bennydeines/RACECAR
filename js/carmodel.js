/* RC RUSH – RC-Fahrzeuge als 3D-Modelle (nur Primitive): Buggy, Monster-Truck, Tourenwagen, Drifter */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['carmodel'] = 4;

  RC.CAR_COLORS = [
    { name: 'Racing Gelb', hex: 0xffc20e }, { name: 'Guards Rot', hex: 0xe0262b },
    { name: 'Miami Blau', hex: 0x1fa3e0 }, { name: 'Python Grün', hex: 0x3fbf3a },
    { name: 'Lava Orange', hex: 0xff6a13 }, { name: 'Weiß', hex: 0xf2f2f2 },
    { name: 'Violett', hex: 0x8e44ff }, { name: 'Schwarz', hex: 0x2a2a2e }
  ];

  const SHAPES = {
    buggy: { R: 0.38, W: 0.34, track: 0.66, axF: 0.78, axR: -0.72, ride: 0 },
    truck: { R: 0.6, W: 0.48, track: 0.8, axF: 0.82, axR: -0.78, ride: 0.34 },
    touring: { R: 0.3, W: 0.3, track: 0.64, axF: 0.86, axR: -0.84, ride: -0.08 },
    drifter: { R: 0.34, W: 0.38, track: 0.7, axF: 0.82, axR: -0.78, ride: -0.04 }
  };
  const geoCache = {};
  const box = (w, h, d) => geoCache['b' + w + h + d] || (geoCache['b' + w + h + d] = new THREE.BoxGeometry(w, h, d));

  RC.createCarModel = function (color, opts) {
    opts = opts || {};
    const ghost = !!opts.ghost;
    const kind = opts.cls || 'buggy';
    const sh = SHAPES[kind] || SHAPES.buggy;
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    const gc = opts.ghostColor || 0x9fe8ff;
    const mk = (params) => ghost
      ? new THREE.MeshStandardMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.35, transparent: true, opacity: 0.33, depthWrite: false, roughness: 0.5 })
      : new THREE.MeshStandardMaterial(params);

    const paint = mk({ color: color, roughness: 0.32, metalness: 0.15 });
    const dark = mk({ color: 0x1d1f24, roughness: 0.8 });
    const glass = mk({ color: 0x0d1626, roughness: 0.1, metalness: 0.4 });
    const tireM = mk({ color: 0x151515, roughness: 0.95 });
    const rimM = mk({ color: kind === 'touring' ? 0xffd200 : 0xc9ccd2, roughness: 0.3, metalness: 0.6 });
    const headM = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d8, emissiveIntensity: 1.2 });
    const tailM = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 0.6 });
    const accentM = mk({ color: 0x111111, roughness: 0.5 });
    const mats = [paint, dark, glass, tireM, rimM, headM, tailM, accentM];

    const add = (parent, geo, mat, x, y, z, rx, ry, rz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = !ghost; m.receiveShadow = false;
      parent.add(m);
      return m;
    };

    const chassis = new THREE.Group(); root.add(chassis);
    const cy = sh.R * 0.8 + sh.ride;          // Höhe der Bodenplatte
    add(chassis, box(0.95, 0.09, 2.0), dark, 0, cy, 0);
    [sh.axF, sh.axR].forEach(z => add(chassis, box(sh.track * 2 - 0.1, 0.06, 0.12), dark, 0, sh.R + 0.02, z));
    if (kind === 'truck') { // Federbeine
      [sh.axF, sh.axR].forEach(z => [-0.42, 0.42].forEach(x => add(chassis, box(0.08, 0.5, 0.08), accentM, x, sh.R + 0.2, z, 0, 0, x * 0.6)));
    }
    const body = new THREE.Group(); body.position.y = cy - 0.3; chassis.add(body);

    if (kind === 'truck') {
      add(body, box(1.2, 0.34, 1.9), paint, 0, 0.62, -0.05);
      add(body, box(1.05, 0.38, 0.9), paint, 0, 0.98, -0.15);
      add(body, box(0.98, 0.28, 0.06), glass, 0, 1.0, 0.31, -0.25, 0, 0);
      [-0.53, 0.53].forEach(x => add(body, box(0.04, 0.26, 0.7), glass, x, 1.0, -0.15));
      add(body, box(1.0, 0.06, 0.06), dark, 0, 1.24, -0.6);   // Überrollbügel
      [-0.48, 0.48].forEach(x => add(body, box(0.06, 0.32, 0.06), dark, x, 1.08, -0.6));
      [-0.52, 0.52].forEach(x => add(body, box(0.22, 0.12, 1.95), accentM, x * 1.08, 0.48, -0.05)); // Kotflügel
      add(body, box(1.2, 0.14, 0.12), dark, 0, 0.5, 0.95);
      [-0.38, 0.38].forEach(x => add(body, box(0.18, 0.1, 0.04), headM, x, 0.66, 0.92));
      [-0.4, 0.4].forEach(x => add(body, box(0.18, 0.1, 0.04), tailM, x, 0.64, -1.0));
    } else if (kind === 'touring') {
      add(body, box(1.08, 0.2, 2.2), paint, 0, 0.42, 0);
      add(body, box(1.0, 0.12, 0.6), paint, 0, 0.4, 1.05, 0.12, 0, 0);
      add(body, box(0.86, 0.22, 0.95), glass, 0, 0.62, -0.15);
      add(body, box(0.82, 0.04, 0.7), paint, 0, 0.74, -0.18);
      add(body, box(0.24, 0.012, 2.22), accentM, 0.2, 0.525, 0);
      add(body, box(0.24, 0.012, 2.22), accentM, -0.2, 0.525, 0);
      [-0.44, 0.44].forEach(x => add(body, box(0.05, 0.3, 0.12), dark, x, 0.62, -0.98));
      add(body, box(1.3, 0.05, 0.36), paint, 0, 0.8, -1.0, -0.1, 0, 0);
      add(body, box(1.12, 0.1, 0.1), dark, 0, 0.3, 1.16);
      [-0.36, 0.36].forEach(x => add(body, box(0.2, 0.06, 0.04), headM, x, 0.44, 1.12));
      [-0.36, 0.36].forEach(x => add(body, box(0.22, 0.06, 0.04), tailM, x, 0.46, -1.11));
    } else if (kind === 'drifter') {
      add(body, box(1.22, 0.24, 1.9), paint, 0, 0.45, -0.02);
      add(body, box(1.12, 0.14, 0.5), paint, 0, 0.42, 0.98, 0.2, 0, 0);
      [-0.63, 0.63].forEach(x => add(body, box(0.1, 0.18, 0.55), paint, x, 0.42, 0.72));   // Widebody
      [-0.63, 0.63].forEach(x => add(body, box(0.1, 0.18, 0.55), paint, x, 0.42, -0.72));
      add(body, box(0.84, 0.24, 0.85), glass, 0, 0.68, -0.1);
      add(body, box(0.8, 0.05, 0.62), paint, 0, 0.82, -0.12);
      add(body, box(1.14, 0.08, 0.22), paint, 0, 0.62, -0.92, -0.35, 0, 0);    // Entenbürzel
      add(body, box(1.2, 0.12, 0.1), dark, 0, 0.32, 1.12);
      [-0.38, 0.38].forEach(x => add(body, box(0.22, 0.05, 0.04), headM, x, 0.48, 1.18));
      [-0.4, 0.4].forEach(x => add(body, box(0.24, 0.06, 0.04), tailM, x, 0.5, -0.97));
    } else {
      add(body, box(1.0, 0.28, 1.55), paint, 0, 0.55, -0.05);
      add(body, box(0.95, 0.16, 0.55), paint, 0, 0.5, 0.82, 0.32, 0, 0);
      [-0.56, 0.56].forEach(x => add(body, box(0.16, 0.2, 1.1), paint, x, 0.48, -0.1));
      add(body, box(0.72, 0.26, 0.72), glass, 0, 0.8, -0.12);
      add(body, box(0.76, 0.05, 0.6), paint, 0, 0.95, -0.2);
      add(body, box(0.22, 0.012, 1.56), accentM, 0, 0.695, -0.05);
      [-0.38, 0.38].forEach(x => add(body, box(0.06, 0.38, 0.12), dark, x, 0.85, -0.78));
      add(body, box(1.25, 0.05, 0.38), paint, 0, 1.06, -0.82, -0.12, 0, 0);
      [-0.62, 0.62].forEach(x => add(body, box(0.04, 0.2, 0.42), dark, x, 1.06, -0.82));
      add(body, box(1.05, 0.12, 0.12), dark, 0, 0.36, 1.07);
      add(body, box(0.9, 0.12, 0.1), dark, 0, 0.4, -0.9);
      [-0.32, 0.32].forEach(x => add(body, box(0.18, 0.07, 0.04), headM, x, 0.53, 1.09));
      [-0.3, 0.3].forEach(x => add(body, box(0.2, 0.07, 0.04), tailM, x, 0.56, -0.86));
    }
    const antenna = new THREE.Group(); antenna.position.set(0.36, kind === 'truck' ? 1.15 : 0.7, -0.6); body.add(antenna);
    add(antenna, new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), dark, 0, 0.47, 0);
    add(antenna, new THREE.SphereGeometry(0.04, 6, 4), ghost ? dark : new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 0.6 }), 0, 0.96, 0);

    let flame = null, shield = null, shieldWire = null;
    if (!ghost) {
      flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x66f6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.rotation.x = -Math.PI / 2; flame.position.set(0, 0.5, kind === 'touring' ? -1.5 : -1.35); flame.visible = false;
      body.add(flame);
      // Schild-Blase
      shield = new THREE.Mesh(new THREE.SphereGeometry(1.55, 20, 14), new THREE.MeshBasicMaterial({ color: 0x47d7ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
      shieldWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, wireframe: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
      shield.position.y = shieldWire.position.y = cy + 0.3;
      shield.add(shieldWire); shieldWire.position.y = 0;
      shield.visible = false; shield.renderOrder = 7;
      root.add(shield);
      mats.push(flame.material, shield.material, shieldWire.material);
    }

    const R = sh.R;
    const wheelGeo = new THREE.CylinderGeometry(R, R, sh.W, 16); wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(R * 0.58, R * 0.58, sh.W + 0.02, 10); rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(sh.W + 0.03, R * 0.18, R * 1.05);
    const wheels = [], steerPivots = [];
    [[sh.track, sh.axF, true], [-sh.track, sh.axF, true], [sh.track, sh.axR, false], [-sh.track, sh.axR, false]].forEach(([x, z, front]) => {
      const pivot = new THREE.Group(); pivot.position.set(x, R, z); chassis.add(pivot);
      const spin = new THREE.Group(); pivot.add(spin);
      add(spin, wheelGeo, tireM, 0, 0, 0); add(spin, rimGeo, rimM, 0, 0, 0); add(spin, spokeGeo, dark, 0, 0, 0);
      wheels.push(spin);
      if (front) steerPivots.push(pivot);
    });
    const wheelScale = 0.38 / R;

    let blob = null;
    if (!ghost) {
      blob = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.5), new THREE.MeshBasicMaterial({ map: RC.blobTex || (RC.blobTex = makeBlob()), transparent: true, depthWrite: false, opacity: 0.55 }));
      blob.renderOrder = 1;
    }

    // Namensschild (Bots + Mitspieler)
    let tag = null;
    if (opts.label) {
      const tex = RC.canvasTex(256, 64, (g, w, h) => {
        g.fillStyle = 'rgba(10,12,20,0.7)';
        const r = 14; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
        g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(10, 18, 8, 28);
        g.fillStyle = '#fff'; g.font = '800 32px system-ui, Arial'; g.textBaseline = 'middle'; g.fillText(opts.label, 28, h / 2 + 2);
      }, false);
      tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      tag.scale.set(2.4, 0.6, 1); tag.position.y = cy + 1.6; tag.renderOrder = 8;
      root.add(tag);
      mats.push(tag.material);
    }

    return {
      root, body, wheels, steerPivots, antenna, blob, tailM, flame, shield, tag,
      setFromCar(car, time) {
        root.position.set(car.x, car.y, car.z);
        root.rotation.set(car.pitch, car.heading, car.roll);
        body.rotation.set(-car.bodyPitch, 0, car.bodyRoll);
        body.position.y = cy - 0.3 + car.bounce * (kind === 'truck' ? 1.0 : 0.6);
        steerPivots.forEach(p => { p.rotation.y = -car.steer * 0.5; });
        const spin = car.wheelSpin * wheelScale;
        wheels.forEach(w => { w.rotation.x = spin; });
        antenna.rotation.x = -car.bodyPitch * 4 + (car.grounded ? 0 : 0.25);
        antenna.rotation.z = car.bodyRoll * 3;
        if (!ghost) tailM.emissiveIntensity = car.braking ? 2.2 : 0.6;
        if (flame) {
          flame.visible = car.boostT > 0;
          if (flame.visible) { const s = 0.8 + Math.random() * 0.5; flame.scale.set(1, s * Math.min(1, car.boostT * 2 + 0.3), 1); }
        }
        if (shield) {
          shield.visible = car.shieldT > 0;
          if (shield.visible) {
            const blink = car.shieldT < 2 ? (Math.sin(time * 18) > 0 ? 1 : 0.35) : 1;
            shield.material.opacity = 0.16 * blink;
            shieldWire.material.opacity = 0.35 * blink;
            shieldWire.rotation.y = time * 0.8; shieldWire.rotation.x = time * 0.5;
          }
        }
        if (blob) {
          const gy = car.groundY !== undefined ? car.groundY : car.y;
          blob.position.set(car.x, gy + 0.07, car.z);
          blob.rotation.set(-Math.PI / 2, 0, car.heading);
          blob.material.opacity = Math.max(0.1, 0.55 - Math.max(0, car.y - gy) * 0.12);
        }
      },
      setFromPose(p, spin) {
        root.position.set(p.x, p.y, p.z);
        root.rotation.set(p.pitch, p.heading, p.roll);
        wheels.forEach(w => { w.rotation.x = spin; });
      },
      setLayer(l) { root.traverse(o => o.layers.set(l)); },
      prewarm(on) { if (flame) flame.visible = on; if (shield) shield.visible = on; },
      dispose() {
        mats.forEach(m => { if (m.map && m.map !== RC.blobTex) m.map.dispose(); m.dispose(); });
        wheelGeo.dispose(); rimGeo.dispose(); spokeGeo.dispose();
        if (blob) { blob.geometry.dispose(); blob.material.dispose(); }
      }
    };
  };

  function makeBlob() {
    return RC.canvasTex(64, 96, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
      gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.scale(1, h / w); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.restore();
    }, false);
  }
})(window);
