/* RC RUSH – RC-Buggy als 3D-Modell (nur Primitive) */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['carmodel'] = 3;

  RC.CAR_COLORS = [
    { name: 'Racing Gelb', hex: 0xffc20e }, { name: 'Guards Rot', hex: 0xe0262b },
    { name: 'Miami Blau', hex: 0x1fa3e0 }, { name: 'Python Grün', hex: 0x3fbf3a },
    { name: 'Lava Orange', hex: 0xff6a13 }, { name: 'Weiß', hex: 0xf2f2f2 },
    { name: 'Violett', hex: 0x8e44ff }, { name: 'Schwarz', hex: 0x2a2a2e }
  ];

  RC.createCarModel = function (color, opts) {
    opts = opts || {};
    const ghost = !!opts.ghost;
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
    const rimM = mk({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.6 });
    const headM = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d8, emissiveIntensity: 1.2 });
    const tailM = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 0.6 });
    const accentM = mk({ color: 0x111111, roughness: 0.5 });

    const add = (parent, geo, mat, x, y, z, rx, ry, rz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = !ghost; m.receiveShadow = !ghost;
      parent.add(m);
      return m;
    };

    const chassis = new THREE.Group(); root.add(chassis);
    add(chassis, new THREE.BoxGeometry(0.95, 0.09, 2.0), dark, 0, 0.3, 0);
    [0.78, -0.72].forEach(z => add(chassis, new THREE.BoxGeometry(1.25, 0.06, 0.12), dark, 0, 0.38, z));
    const body = new THREE.Group(); chassis.add(body);
    add(body, new THREE.BoxGeometry(1.0, 0.28, 1.55), paint, 0, 0.55, -0.05);
    add(body, new THREE.BoxGeometry(0.95, 0.16, 0.55), paint, 0, 0.5, 0.82, 0.32, 0, 0);
    [-0.56, 0.56].forEach(x => add(body, new THREE.BoxGeometry(0.16, 0.2, 1.1), paint, x, 0.48, -0.1));
    add(body, new THREE.BoxGeometry(0.72, 0.26, 0.72), glass, 0, 0.8, -0.12);
    add(body, new THREE.BoxGeometry(0.76, 0.05, 0.6), paint, 0, 0.95, -0.2);
    add(body, new THREE.BoxGeometry(0.22, 0.012, 1.56), accentM, 0, 0.695, -0.05);
    [-0.38, 0.38].forEach(x => add(body, new THREE.BoxGeometry(0.06, 0.38, 0.12), dark, x, 0.85, -0.78));
    add(body, new THREE.BoxGeometry(1.25, 0.05, 0.38), paint, 0, 1.06, -0.82, -0.12, 0, 0);
    [-0.62, 0.62].forEach(x => add(body, new THREE.BoxGeometry(0.04, 0.2, 0.42), dark, x, 1.06, -0.82));
    add(body, new THREE.BoxGeometry(1.05, 0.12, 0.12), dark, 0, 0.36, 1.07);
    add(body, new THREE.BoxGeometry(0.9, 0.12, 0.1), dark, 0, 0.4, -0.9);
    [-0.32, 0.32].forEach(x => add(body, new THREE.BoxGeometry(0.18, 0.07, 0.04), headM, x, 0.53, 1.09));
    [-0.3, 0.3].forEach(x => add(body, new THREE.BoxGeometry(0.2, 0.07, 0.04), tailM, x, 0.56, -0.86));
    const antenna = new THREE.Group(); antenna.position.set(0.36, 0.7, -0.6); body.add(antenna);
    add(antenna, new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), dark, 0, 0.47, 0);
    add(antenna, new THREE.SphereGeometry(0.04, 6, 4), ghost ? dark : new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 0.6 }), 0, 0.96, 0);

    // Boost-Flamme (nur echte Autos)
    let flame = null;
    if (!ghost) {
      flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x66f6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.rotation.x = -Math.PI / 2; flame.position.set(0, 0.5, -1.35); flame.visible = false;
      body.add(flame);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.34, 16); wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10); rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.37, 0.07, 0.4);
    const wheels = [], steerPivots = [];
    [[0.66, 0.78, true], [-0.66, 0.78, true], [0.66, -0.72, false], [-0.66, -0.72, false]].forEach(([x, z, front]) => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0.38, z); chassis.add(pivot);
      const spin = new THREE.Group(); pivot.add(spin);
      add(spin, wheelGeo, tireM, 0, 0, 0); add(spin, rimGeo, rimM, 0, 0, 0); add(spin, spokeGeo, dark, 0, 0, 0);
      wheels.push(spin);
      if (front) steerPivots.push(pivot);
    });

    let blob = null;
    if (!ghost) {
      blob = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ map: RC.blobTex || (RC.blobTex = makeBlob()), transparent: true, depthWrite: false, opacity: 0.55 }));
      blob.renderOrder = 1;
    }

    return {
      root, body, wheels, steerPivots, antenna, blob, tailM, flame,
      setFromCar(car, t) {
        root.position.set(car.x, car.y, car.z);
        root.rotation.set(car.pitch, car.heading, car.roll);
        body.rotation.set(-car.bodyPitch, 0, car.bodyRoll);
        body.position.y = car.bounce * 0.6;
        steerPivots.forEach(p => { p.rotation.y = -car.steer * 0.5; });
        wheels.forEach(w => { w.rotation.x = car.wheelSpin; });
        antenna.rotation.x = -car.bodyPitch * 4 + (car.grounded ? 0 : 0.25);
        antenna.rotation.z = car.bodyRoll * 3;
        if (!ghost) tailM.emissiveIntensity = car.braking ? 2.2 : 0.6;
        if (flame) {
          flame.visible = car.boostT > 0;
          if (flame.visible) { const s = 0.8 + Math.random() * 0.5; flame.scale.set(1, s * Math.min(1, car.boostT * 2 + 0.3), 1); }
        }
        if (blob) {
          const gy = car.groundY !== undefined ? car.groundY : car.y;
          blob.position.set(car.x, gy + 0.06, car.z);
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
      dispose() {
        root.traverse(o => { if (o.isMesh) o.material.dispose(); });
        if (blob) blob.geometry.dispose();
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
