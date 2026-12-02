/* RC RUSH – Spielablauf: Modi (Zeitfahren / Rennen / Item-Chaos), KI, Kameras, Splitscreen, HUD, Grafikqualität */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['game'] = 4;
  const PHYS_DT = 1 / 120;
  const MAX_STEPS = 8;
  const REDUCED = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAM_NAMES = ['Verfolger', 'Weit', 'Stoßstange'];
  const BOT_COLORS = [0xe0262b, 0x1fa3e0, 0x3fbf3a, 0xff6a13, 0x8e44ff, 0xf2f2f2, 0xffc20e, 0x2a2a2e, 0xff4fa3, 0x14b8a6];
  RC.MODES = { tt: 'Zeitfahren', race: 'Rennen', items: 'Item-Chaos' };

  const Game = RC.Game = {
    renderer: null, track: null, world: null, fx: null, items: null,
    racers: [], humans: [], state: 'menu', cfg: null, raceTime: 0, countdown: 0,
    trackCache: {}, lastFrame: 0, finishTimer: -1, camModes: [0, 0], time: 0
  };
  try { const cm = JSON.parse(localStorage.getItem('rcrush_cam')); if (Array.isArray(cm)) Game.camModes = cm; } catch (e) { /* */ }

  // ---------------------------------------------------------------------------
  // Grafikqualität: 0 Niedrig, 1 Mittel, 2 Hoch. "auto" regelt bei Bedarf herunter.
  // ---------------------------------------------------------------------------
  const Q = Game.quality = { setting: 'auto', level: 2, showFps: false, fps: 60, win: 0, winFrames: 0, cooldown: 4, applied: -1 };
  try { const s = JSON.parse(localStorage.getItem('rcrush_gfx')); if (s) { Q.setting = s.setting || 'auto'; Q.showFps = !!s.showFps; } } catch (e) { /* */ }
  const LEVEL_OF = { low: 0, mid: 1, high: 2 };
  Game.setQuality = function (setting, showFps) {
    if (setting) Q.setting = setting;
    if (showFps !== undefined) Q.showFps = showFps;
    try { localStorage.setItem('rcrush_gfx', JSON.stringify({ setting: Q.setting, showFps: Q.showFps })); } catch (e) { /* */ }
    Q.level = Q.setting === 'auto' ? 2 : LEVEL_OF[Q.setting];
    Q.cooldown = 4;
    Game.applyQuality();
  };
  Game.applyQuality = function () {
    const r = Game.renderer; if (!r) return;
    const L = Q.level, dpr = global.devicePixelRatio || 1;
    r.setPixelRatio([Math.min(dpr, 1) * 0.75, Math.min(dpr, 1), Math.min(dpr, 1.5)][L]);
    const wantShadow = L > 0;
    const type = L === 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const changed = r.shadowMap.enabled !== wantShadow || r.shadowMap.type !== type;
    r.shadowMap.enabled = wantShadow;
    r.shadowMap.type = type;
    if (Game.world) {
      Game.world.setShadowSize(L === 2 ? 2048 : 1024);
      if (Game.world.weather) Game.world.weather.density([0.35, 0.7, 1][L]);
      if (changed) Game.world.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    }
    Q.applied = L;
    Game.resize();
  };
  function autoQuality(dt) {
    Q.win += dt; Q.winFrames++;
    if (Q.win >= 1) { Q.fps = Q.winFrames / Q.win; Q.win = 0; Q.winFrames = 0; }
    if (Q.setting !== 'auto' || Game.state !== 'race') return;
    Q.cooldown -= dt;
    if (Q.cooldown <= 0 && Q.fps < 45 && Q.level > 0) {
      Q.level--; Q.cooldown = 5;
      Game.applyQuality();
      Game.popAll('Grafik automatisch: ' + ['Niedrig', 'Mittel', 'Hoch'][Q.level]);
    }
  }

  Game.init = function () {
    const canvas = document.getElementById('game');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setSize(global.innerWidth, global.innerHeight, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.autoClear = false;
    Game.renderer = r;
    Q.level = Q.setting === 'auto' ? 2 : LEVEL_OF[Q.setting];
    Game.applyQuality();
    global.addEventListener('resize', Game.resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && (Game.state === 'race' || Game.state === 'countdown')) Game.pause(); });
    Game.hud = document.getElementById('hud');
    Game.minimap = document.getElementById('minimap');
    Game.mctx = Game.minimap.getContext('2d');
    Game.fpsEl = document.getElementById('fps');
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
    Game.clearRacers();
    if (Game.items) { Game.items.dispose(); Game.items = null; }
    if (Game.world) Game.world.dispose();
    Game.track = T;
    Game.world = RC.buildWorld(T);
    Game.fx = RC.createEffects(Game.world.scene, T);
    Game.itemView = null;
    Game.buildMinimap();
    Game.applyQuality();
    return true;
  }

  Game.preview = function (id, rev) {
    const fresh = loadWorld(id, rev);
    if (!Game.menuCam) { Game.menuCam = new THREE.PerspectiveCamera(50, 1, 0.5, 2400); Game.menuAngle = 0.6; }
    if (fresh) { try { Game.renderer.compile(Game.world.scene, Game.menuCam); } catch (e) { /* */ } }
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
    Game.world.focus(mcFocus, cam.position, 100);
    RC.pointScale.value = h * r.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360));
    r.shadowMap.autoUpdate = true;
    r.setScissorTest(false);
    r.setViewport(0, 0, w, h);
    r.clear();
    r.render(Game.world.scene, cam);
  };

  // ---------------------------------------------------------------------------
  // cfg = { mode, trackId, reverse, players, laps, ghost, colors[], classes[], bots, skill }
  // ---------------------------------------------------------------------------
  Game.start = function (cfg) {
    Game.cfg = cfg;
    RC.Audio.init();
    RC.inputCapture = true;
    RC.Input.setPlayers(cfg.players);
    if (!loadWorld(cfg.trackId, cfg.reverse)) {
      Game.clearRacers();
      Game.world.cones.reset();
      Game.fx.clear();
    }
    const T = Game.track, scene = Game.world.scene;
    const mode = cfg.mode;
    // Items
    if (Game.items) { Game.items.dispose(); Game.items = null; }
    if (mode === 'items') {
      Game.itemView = RC.createItemView(scene, T, Game.fx);
      Game.items = RC.createItemSystem(T, Game.itemView, (Date.now() & 0xffff) + 1);
    }
    const rec = RC.Records.get(T.key);
    Game.ghostData = (mode === 'tt' && cfg.ghost && rec.ghost) ? rec.ghost : null;
    Game.recordAtStart = rec.top.length ? rec.top[0].t : null;
    Game.medalAtStart = RC.medalFor(T.key, Game.recordAtStart);

    const nH = cfg.players, nB = mode === 'tt' ? 0 : cfg.bots;
    const total = nH + nB;
    const rnd = RC.rng((Date.now() & 0xffffff) + 3);
    const names = RC.BOT_NAMES.slice().sort(() => rnd() - 0.5);
    const usedCols = cfg.colors.slice(0, nH);
    const botCols = BOT_COLORS.filter(c => usedCols.indexOf(c) < 0);
    const clsIds = RC.CAR_CLASSES.map(c => c.id);
    Game.racers = []; Game.humans = [];
    for (let k = 0; k < total; k++) {
      const human = k >= nB;
      const p = human ? k - nB : -1;
      const row = k >> 1;
      const lat = total === 1 ? 0 : (k % 2 ? 3 : -3);
      const clsId = human ? cfg.classes[p] : clsIds[Math.floor(rnd() * clsIds.length)];
      const car = new RC.Car(T, k, clsId);
      car.reset(T.N - 6 - row * 7, lat);
      const color = human ? cfg.colors[p] : botCols[(k) % botCols.length];
      const name = human ? 'P' + (p + 1) : names[k % names.length];
      const model = RC.createCarModel(color, { cls: clsId, label: (human && nH < 2) ? null : name });
      if (model.tag && human) model.tag.layers.set(1 + (1 - p));   // eigenes Schild nur der Mitspieler sieht
      scene.add(model.root); if (model.blob) scene.add(model.blob);
      const rc = {
        id: k, human, p, name, color, clsId, car, model,
        tracker: new RC.LapTracker(T, 12),
        lapTimes: [], lapsDone: 0, finished: false, finishTime: null, bestLap: null,
        item: null, roulette: 0, pending: null, rank: k, progress: 0, input: { throttle: 0, steer: 0, jump: false },
        stunts: { air: 0, perfect: 0, boosts: 0, drifts: 0, hits: 0 }
      };
      if (human) {
        const cam = new THREE.PerspectiveCamera(70, 1, 0.3, 2400);
        cam.layers.enable(1 + p);
        Object.assign(rc, {
          cam, recorder: new RC.GhostRecorder(), engine: new RC.Audio.Engine(nH === 1 ? 0 : (p === 0 ? -0.6 : 0.6)),
          jumpBuf: 0, shake: 0, fovKick: 0, camHeading: car.heading, camPos: new THREE.Vector3(), camInit: false,
          msgT: 0, popT: 0, ghostModel: null, ghostPlayer: null, delta: null, rouletteIcon: 0
        });
        if (Game.ghostData) addGhost(rc, Game.ghostData);
        if (Game.world.night && Q.level > 0) {
          const spot = new THREE.SpotLight(0xfff2d0, 60, 70, 0.55, 0.6, 1.2);
          spot.position.set(0, 0.7, 0.9);
          const tgt = new THREE.Object3D(); tgt.position.set(0, -0.6, 12);
          model.root.add(spot); model.root.add(tgt); spot.target = tgt;
        }
        Game.humans.push(rc);
      } else {
        rc.bot = new RC.Bot(car, cfg.skill, k * 31 + 7);
      }
      car.updateVisual(1);
      model.setFromCar(car, 0);
      Game.racers.push(rc);
    }
    Game.buildHud();
    Game.raceTime = 0;
    Game.countdown = 3.6;
    Game.lastBeep = 4;
    Game.finishTimer = -1;
    Game.state = 'countdown';
    Game.resize();
    Game.prewarm();
    Game.lastFrame = performance.now();
  };

  // Alle Shader einmal vorab kompilieren -> kein Ruckler beim ersten Boost / Schild / Item
  Game.prewarm = function () {
    const W = Game.world;
    try {
      Game.racers.forEach(r => r.model.prewarm(true));
      if (Game.itemView) Game.itemView.prewarm(true);
      Game.renderer.compile(W.scene, Game.humans[0].cam);
    } catch (e) { /* ältere Browser: egal */ }
    Game.racers.forEach(r => r.model.prewarm(false));
    if (Game.itemView) Game.itemView.prewarm(false);
  };

  function addGhost(rc, data) {
    rc.ghostPlayer = new RC.GhostPlayer(data);
    if (!rc.ghostModel) {
      rc.ghostModel = RC.createCarModel(0xffffff, { ghost: true, ghostColor: 0x9fe8ff, cls: data.car || 'buggy' });
      rc.ghostModel.setLayer(1 + rc.p);
      rc.ghostModel.root.visible = false;
      Game.world.scene.add(rc.ghostModel.root);
    }
  }

  Game.clearRacers = function () {
    const scene = Game.world && Game.world.scene;
    Game.racers.forEach(r => {
      if (scene) { scene.remove(r.model.root); if (r.model.blob) scene.remove(r.model.blob); if (r.ghostModel) scene.remove(r.ghostModel.root); }
      r.model.dispose(); if (r.ghostModel) r.ghostModel.dispose();
      if (r.engine) r.engine.stop();
    });
    Game.racers = []; Game.humans = [];
  };

  Game.restart = function () { if (Game.cfg) Game.start(Game.cfg); };
  Game.toMenu = function () {
    Game.state = 'menu';
    RC.inputCapture = false;
    Game.humans.forEach(p => p.engine.silence());
    Game.hud.innerHTML = '';
    Game.minimap.style.display = 'none';
    RC.UI.showMenu();
  };
  Game.pause = function () {
    if (Game.state !== 'race' && Game.state !== 'countdown') return;
    Game.prevState = Game.state;
    Game.state = 'paused';
    Game.humans.forEach(p => p.engine.silence());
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
    const n = Game.humans.length || 1;
    Game.humans.forEach(p => {
      p.cam.aspect = (w / n) / h;
      p.baseFov = n === 2 ? 74 : 66;
      p.cam.updateProjectionMatrix();
    });
  };

  const nearHuman = (car, d) => Game.humans.some(h => { const dx = h.car.x - car.x, dz = h.car.z - car.z; return dx * dx + dz * dz < d * d; });

  // ---------------------------------------------------------------------------
  let acc = 0;
  Game.loop = function (now) {
    requestAnimationFrame(Game.loop);
    let dt = (now - Game.lastFrame) / 1000;
    Game.lastFrame = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    Game.time += dt;
    const I = RC.Input;
    I.poll();
    autoQuality(dt);
    if (Game.fpsEl) {
      Game.fpsEl.style.display = Q.showFps && Game.state !== 'menu' ? 'block' : 'none';
      if (Q.showFps) { const t = Math.round(Q.fps) + ' FPS · ' + ['Niedrig', 'Mittel', 'Hoch'][Q.level]; if (Game.fpsEl._v !== t) { Game.fpsEl._v = t; Game.fpsEl.textContent = t; } }
    }
    if (Game.state === 'race' || Game.state === 'countdown') { if (I.pausePressed()) Game.pause(); }
    else if (Game.state === 'paused') { if (I.pausePressed()) Game.resume(); }
    if (I.wasPressed('KeyM') && Game.state !== 'menu') { const m = RC.Audio.toggleMute(); Game.popAll(m ? 'Ton aus' : 'Ton an'); }
    if (I.wasPressed('KeyF') && Game.state !== 'menu') Game.setQuality(null, !Q.showFps);
    if (Game.state === 'race' || Game.state === 'countdown' || Game.state === 'finished') {
      Game.humans.forEach(p => {
        if (I.camPressed(p.p)) {
          Game.camModes[p.p] = (Game.camModes[p.p] + 1) % 3;
          try { localStorage.setItem('rcrush_cam', JSON.stringify(Game.camModes)); } catch (e) { /* */ }
          Game.pop(p, '📷 ' + CAM_NAMES[Game.camModes[p.p]], 'small');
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
        while (acc >= PHYS_DT && steps < MAX_STEPS) { Game.physicsStep(PHYS_DT); acc -= PHYS_DT; steps++; }
        if (steps >= MAX_STEPS) acc = 0;
        if (Game.finishTimer >= 0) { Game.finishTimer -= dt; if (Game.finishTimer < 0) Game.endRace(); }
      }
      if (Game.state !== 'paused') {
        Game.fx.update(dt); Game.world.update(dt);
        if (Game.itemView && Game.state !== 'race' && Game.state !== 'finished') Game.itemView.update(0, Game.items);
      }
      Game.racers.forEach(r => {
        if (Game.state !== 'paused') r.car.updateVisual(dt);
        r.model.setFromCar(r.car, Game.time);
      });
      Game.humans.forEach(p => {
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
    Game.humans.forEach(p => RC.Input.read(p.p, p.input));
  };

  // ---------------------------------------------------------------------------
  Game.physicsStep = function (dt) {
    const W = Game.world, T = Game.track, racers = Game.racers, items = Game.items;
    const racing = Game.state === 'race';
    if (racing) Game.raceTime += dt;
    const cars = racers.map(r => r.car);

    // Windschatten (hinter einem schnellen Auto, gleiche Richtung)
    for (const r of racers) {
      const c = r.car;
      let draft = false;
      if (c.speed > 12 && c.grounded) {
        const sh = Math.sin(c.heading), ch = Math.cos(c.heading);
        for (const o of cars) {
          if (o === c || o.speed < 12) continue;
          const dx = o.x - c.x, dz = o.z - c.z;
          const fwd = dx * sh + dz * ch, side = Math.abs(dx * ch - dz * sh);
          if (fwd > 2.5 && fwd < 14 && side < 1.8) { draft = true; break; }
        }
      }
      c.draftT = draft ? c.draftT + dt : Math.max(0, c.draftT - dt * 3);
      c.drafting = c.draftT > 0.5;
    }

    for (const r of racers) {
      const car = r.car, inp = r.input;
      if (r.human && racing && !r.finished) {
        RC.Input.read(r.p, inp);
        if (RC.Input.jumpPressed(r.p)) r.jumpBuf = 0.15;
        if (RC.Input.resetPressed(r.p)) car.respawn();
        if (items && RC.Input.itemPressed(r.p) && r.item) items.use(r);
        r.jumpBuf -= dt;
        inp.jump = r.jumpBuf > 0;
      } else if (r.bot && (racing || Game.state === 'finished')) {
        const ctx = { cars, hazards: items ? items.hazards : null, boxes: items ? items.boxes : null, racer: r, items, rockets: items ? items.rockets : null };
        const b = r.bot.drive(dt, ctx);
        inp.throttle = b.throttle; inp.steer = b.steer; inp.jump = b.jump;
      } else {
        inp.steer = 0; inp.jump = false;
        inp.throttle = car.fwdSpeed > 0.5 ? -0.4 : 0;
      }
      car.step(dt, inp);
      if (r.human && car.events.indexOf('jump') >= 0) r.jumpBuf = 0;
      RC.collideStatic(car, W.obstacles, W.obstacleGrid);
    }
    RC.Input.clearPressed();
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const rv = RC.collideCars(cars[a], cars[b]);
      if (rv > 6 && !Game._bumpCd && nearHuman(cars[a], 30)) {
        RC.Audio.crash(); Game._bumpCd = 0.3;
        Game.humans.forEach(p => { if (p.car === cars[a] || p.car === cars[b]) p.shake = 0.25; });
      }
    }
    if (Game._bumpCd) Game._bumpCd = Math.max(0, Game._bumpCd - dt);
    if (W.cones.update(dt, cars)) RC.Audio.cone();
    if (items && (racing || Game.state === 'finished')) { items.update(dt, racers); handleItemEvents(); }

    for (const r of racers) {
      const car = r.car, h = r.human;
      const audible = h || nearHuman(car, 40);
      for (const e of car.events) {
        switch (e) {
          case 'jump': if (h) RC.Audio.jump(); break;
          case 'land': case 'land_hard': {
            const hard = e === 'land_hard';
            if (audible) RC.Audio.land(hard);
            Game.fx.landing(car, hard);
            if (h) { r.shake = hard ? 0.5 : 0.25; if (car.lastAir > 0.7) { Game.pop(r, 'AIR ' + car.lastAir.toFixed(1) + ' s', 'air'); r.stunts.air += car.lastAir; } }
            break;
          }
          case 'perfect':
            Game.fx.landing(car, false);
            if (h) { RC.Audio.perfect(); r.shake = 0.15; r.fovKick = 5; r.stunts.perfect++; r.stunts.air += car.lastAir; Game.pop(r, 'PERFEKTE LANDUNG · AIR ' + car.lastAir.toFixed(1) + ' s', 'perfect'); }
            break;
          case 'boost':
            Game.fx.boost(car);
            if (h) { RC.Audio.boost(); r.fovKick = 10; r.stunts.boosts++; Game.pop(r, 'BOOST!', 'boost'); }
            break;
          case 'drift1': case 'drift2':
            if (h) { RC.Audio.drift(e === 'drift2' ? 2 : 1); r.fovKick = e === 'drift2' ? 8 : 5; r.stunts.drifts++; Game.pop(r, e === 'drift2' ? 'SUPER-DRIFT-BOOST!' : 'DRIFT-BOOST', e === 'drift2' ? 'drift2' : 'drift1'); }
            break;
          case 'wallhit': if (audible) RC.Audio.crash(); Game.fx.sparks(car, 14); if (h) r.shake = 0.35; break;
          case 'scrape': if (h) RC.Audio.scrape(); Game.fx.sparks(car, 4); break;
          case 'crash': if (audible) RC.Audio.crash(); Game.fx.crash(car); if (h) r.shake = 0.4; break;
          case 'respawn': if (h) Game.pop(r, 'Zurückgesetzt', 'small'); break;
          case 'shieldbreak': if (audible) RC.Audio.shieldBreak(); Game.fx.shieldBreak(car); if (h) Game.pop(r, '🛡️ SCHILD HAT GEHALTEN', 'boost'); break;
          case 'hit_rocket': if (h) { r.shake = 0.6; r.stunts.hits++; Game.pop(r, '🚀 GETROFFEN!', 'hit'); } break;
          case 'hit_fake': if (h) { r.shake = 0.6; r.stunts.hits++; Game.pop(r, '🎁 FAKE-BOX!', 'hit'); } break;
          case 'hit_zap': if (h) { r.shake = 0.2; r.stunts.hits++; Game.pop(r, '🌩️ STROM WEG!', 'hit'); } break;
          case 'hit_oil': if (h) { r.stunts.hits++; Game.pop(r, '🛢️ ÖL!', 'hit'); } break;
        }
      }
      car.events.length = 0;
      Game.fx.carFx(car, dt);

      if (!racing || r.finished) continue;
      const prevStart = r.tracker.lapStart;
      const ev = r.tracker.update(car.idx, Game.raceTime);
      if (h) {
        if (ev === 'start') r.recorder.start();
        else if (ev === 'lap') { Game.onLap(r, Game.raceTime - prevStart); r.recorder.start(); }
        else if (ev === 'invalid') Game.flash(r, 'Runde ungültig – Strecke abgekürzt', 'warn');
        if (r.tracker.started) r.recorder.add(Game.raceTime - r.tracker.lapStart, car, r.tracker.lapDist);
      } else if (ev === 'lap') {
        const lt = Game.raceTime - prevStart;
        r.lapTimes.push(lt); r.lapsDone++;
        if (r.bestLap === null || lt < r.bestLap) r.bestLap = lt;
        if (Game.cfg.laps > 0 && r.lapsDone >= Game.cfg.laps) { r.finished = true; r.finishTime = Game.raceTime; }
      }
    }
    updatePositions();
  };

  function updatePositions() {
    const T = Game.track, L = T.length;
    for (const r of Game.racers) {
      const c = r.car;
      r.progress = r.finished ? 1e7 - r.finishTime : r.lapsDone * L + (r.tracker.started ? c.idx * T.step : (c.idx - T.N) * T.step);
    }
    const ord = Game.racers.slice().sort((a, b) => b.progress - a.progress);
    ord.forEach((r, i) => { r.rank = i; });
  }

  function handleItemEvents() {
    const items = Game.items, fx = Game.fx;
    for (const e of items.events) {
      const r = e.racer, h = r && r.human;
      switch (e.type) {
        case 'pickup': fx.pickup(e.x, e.y, e.z); if (h) RC.Audio.pickup(); break;
        case 'ready': if (h) { RC.Audio.ready(); } break;
        case 'use':
          if (e.item === 'rocket' && nearHuman(r.car, 50)) RC.Audio.rocket();
          if (e.item === 'shield' && h) RC.Audio.shield();
          if (e.item === 'pulse' && nearHuman(r.car, 40)) RC.Audio.zap();
          if ((e.item === 'oil' || e.item === 'fake') && h) RC.Audio.click();
          break;
        case 'zap': Game.itemView.zap(r.car, e.victim.car); if (h || e.victim.human) RC.Audio.zap(); if (h) Game.pop(r, '🌩️ ZAP → ' + e.victim.name, 'boost'); break;
        case 'boom': fx.explosion(e.x, e.y, e.z); if (nearHuman(r.car, 60)) RC.Audio.explode(); break;
        case 'oiled': fx.oilSplash(r.car); if (h) RC.Audio.oil(); break;
        case 'fizzle': fx.explosion(e.x, e.y, e.z); break;
      }
    }
    items.events.length = 0;
  }

  Game.onLap = function (p, lapTime) {
    const T = Game.track, cfg = Game.cfg;
    const frames = p.recorder.frames.slice();
    p.lapTimes.push(lapTime);
    p.lapsDone++;
    const prevBest = p.bestLap;
    if (p.bestLap === null || lapTime < p.bestLap) p.bestLap = lapTime;
    if (cfg.mode !== 'items') {
      const medalBefore = RC.medalFor(T.key, RC.Records.best(T.key));
      const res = RC.Records.submit(T.key, lapTime, 'P' + (p.p + 1), cfg.colors[p.p], frames, p.clsId);
      const medalNow = RC.medalFor(T.key, lapTime);
      if (res.newBest) {
        RC.Audio.best();
        Game.flash(p, 'NEUE BESTZEIT!  ' + RC.formatTime(lapTime), 'best');
        if (medalNow >= 0 && (medalBefore < 0 || medalNow < medalBefore)) {
          setTimeout(() => { RC.Audio.medal(); Game.pop(p, RC.MEDAL_ICONS[medalNow] + ' ' + RC.MEDAL_NAMES[medalNow].toUpperCase() + '-MEDAILLE!', 'medal'); }, 600);
        }
        if (cfg.mode === 'tt' && cfg.ghost) {
          const g = RC.Records.get(T.key).ghost;
          if (g) Game.humans.forEach(q => addGhost(q, g));
        }
      } else {
        RC.Audio.lap();
        Game.flash(p, 'Runde ' + p.lapsDone + '  ' + RC.formatTime(lapTime) + (prevBest !== null && lapTime < prevBest ? '  (persönl. Bestwert)' : ''), 'lap');
      }
    } else {
      RC.Audio.lap();
      Game.flash(p, 'Runde ' + p.lapsDone + '  ' + RC.formatTime(lapTime), 'lap');
    }
    if (cfg.laps > 0 && p.lapsDone >= cfg.laps) {
      p.finished = true;
      p.finishTime = Game.raceTime;
      updatePositions();
      const place = p.rank + 1;
      RC.Audio.finish();
      if (Game.racers.length > 1) Game.flash(p, place === 1 ? 'SIEG! 🏆' : 'ZIEL – PLATZ ' + place, 'best');
      else Game.flash(p, 'ZIEL!', 'best');
      // Nach dem Ziel fährt die KI das Auto weiter (wie bei Mario Kart)
      p.bot = new RC.Bot(p.car, 1, 99 + p.p);
      const others = Game.humans.filter(q => !q.finished);
      if (others.length) { if (Game.finishTimer < 0) { Game.finishTimer = 25; others.forEach(q => Game.flash(q, 'P' + (p.p + 1) + ' ist im Ziel – noch 25 s!', 'warn')); } }
      else Game.finishTimer = 2.5;
    }
  };

  Game.endRace = function () {
    if (Game.state === 'results') return;
    const T = Game.track;
    updatePositions();
    const standings = Game.racers.slice().sort((a, b) => b.progress - a.progress).map(r => ({
      name: r.name, human: r.human, p: r.p, color: r.color, cls: r.clsId, finished: r.finished,
      total: r.finished ? r.finishTime : null, best: r.bestLap, laps: r.lapsDone
    }));
    const data = {
      mode: Game.cfg.mode, track: T.def, key: T.key, reverse: T.reverse, laps: Game.cfg.laps, standings,
      players: Game.humans.map(p => ({
        id: p.p, color: p.color, cls: p.clsId, lapTimes: p.lapTimes.slice(), best: p.bestLap, rank: p.rank,
        total: p.finished ? p.finishTime : null, finished: p.finished, stunts: p.stunts
      })),
      top: RC.Records.get(T.key).top, recordAtStart: Game.recordAtStart, medalAtStart: Game.medalAtStart
    };
    Game.state = 'results';
    Game.humans.forEach(p => p.engine.silence());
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
  // Kameras: 0 Verfolger, 1 Weit, 2 Stoßstange. Bleibt innerhalb der Banden.
  // ---------------------------------------------------------------------------
  const tmpV = new THREE.Vector3(), lookV = new THREE.Vector3(), camQ = {};
  Game.updateCamera = function (p, dt) {
    const car = p.car, cam = p.cam, mode = Game.camModes[p.p] || 0, T = Game.track;
    let dh = car.heading - p.camHeading;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    const sp = car.speed;
    if (mode === 2) {
      p.camHeading = car.heading;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      cam.position.set(car.x + sh * 0.9, car.y + 0.85 + (car.cls.id === 'truck' ? 0.5 : 0) + car.bounce * 0.3, car.z + ch * 0.9);
      lookV.set(car.x + sh * 12, cam.position.y - 0.25 - car.pitch * 8, car.z + ch * 12);
      cam.up.set(0, 1, 0);
      cam.lookAt(lookV);
      cam.rotateZ(-car.roll * 0.6);
      p.camInit = false;
    } else {
      // bei Item-Treffern dreht sich das Auto – Kamera bleibt ruhiger
      const follow = car.stunT > 0 ? 1.5 : (car.grounded ? 6 : 2.5);
      p.camHeading += dh * Math.min(1, follow * dt);
      const sh = Math.sin(p.camHeading), ch = Math.cos(p.camHeading);
      const dist = mode === 1 ? 9.5 + sp * 0.05 : 5.4 + sp * 0.04;
      const hgt = mode === 1 ? 4.6 + sp * 0.02 : 2.1 + sp * 0.018;
      tmpV.set(car.x - sh * dist, car.y + hgt, car.z - ch * dist);
      if (!p.camInit) { p.camPos.copy(tmpV); p.camInit = true; }
      const k = 1 - Math.exp(-9 * dt);
      p.camPos.x += (tmpV.x - p.camPos.x) * k;
      p.camPos.z += (tmpV.z - p.camPos.z) * k;
      p.camPos.y += (tmpV.y - p.camPos.y) * (1 - Math.exp(-5 * dt));
      T.query(p.camPos.x, p.camPos.z, camQ, car.idx);
      if (T.walls) {
        const lim = T.EDGE - 0.5;
        if (Math.abs(camQ.d) > lim) {
          const s = Math.sign(camQ.d), i = camQ.idx, pen = Math.abs(camQ.d) - lim;
          p.camPos.x -= T.rx[i] * s * pen; p.camPos.z -= T.rz[i] * s * pen;
          T.query(p.camPos.x, p.camPos.z, camQ, car.idx);
        }
      }
      if (p.camPos.y < camQ.y + 0.8) p.camPos.y = camQ.y + 0.8;
      cam.position.copy(p.camPos);
      cam.up.set(0, 1, 0);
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

  const midV = new THREE.Vector3();
  Game.render = function () {
    const r = Game.renderer, W = Game.world;
    const w = global.innerWidth, h = global.innerHeight;
    const n = Game.humans.length;
    const pr = r.getPixelRatio();
    const sharedShadow = n === 2 && Q.level < 2 && r.shadowMap.enabled;
    if (sharedShadow) {
      // Mittel/Niedrig im Splitscreen: Schatten nur EINMAL pro Bild berechnen
      const a = Game.humans[0].car, b = Game.humans[1].car;
      midV.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      const size = Math.min(110, Math.max(60, Math.hypot(a.x - b.x, a.z - b.z) / 2 + 40));
      W.focus(midV, Game.humans[0].cam.position, size);
      r.shadowMap.autoUpdate = false;
      r.shadowMap.needsUpdate = true;
    } else r.shadowMap.autoUpdate = true;
    r.setScissorTest(true);
    Game.humans.forEach((p, i) => {
      const vw = Math.floor(w / n), vx = i * vw;
      r.setViewport(vx, 0, vw, h);
      r.setScissor(vx, 0, vw, h);
      if (!sharedShadow) W.focus(p.car, p.cam.position, 60);
      else W.place(p.cam.position);
      RC.pointScale.value = h * pr / (2 * Math.tan(p.cam.fov * Math.PI / 360));
      r.clear();
      r.render(W.scene, p.cam);
    });
    r.setScissorTest(false);
  };

  // ---------------------------------------------------------------------------
  // HUD (DOM wird nur bei Änderung angefasst)
  // ---------------------------------------------------------------------------
  const setT = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
  const setC = (el, v) => { if (el && el._c !== v) { el._c = v; el.className = v; } };

  Game.buildHud = function () {
    const n = Game.humans.length, cfg = Game.cfg, mode = cfg.mode;
    Game.hud.innerHTML = '';
    Game.hud.className = n === 2 ? 'split' : 'single';
    const mt = mode !== 'items' ? RC.medalTimes(Game.track.key) : null;
    const itemKey = ['E', 'Strg rechts'];
    Game.humans.forEach(p => {
      const el = document.createElement('div');
      el.className = 'phud p' + (p.p + 1);
      el.style.left = (p.p * 100 / n) + '%';
      el.style.width = (100 / n) + '%';
      const col = '#' + new THREE.Color(p.color).getHexString();
      el.innerHTML =
        '<div class="hud-box tl" style="--pc:' + col + '">' +
        (n === 2 ? '<div class="tag">P' + (p.p + 1) + '</div>' : '') +
        (Game.racers.length > 1 ? '<div class="posbig"><b class="pos">1</b><span class="posof">/' + Game.racers.length + '</span></div>' : '') +
        '<div class="lap">RUNDE <b class="lapn">–</b></div>' +
        '<div class="cur">0:00.000</div>' +
        '<div class="delta"></div>' +
        '<div class="row"><span>Letzte</span><b class="last">--:--.---</b></div>' +
        '<div class="row"><span>Beste</span><b class="best">--:--.---</b></div>' +
        (mode !== 'items' ? '<div class="row rec"><span>Rekord</span><b class="record">--:--.---</b></div>' : '') +
        (mt ? '<div class="row goal"><span class="gname">Ziel</span><b class="gtime"></b></div>' : '') +
        '</div>' +
        (mode === 'items' ? '<div class="itemslot"><div class="itemicon"></div><div class="itemkey">' + itemKey[p.p] + '</div></div>' : '') +
        '<div class="hud-box br"><div class="spd">0</div><div class="unit">km/h · ' + RC.carClass(p.clsId).name + '</div>' +
        '<div class="boostbar"><i></i></div><div class="flags"><span class="fl-jump">SPRUNG</span><span class="fl-drift">DRIFT</span><span class="fl-draft">WINDSCHATTEN</span></div></div>' +
        '<div class="msg"></div><div class="pop"></div><div class="ww">FALSCHE RICHTUNG</div>' +
        '<div class="keys">' + (p.p === 0 ? 'WASD · Leertaste Sprung · R Reset · C Kamera' + (mode === 'items' ? ' · E Item' : '') : 'Pfeile · Enter Sprung · ⇧rechts Reset · . Kamera' + (mode === 'items' ? ' · Strg rechts Item' : '')) + '</div>';
      Game.hud.appendChild(el);
      const $ = s => el.querySelector(s);
      p.el = {
        root: el, lapn: $('.lapn'), cur: $('.cur'), delta: $('.delta'), last: $('.last'), best: $('.best'), record: $('.record'),
        gname: $('.gname'), gtime: $('.gtime'), spd: $('.spd'), boost: $('.boostbar i'), pos: $('.pos'),
        jump: $('.fl-jump'), drift: $('.fl-drift'), draft: $('.fl-draft'),
        itemslot: $('.itemslot'), itemicon: $('.itemicon'),
        msg: $('.msg'), pop: $('.pop'), ww: $('.ww'), keys: $('.keys')
      };
    });
    Game.minimap.style.display = 'block';
    Game.minimap.className = n === 2 ? 'split' : 'single';
    Game.keysTimer = 8;
  };

  Game.flash = function (p, text, cls) {
    if (!p.el) return;
    p.el.msg.textContent = text;
    p.el.msg.className = 'msg ' + (cls || '');
    void p.el.msg.offsetWidth;
    p.el.msg.classList.add('show');
    p.msgT = cls === 'count' || cls === 'go' ? 0.9 : 2.2;
  };
  Game.flashAll = function (text, cls) { Game.humans.forEach(p => Game.flash(p, text, cls)); };
  Game.pop = function (p, text, cls) {
    if (!p.el) return;
    p.el.pop.textContent = text;
    p.el.pop.className = 'pop ' + (cls || '');
    void p.el.pop.offsetWidth;
    p.el.pop.classList.add('show');
    p.popT = 1.4;
  };
  Game.popAll = function (text) { Game.humans.forEach(p => Game.pop(p, text, 'small')); };

  const ICONS = Object.keys(RC.ITEMS || {}).map(k => RC.ITEMS[k].icon);
  Game.updateHud = function (dt) {
    const T = Game.track, mode = Game.cfg.mode;
    const record = RC.Records.best(T.key);
    const mt = RC.medalTimes(T.key);
    Game.keysTimer -= dt;
    Game.humans.forEach(p => {
      const e = p.el; if (!e) return;
      const laps = Game.cfg.laps;
      const shown = Math.min(p.lapsDone + 1, laps > 0 ? laps : 9999);
      setT(e.lapn, laps > 0 ? shown + '/' + laps : String(shown));
      const lt = p.tracker.started && !p.finished ? Game.raceTime - p.tracker.lapStart : (p.finished ? p.lapTimes[p.lapTimes.length - 1] : 0);
      setT(e.cur, RC.formatTime(lt));
      setT(e.last, RC.formatTime(p.lapTimes.length ? p.lapTimes[p.lapTimes.length - 1] : null));
      setT(e.best, RC.formatTime(p.bestLap));
      if (e.record) setT(e.record, RC.formatTime(record));
      if (e.pos) setT(e.pos, String(p.rank + 1));
      if (mt && e.gname) {
        const have = RC.medalFor(T.key, record);
        const next = have < 0 ? 3 : have - 1;
        if (next >= 0) { setT(e.gname, RC.MEDAL_ICONS[next] + ' ' + RC.MEDAL_NAMES[next]); setT(e.gtime, RC.formatTime(mt[next])); }
        else { setT(e.gname, '💎 Autor'); setT(e.gtime, 'geschafft!'); }
      }
      if (p.delta !== null && p.delta !== undefined) {
        setT(e.delta, 'Ghost ' + RC.formatDelta(p.delta));
        setC(e.delta, 'delta ' + (p.delta <= 0 ? 'good' : 'bad'));
      } else { setT(e.delta, ''); setC(e.delta, 'delta'); }
      const c = p.car;
      setT(e.spd, String(Math.round(Math.abs(c.fwdSpeed) * 3.6)));
      setC(e.spd, c.boostT > 0 ? 'spd boosting' : 'spd');
      const bs = 'scaleX(' + Math.min(1, c.boostT / RC.CAR_PARAMS.boostTime).toFixed(2) + ')';
      if (e.boost._t !== bs) { e.boost._t = bs; e.boost.style.transform = bs; }
      setC(e.jump, 'fl-jump' + (c.grounded && c.jumpCd <= 0 && c.stunT <= 0 ? ' on' : ''));
      setC(e.drift, 'fl-drift' + (c.driftLvl === 2 ? ' on lv2' : c.driftLvl === 1 ? ' on' : ''));
      setC(e.draft, 'fl-draft' + (c.drafting ? ' on' : ''));
      if (e.itemslot) {
        let icon = '', cls = 'itemslot';
        if (p.roulette > 0) {
          p.rouletteIcon += dt;
          const k = Math.floor(p.rouletteIcon / 0.07);
          if (k !== p._rk) { p._rk = k; RC.Audio.tick(); }
          icon = ICONS[k % ICONS.length]; cls += ' spin';
        } else if (p.item) { icon = RC.ITEMS[p.item].icon; cls += ' has'; }
        setT(e.itemicon, icon);
        setC(e.itemslot, cls);
      }
      if (p.msgT > 0) { p.msgT -= dt; if (p.msgT <= 0) e.msg.classList.remove('show'); }
      if (p.popT > 0) { p.popT -= dt; if (p.popT <= 0) e.pop.classList.remove('show'); }
      setC(e.ww, 'ww' + (c.wrongWay > 0.8 && Game.state === 'race' ? ' show' : ''));
      const ko = Game.keysTimer > 0 ? '1' : '0';
      if (e.keys._o !== ko) { e.keys._o = ko; e.keys.style.opacity = ko; }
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
  const hex = n => '#' + new THREE.Color(n).getHexString();
  Game.drawMinimap = function () {
    const g = Game.mctx, c = Game.minimap;
    if (!Game.mapBg) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(Game.mapBg, 0, 0);
    const dot = (x, z, col, r, ring) => { const [px, py] = Game.mapFn(x, z); g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.lineWidth = ring ? 2.5 : 1.5; g.strokeStyle = ring ? '#fff' : '#000'; g.stroke(); };
    Game.humans.forEach(p => { if (p.ghostModel && p.ghostModel.root.visible) { const r = p.ghostModel.root.position; dot(r.x, r.z, 'rgba(159,232,255,0.8)', 4); } });
    Game.racers.forEach(r => { if (!r.human) dot(r.car.x, r.car.z, r._hex || (r._hex = hex(r.color)), 4); });
    Game.humans.forEach(p => dot(p.car.x, p.car.z, p._hex || (p._hex = hex(p.color)), 6, true));
  };
})(window);
