/* RC RUSH – Spielablauf, Kameras, Splitscreen, HUD */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['game'] = 3;
  const PHYS_DT = 1 / 120;
  const REDUCED = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAM_NAMES = ['Verfolger', 'Weit', 'Stoßstange'];

  const Game = RC.Game = {
    renderer: null, track: null, world: null, fx: null,
    players: [], state: 'menu', cfg: null, raceTime: 0, countdown: 0,
    trackCache: {}, lastFrame: 0, finishTimer: -1, camModes: [0, 0]
  };
  try { const cm = JSON.parse(localStorage.getItem('rcrush_cam')); if (Array.isArray(cm)) Game.camModes = cm; } catch (e) { /* */ }

  Game.init = function () {
    const canvas = document.getElementById('game');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
    r.setSize(global.innerWidth, global.innerHeight, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.autoClear = false;
    Game.renderer = r;
    global.addEventListener('resize', Game.resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'race') Game.pause(); });
    Game.hud = document.getElementById('hud');
    Game.minimap = document.getElementById('minimap');
    Game.mctx = Game.minimap.getContext('2d');
    requestAnimationFrame(Game.loop);
  };

  Game.getTrack = function (id, rev) {
    const key = RC.trackKey(id, rev);
    if (!Game.trackCache[key]) Game.trackCache[key] = RC.buildTrack(RC.TRACK_DEFS.find(d => d.id === id), rev);
    return Game.trackCache[key];
  };

  function loadWorld(id, rev) {
    const T = Game.getTrack(id, rev);
    if (Game.world && Game.track === T) return false;
    Game.clearPlayers();
    if (Game.world) Game.world.dispose();
    Game.track = T;
    Game.world = RC.buildWorld(T);
    Game.fx = RC.createEffects(Game.world.scene, T);
    Game.buildMinimap();
    return true;
  }

  // Menü-Hintergrund: Kamera kreist über der Strecke
  Game.preview = function (id, rev) {
    loadWorld(id, rev);
    if (!Game.menuCam) { Game.menuCam = new THREE.PerspectiveCamera(50, 1, 0.5, 2600); Game.menuAngle = 0.6; }
  };
  const mcFocus = new THREE.Vector3();
  Game.renderPreview = function (dt) {
    const T = Game.track, b = T.bounds, cam = Game.menuCam, r = Game.renderer;
    Game.menuAngle += dt * (REDUCED ? 0.02 : 0.07);
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const rad = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.62;
    let my = 0; for (let i = 0; i < T.N; i += 20) my += T.py[i]; my /= Math.ceil(T.N / 20);
    cam.position.set(cx + Math.cos(Game.menuAngle) * rad, my + 75 + rad * 0.12, cz + Math.sin(Game.menuAngle) * rad);
    mcFocus.set(cx, my, cz);
    cam.lookAt(mcFocus);
    const w = global.innerWidth, h = global.innerHeight;
    if (Math.abs(cam.aspect - w / h) > 1e-3) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    Game.world.update(dt);
    Game.world.focus(mcFocus, cam.position);
    r.setScissorTest(false);
    r.setViewport(0, 0, w, h);
    r.clear();
    r.render(Game.world.scene, cam);
  };

  // cfg = { trackId, reverse, players, laps, ghost, colors }
  Game.start = function (cfg) {
    Game.cfg = cfg;
    RC.Audio.init();
    RC.inputCapture = true;
    if (!loadWorld(cfg.trackId, cfg.reverse)) {
      Game.clearPlayers();
      Game.world.cones.reset();
      Game.fx.clear();
    }
    const T = Game.track, scene = Game.world.scene;
    const rec = RC.Records.get(T.key);
    Game.ghostData = (cfg.ghost && rec.ghost) ? rec.ghost : null;
    Game.recordAtStart = rec.top.length ? rec.top[0].t : null;
    Game.medalAtStart = RC.medalFor(T.key, Game.recordAtStart);

    const n = cfg.players;
    for (let p = 0; p < n; p++) {
      const car = new RC.Car(T, p);
      car.reset(T.N - 6, n === 1 ? 0 : (p === 0 ? -3 : 3));
      const model = RC.createCarModel(cfg.colors[p]);
      scene.add(model.root); if (model.blob) scene.add(model.blob);
      const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 2600);
      cam.layers.enable(1 + p);
      const pl = {
        id: p, car, model, cam,
        tracker: new RC.LapTracker(T, 12),
        recorder: new RC.GhostRecorder(),
        engine: new RC.Audio.Engine(n === 1 ? 0 : (p === 0 ? -0.6 : 0.6)),
        lapTimes: [], lapsDone: 0, finished: false, finishTime: null, bestLap: null,
        jumpBuf: 0, shake: 0, fovKick: 0, camHeading: car.heading, camPos: new THREE.Vector3(), camInit: false,
        msgT: 0, popT: 0, ghostModel: null, ghostPlayer: null, delta: null, input: {},
        stunts: { air: 0, perfect: 0, boosts: 0 }
      };
      if (Game.ghostData) addGhost(pl, Game.ghostData);
      if (Game.world.night) {
        const spot = new THREE.SpotLight(0xfff2d0, 60, 70, 0.55, 0.6, 1.2);
        spot.position.set(0, 0.7, 0.9);
        const tgt = new THREE.Object3D(); tgt.position.set(0, -0.6, 12);
        model.root.add(spot); model.root.add(tgt); spot.target = tgt;
      }
      model.setFromCar(car);
      Game.players.push(pl);
    }
    Game.buildHud();
    Game.raceTime = 0;
    Game.countdown = 3.6;
    Game.lastBeep = 4;
    Game.finishTimer = -1;
    Game.state = 'countdown';
    Game.resize();
    Game.lastFrame = performance.now();
  };

  function addGhost(pl, data) {
    pl.ghostPlayer = new RC.GhostPlayer(data);
    if (!pl.ghostModel) {
      pl.ghostModel = RC.createCarModel(0xffffff, { ghost: true, ghostColor: 0x9fe8ff });
      pl.ghostModel.setLayer(1 + pl.id);
      pl.ghostModel.root.visible = false;
      Game.world.scene.add(pl.ghostModel.root);
    }
  }

  Game.clearPlayers = function () {
    const scene = Game.world && Game.world.scene;
    Game.players.forEach(p => {
      if (scene) { scene.remove(p.model.root); if (p.model.blob) scene.remove(p.model.blob); if (p.ghostModel) scene.remove(p.ghostModel.root); }
      p.model.dispose(); if (p.ghostModel) p.ghostModel.dispose();
      p.engine.stop();
    });
    Game.players = [];
  };

  Game.restart = function () { if (Game.cfg) Game.start(Game.cfg); };
  Game.toMenu = function () {
    Game.state = 'menu';
    RC.inputCapture = false;
    Game.players.forEach(p => p.engine.silence());
    Game.hud.innerHTML = '';
    Game.minimap.style.display = 'none';
    RC.UI.showMenu();
  };
  Game.pause = function () {
    if (Game.state !== 'race' && Game.state !== 'countdown') return;
    Game.prevState = Game.state;
    Game.state = 'paused';
    Game.players.forEach(p => p.engine.silence());
    RC.UI.showPause();
  };
  Game.resume = function () {
    if (Game.state !== 'paused') return;
    Game.state = Game.prevState || 'race';
    Game.lastFrame = performance.now();
    RC.UI.hidePause();
  };

  Game.resize = function () {
    const r = Game.renderer; if (!r) return;
    const w = global.innerWidth, h = global.innerHeight;
    r.setSize(w, h, false);
    const n = Game.players.length || 1;
    Game.players.forEach(p => {
      p.cam.aspect = (w / n) / h;
      p.baseFov = n === 2 ? 74 : 66;
      p.cam.updateProjectionMatrix();
    });
  };

  // ---------------------------------------------------------------------------
  let acc = 0;
  Game.loop = function (now) {
    requestAnimationFrame(Game.loop);
    let dt = (now - Game.lastFrame) / 1000;
    Game.lastFrame = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    const I = RC.Input;
    if (Game.state === 'race' || Game.state === 'countdown') {
      if (I.wasPressed('Escape') || I.wasPressed('KeyP')) Game.pause();
    } else if (Game.state === 'paused') {
      if (I.wasPressed('Escape') || I.wasPressed('KeyP')) Game.resume();
    }
    if (I.wasPressed('KeyM') && Game.state !== 'menu') { const m = RC.Audio.toggleMute(); Game.popAll(m ? 'Ton aus' : 'Ton an'); }
    if (Game.state === 'race' || Game.state === 'countdown' || Game.state === 'finished') {
      Game.players.forEach(p => {
        if (I.camPressed(p.id)) {
          Game.camModes[p.id] = (Game.camModes[p.id] + 1) % 3;
          try { localStorage.setItem('rcrush_cam', JSON.stringify(Game.camModes)); } catch (e) { /* */ }
          Game.pop(p, '📷 ' + CAM_NAMES[Game.camModes[p.id]], 'small');
        }
      });
    }

    if (Game.world && Game.state === 'menu') {
      Game.renderPreview(dt);
    } else if (Game.world) {
      if (Game.state === 'countdown') Game.updateCountdown(dt);
      if (Game.state === 'race' || Game.state === 'finished') {
        acc += dt;
        let steps = 0;
        while (acc >= PHYS_DT && steps < 12) { Game.physicsStep(PHYS_DT); acc -= PHYS_DT; steps++; }
        if (steps >= 12) acc = 0;
        if (Game.finishTimer >= 0) { Game.finishTimer -= dt; if (Game.finishTimer < 0) Game.endRace(); }
      }
      if (Game.state !== 'paused') { Game.fx.update(dt); Game.world.update(dt); }
      Game.players.forEach(p => {
        p.model.setFromCar(p.car);
        if (Game.state !== 'paused') p.engine.update(p.car.fwdSpeed, Game.state === 'race' && !p.finished ? p.input.throttle || 0 : 0, p.car.slip, p.car.grounded, p.car.onRoad, p.car.boostT > 0);
        Game.updateGhost(p);
        Game.updateCamera(p, dt);
      });
      Game.render();
      Game.updateHud(dt);
      Game.drawMinimap();
    }
    I.endFrame();
  };

  Game.updateCountdown = function (dt) {
    Game.countdown -= dt;
    const c = Math.ceil(Game.countdown - 0.6);
    if (c !== Game.lastBeep && c >= 0) {
      Game.lastBeep = c;
      if (c > 0) { RC.Audio.beep(false); Game.flashAll(String(c), 'count'); }
      else { RC.Audio.beep(true); Game.flashAll('LOS!', 'go'); }
    }
    if (Game.countdown <= 0.6) { Game.state = 'race'; acc = 0; }
    Game.players.forEach(p => RC.Input.read(p.id, p.input));
  };

  Game.physicsStep = function (dt) {
    const W = Game.world;
    if (Game.state === 'race') Game.raceTime += dt;
    const cars = [];
    Game.players.forEach(p => {
      const car = p.car, inp = p.input;
      if (Game.state === 'race' && !p.finished) {
        RC.Input.read(p.id, inp);
        if (RC.Input.jumpPressed(p.id)) p.jumpBuf = 0.15;
        if (RC.Input.resetPressed(p.id)) car.respawn();
      } else {
        inp.steer = 0;
        inp.throttle = car.fwdSpeed > 0.5 ? -0.4 : 0;
      }
      p.jumpBuf -= dt;
      inp.jump = p.jumpBuf > 0;
      car.step(dt, inp);
      if (car.events.indexOf('jump') >= 0) p.jumpBuf = 0;
      RC.collideStatic(car, W.obstacles, W.obstacleGrid);
      cars.push(car);
    });
    RC.Input.endFrame(); // Tastenflanken nur einmal pro Frame auswerten
    if (cars.length === 2 && RC.collideCars(cars[0], cars[1])) {
      const rv = Math.hypot(cars[0].vx - cars[1].vx, cars[0].vz - cars[1].vz);
      if (rv > 6 && !Game._bumpCd) { RC.Audio.crash(); Game._bumpCd = 0.3; Game.players.forEach(p => { p.shake = 0.25; }); }
    }
    if (Game._bumpCd) Game._bumpCd = Math.max(0, Game._bumpCd - dt);
    if (W.cones.update(dt, cars)) RC.Audio.cone();

    Game.players.forEach(p => {
      const car = p.car;
      for (const e of car.events) {
        switch (e) {
          case 'jump': RC.Audio.jump(); break;
          case 'land': case 'land_hard': {
            const hard = e === 'land_hard';
            RC.Audio.land(hard); Game.fx.landing(car, hard); p.shake = hard ? 0.5 : 0.25;
            if (car.lastAir > 0.7) { Game.pop(p, 'AIR ' + car.lastAir.toFixed(1) + ' s', 'air'); p.stunts.air += car.lastAir; }
            break;
          }
          case 'perfect':
            RC.Audio.perfect(); Game.fx.landing(car, false); p.shake = 0.15; p.fovKick = 5;
            p.stunts.perfect++; p.stunts.air += car.lastAir;
            Game.pop(p, 'PERFEKTE LANDUNG · AIR ' + car.lastAir.toFixed(1) + ' s', 'perfect');
            break;
          case 'boost':
            RC.Audio.boost(); Game.fx.boost(car); p.fovKick = 10; p.stunts.boosts++;
            Game.pop(p, 'BOOST!', 'boost');
            break;
          case 'wallhit': RC.Audio.crash(); Game.fx.sparks(car, 14); p.shake = 0.35; break;
          case 'scrape': RC.Audio.scrape(); Game.fx.sparks(car, 4); break;
          case 'crash': RC.Audio.crash(); Game.fx.crash(car); p.shake = 0.4; break;
          case 'respawn': Game.pop(p, 'Zurückgesetzt', 'small'); break;
        }
      }
      car.events.length = 0;
      Game.fx.carFx(car, dt);
      if (Game.state !== 'race' || p.finished) return;
      const prevStart = p.tracker.lapStart;
      const ev = p.tracker.update(car.idx, Game.raceTime);
      if (ev === 'start') p.recorder.start();
      else if (ev === 'lap') { Game.onLap(p, Game.raceTime - prevStart); p.recorder.start(); }
      else if (ev === 'invalid') Game.flash(p, 'Runde ungültig – Strecke abgekürzt', 'warn');
      if (p.tracker.started) p.recorder.add(Game.raceTime - p.tracker.lapStart, car, p.tracker.lapDist);
    });
  };

  Game.onLap = function (p, lapTime) {
    const T = Game.track, cfg = Game.cfg;
    const frames = p.recorder.frames.slice();
    p.lapTimes.push(lapTime);
    p.lapsDone++;
    const prevBest = p.bestLap;
    if (p.bestLap === null || lapTime < p.bestLap) p.bestLap = lapTime;
    const medalBefore = RC.medalFor(T.key, RC.Records.best(T.key));
    const res = RC.Records.submit(T.key, lapTime, 'P' + (p.id + 1), cfg.colors[p.id], frames);
    const medalNow = RC.medalFor(T.key, lapTime);
    if (res.newBest) {
      RC.Audio.best();
      Game.flash(p, 'NEUE BESTZEIT!  ' + RC.formatTime(lapTime), 'best');
      if (medalNow >= 0 && (medalBefore < 0 || medalNow < medalBefore)) {
        setTimeout(() => { RC.Audio.medal(); Game.pop(p, RC.MEDAL_ICONS[medalNow] + ' ' + RC.MEDAL_NAMES[medalNow].toUpperCase() + '-MEDAILLE!', 'medal'); }, 600);
      }
      if (cfg.ghost) {
        const g = RC.Records.get(T.key).ghost;
        if (g) Game.players.forEach(q => addGhost(q, g));
      }
    } else {
      RC.Audio.lap();
      const pb = prevBest !== null && lapTime < prevBest ? '  (persönl. Bestwert)' : '';
      Game.flash(p, 'Runde ' + p.lapsDone + '  ' + RC.formatTime(lapTime) + pb, 'lap');
    }
    if (cfg.laps > 0 && p.lapsDone >= cfg.laps) {
      p.finished = true;
      p.finishTime = Game.raceTime;
      const first = Game.players.filter(q => q !== p).every(q => !q.finished);
      if (Game.players.length === 2) {
        Game.flash(p, first ? 'SIEG! 🏆' : 'ZIEL!', 'best');
        if (first) { RC.Audio.finish(); Game.finishTimer = 25; Game.players.filter(q => !q.finished).forEach(q => Game.flash(q, 'P' + (p.id + 1) + ' ist im Ziel – noch 25 s!', 'warn')); }
      } else { RC.Audio.finish(); Game.flash(p, 'ZIEL!', 'best'); }
      if (Game.players.every(q => q.finished)) Game.finishTimer = 2.2;
    }
  };

  Game.endRace = function () {
    if (Game.state === 'results') return;
    const T = Game.track;
    const data = {
      track: T.def, key: T.key, reverse: T.reverse, laps: Game.cfg.laps,
      players: Game.players.map(p => ({
        id: p.id, color: Game.cfg.colors[p.id], lapTimes: p.lapTimes.slice(), best: p.bestLap,
        total: p.finished ? p.finishTime : null, finished: p.finished, stunts: p.stunts
      })),
      top: RC.Records.get(T.key).top, recordAtStart: Game.recordAtStart, medalAtStart: Game.medalAtStart
    };
    Game.state = 'results';
    Game.players.forEach(p => p.engine.silence());
    RC.UI.showResults(data);
  };

  Game.updateGhost = function (p) {
    if (!p.ghostModel || !p.ghostPlayer) { p.delta = null; return; }
    if (!p.tracker.started || p.finished) { p.ghostModel.root.visible = false; p.delta = null; return; }
    const lt = Game.raceTime - p.tracker.lapStart;
    const pose = p.ghostPlayer.sample(lt);
    p.ghostModel.root.visible = !pose.done;
    p.ghostModel.setFromPose(pose, lt * 25);
    const gt = p.ghostPlayer.timeAtDist(p.tracker.lapDist);
    p.delta = (gt !== null && p.tracker.lapDist > 20) ? lt - gt : null;
  };

  // ---------------------------------------------------------------------------
  // Kameras: 0 Verfolger, 1 Weit/hoch, 2 Stoßstange
  // ---------------------------------------------------------------------------
  const tmpV = new THREE.Vector3(), lookV = new THREE.Vector3();
  Game.updateCamera = function (p, dt) {
    const car = p.car, cam = p.cam, mode = Game.camModes[p.id] || 0;
    let dh = car.heading - p.camHeading;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    const sp = car.speed;
    if (mode === 2) {
      p.camHeading = car.heading;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      cam.position.set(car.x + sh * 0.9, car.y + 0.85 + car.bounce * 0.3, car.z + ch * 0.9);
      lookV.set(car.x + sh * 12, car.y + 0.6 - car.pitch * 8, car.z + ch * 12);
      cam.lookAt(lookV);
      cam.rotateZ(-car.roll * 0.6);
      p.camInit = false;
    } else {
      p.camHeading += dh * Math.min(1, (car.grounded ? 6 : 2.5) * dt);
      const sh = Math.sin(p.camHeading), ch = Math.cos(p.camHeading);
      const dist = mode === 1 ? 9.5 + sp * 0.05 : 5.4 + sp * 0.04;
      const hgt = mode === 1 ? 4.6 + sp * 0.02 : 2.1 + sp * 0.018;
      tmpV.set(car.x - sh * dist, car.y + hgt, car.z - ch * dist);
      if (!p.camInit) { p.camPos.copy(tmpV); p.camInit = true; }
      const k = 1 - Math.exp(-9 * dt);
      p.camPos.x += (tmpV.x - p.camPos.x) * k;
      p.camPos.z += (tmpV.z - p.camPos.z) * k;
      p.camPos.y += (tmpV.y - p.camPos.y) * (1 - Math.exp(-5 * dt));
      const gy = Game.track.height(p.camPos.x, p.camPos.z);
      if (p.camPos.y < gy + 0.8) p.camPos.y = gy + 0.8;
      cam.position.copy(p.camPos);
      lookV.set(car.x + sh * 3, car.y + 0.9, car.z + ch * 3);
      cam.lookAt(lookV);
    }
    if (p.shake > 0) {
      if (!REDUCED) {
        const s = p.shake * 0.35;
        cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s;
      }
      p.shake = Math.max(0, p.shake - dt * 1.8);
    }
    p.fovKick = Math.max(0, p.fovKick - dt * 12);
    const fov = (p.baseFov || 66) + Math.min(14, sp * 0.4) + (REDUCED ? 0 : p.fovKick) + (mode === 2 ? 6 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, 6 * dt); cam.updateProjectionMatrix(); }
  };

  Game.render = function () {
    const r = Game.renderer, W = Game.world;
    const w = global.innerWidth, h = global.innerHeight;
    const n = Game.players.length;
    r.setScissorTest(true);
    Game.players.forEach((p, i) => {
      const vw = Math.floor(w / n), vx = i * vw;
      r.setViewport(vx, 0, vw, h);
      r.setScissor(vx, 0, vw, h);
      p.model.root.visible = true;
      W.focus(p.car, p.cam.position);
      r.clear();
      r.render(W.scene, p.cam);
    });
    r.setScissorTest(false);
  };

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------
  Game.buildHud = function () {
    const n = Game.players.length;
    Game.hud.innerHTML = '';
    Game.hud.className = n === 2 ? 'split' : 'single';
    const mt = RC.medalTimes(Game.track.key);
    Game.players.forEach(p => {
      const el = document.createElement('div');
      el.className = 'phud p' + (p.id + 1);
      el.style.left = (p.id * 100 / n) + '%';
      el.style.width = (100 / n) + '%';
      const col = '#' + new THREE.Color(Game.cfg.colors[p.id]).getHexString();
      el.innerHTML =
        '<div class="hud-box tl" style="--pc:' + col + '">' +
        (n === 2 ? '<div class="tag">P' + (p.id + 1) + ' <span class="pos"></span></div>' : '') +
        '<div class="lap">RUNDE <b class="lapn">–</b></div>' +
        '<div class="cur">0:00.000</div>' +
        '<div class="delta"></div>' +
        '<div class="row"><span>Letzte</span><b class="last">--:--.---</b></div>' +
        '<div class="row"><span>Beste</span><b class="best">--:--.---</b></div>' +
        '<div class="row rec"><span>Rekord</span><b class="record">--:--.---</b></div>' +
        (mt ? '<div class="row goal"><span class="gname">Ziel</span><b class="gtime"></b></div>' : '') +
        '</div>' +
        '<div class="hud-box br"><div class="spd">0</div><div class="unit">km/h</div>' +
        '<div class="boostbar"><i></i></div><div class="jump">SPRUNG</div></div>' +
        '<div class="msg"></div><div class="pop"></div><div class="ww">FALSCHE RICHTUNG</div>' +
        '<div class="keys">' + (p.id === 0 ? 'WASD · Leertaste Sprung · R Reset · C Kamera' : 'Pfeile · Enter Sprung · ⇧rechts Reset · Strg rechts Kamera') + '</div>';
      Game.hud.appendChild(el);
      const $ = s => el.querySelector(s);
      p.el = {
        root: el, lapn: $('.lapn'), cur: $('.cur'), delta: $('.delta'), last: $('.last'), best: $('.best'), record: $('.record'),
        gname: $('.gname'), gtime: $('.gtime'), spd: $('.spd'), jump: $('.jump'), boost: $('.boostbar i'),
        msg: $('.msg'), pop: $('.pop'), ww: $('.ww'), pos: $('.pos'), keys: $('.keys')
      };
    });
    Game.minimap.style.display = 'block';
    Game.minimap.className = n === 2 ? 'split' : 'single';
    Game.keysTimer = 8;
  };

  // Große Nachricht (Countdown, Runde, Ziel)
  Game.flash = function (p, text, cls) {
    if (!p.el) return;
    p.el.msg.textContent = text;
    p.el.msg.className = 'msg ' + (cls || '');
    void p.el.msg.offsetWidth; // Transition sauber neu starten
    p.el.msg.classList.add('show');
    p.msgT = cls === 'count' || cls === 'go' ? 0.9 : 2.2;
  };
  Game.flashAll = function (text, cls) { Game.players.forEach(p => Game.flash(p, text, cls)); };
  // Kleines Stunt-Popup (unter der Mitte, stört Rundenmeldungen nicht)
  Game.pop = function (p, text, cls) {
    if (!p.el) return;
    p.el.pop.textContent = text;
    p.el.pop.className = 'pop ' + (cls || '');
    void p.el.pop.offsetWidth;
    p.el.pop.classList.add('show');
    p.popT = 1.4;
  };
  Game.popAll = function (text) { Game.players.forEach(p => Game.pop(p, text, 'small')); };

  Game.updateHud = function (dt) {
    const T = Game.track, L = T.length;
    const record = RC.Records.best(T.key);
    const mt = RC.medalTimes(T.key);
    Game.keysTimer -= dt;
    let order = null;
    if (Game.players.length === 2) {
      const prog = Game.players.map(p => p.finished ? 1e9 - p.finishTime : (p.tracker.started ? p.lapsDone * L + p.tracker.lapDist : -1000 + p.car.idx * 0.001));
      order = prog[0] >= prog[1] ? [1, 2] : [2, 1];
    }
    Game.players.forEach((p, i) => {
      const e = p.el; if (!e) return;
      const laps = Game.cfg.laps;
      const shown = Math.min(p.lapsDone + 1, laps > 0 ? laps : 9999);
      e.lapn.textContent = laps > 0 ? shown + '/' + laps : String(shown);
      const lt = p.tracker.started && !p.finished ? Game.raceTime - p.tracker.lapStart : (p.finished ? p.lapTimes[p.lapTimes.length - 1] : 0);
      e.cur.textContent = RC.formatTime(lt);
      e.last.textContent = RC.formatTime(p.lapTimes.length ? p.lapTimes[p.lapTimes.length - 1] : null);
      e.best.textContent = RC.formatTime(p.bestLap);
      e.record.textContent = RC.formatTime(record);
      if (mt && e.gname) {
        // nächste noch nicht erreichte Medaille (bezogen auf Streckenrekord)
        const have = RC.medalFor(T.key, record);
        const next = have < 0 ? 3 : have - 1;
        if (next >= 0) { e.gname.textContent = RC.MEDAL_ICONS[next] + ' ' + RC.MEDAL_NAMES[next]; e.gtime.textContent = RC.formatTime(mt[next]); }
        else { e.gname.textContent = '💎 Autor'; e.gtime.textContent = 'geschafft!'; }
      }
      if (p.delta !== null && p.delta !== undefined) {
        e.delta.textContent = 'Ghost ' + RC.formatDelta(p.delta);
        e.delta.className = 'delta ' + (p.delta <= 0 ? 'good' : 'bad');
      } else { e.delta.textContent = ''; e.delta.className = 'delta'; }
      e.spd.textContent = Math.round(Math.abs(p.car.fwdSpeed) * 3.6);
      e.spd.classList.toggle('boosting', p.car.boostT > 0);
      e.boost.style.transform = 'scaleX(' + Math.min(1, p.car.boostT / RC.CAR_PARAMS.boostTime).toFixed(3) + ')';
      e.jump.classList.toggle('ready', p.car.grounded && p.car.jumpCd <= 0);
      if (p.msgT > 0) { p.msgT -= dt; if (p.msgT <= 0) e.msg.classList.remove('show'); }
      if (p.popT > 0) { p.popT -= dt; if (p.popT <= 0) e.pop.classList.remove('show'); }
      e.ww.classList.toggle('show', p.car.wrongWay > 0.8 && Game.state === 'race');
      if (order && e.pos) e.pos.textContent = order[i] === 1 ? '· 1.' : '· 2.';
      e.keys.style.opacity = Game.keysTimer > 0 ? 1 : 0;
    });
  };

  // ---------------------------------------------------------------------------
  Game.buildMinimap = function () {
    const T = Game.track, S = 200, pad = 14;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < T.N; i++) { minX = Math.min(minX, T.px[i]); maxX = Math.max(maxX, T.px[i]); minZ = Math.min(minZ, T.pz[i]); maxZ = Math.max(maxZ, T.pz[i]); }
    const sc = (S - pad * 2) / Math.max(maxX - minX, maxZ - minZ);
    const ox = pad + ((S - pad * 2) - (maxX - minX) * sc) / 2, oz = pad + ((S - pad * 2) - (maxZ - minZ) * sc) / 2;
    const map = (x, z) => [S - (ox + (x - minX) * sc), S - (oz + (z - minZ) * sc)];
    Game.mapFn = map;
    g.lineJoin = 'round'; g.lineCap = 'round';
    const path = () => { g.beginPath(); for (let i = 0; i <= T.N; i += 3) { const [x, y] = map(T.px[i % T.N], T.pz[i % T.N]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
    path(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 11; g.stroke();
    path(); g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 6; g.stroke();
    T.boostInfo.forEach(bp => { const [x, y] = map(T.px[bp.start], T.pz[bp.start]); g.fillStyle = '#00f0ff'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
    T.rampInfo.forEach(r => { const [x, y] = map(T.px[r.start], T.pz[r.start]); g.fillStyle = '#ffcc00'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
    const [sx, sy] = map(T.px[0], T.pz[0]);
    g.fillStyle = '#ff2d55'; g.fillRect(sx - 4, sy - 4, 8, 8);
    Game.mapBg = c;
  };
  Game.drawMinimap = function () {
    const g = Game.mctx, c = Game.minimap;
    if (!Game.mapBg) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(Game.mapBg, 0, 0);
    const dot = (x, z, col, r) => { const [px, py] = Game.mapFn(x, z); g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke(); };
    Game.players.forEach(p => { if (p.ghostModel && p.ghostModel.root.visible) { const r = p.ghostModel.root.position; dot(r.x, r.z, 'rgba(159,232,255,0.8)', 4); } });
    Game.players.forEach(p => dot(p.car.x, p.car.z, '#' + new THREE.Color(Game.cfg.colors[p.id]).getHexString(), 6));
  };
})(window);
