/* RC RUSH – Menüs, Pause, Ergebnis */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['ui'] = 3;
  const $ = (id) => document.getElementById(id);

  const SETTINGS_KEY = 'rcrush_settings_v2';
  let S = { players: 1, trackId: 'garten', reverse: false, laps: 3, ghost: true, colors: [0, 2] };
  try { const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)); if (s) S = Object.assign(S, s); } catch (e) { /* */ }
  const saveS = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(S)); } catch (e) { /* */ } };
  let resultsShownAt = 0;
  const UI = RC.UI = {};
  const key = () => RC.trackKey(S.trackId, S.reverse);

  UI.boot = function () {
    try { RC.Game.init(); }
    catch (e) { $('loadMsg').innerHTML = 'WebGL wird nicht unterstützt oder ist deaktiviert.<br><small>' + e.message + '</small>'; return; }
    if (!RC.TRACK_DEFS.some(d => d.id === S.trackId)) S.trackId = RC.TRACK_DEFS[0].id;
    RC.autoPlaceStunt();
    $('loadMsg').textContent = 'Baue Strecken …';
    setTimeout(() => {
      buildMenu();
      RC.Game.preview(S.trackId, S.reverse);
      $('loading').classList.add('hidden');
      UI.showMenu(true);
    }, 30);
    global.addEventListener('keydown', (e) => {
      if (!$('results').classList.contains('hidden') && performance.now() - resultsShownAt > 900) {
        if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); $('againBtn').click(); }
        else if (e.code === 'Escape') $('resMenuBtn').click();
      }
    });
  };

  function seg(id, value, onPick) {
    const el = $(id);
    el.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', b.dataset.v === String(value));
      b.onclick = () => {
        if (b.disabled) return;
        RC.Audio.init(); RC.Audio.click();
        el.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        onPick(b.dataset.v);
      };
    });
  }

  function trackThumb(def, canvas) {
    const T = RC.Game.getTrack(def.id, false);
    const th = RC.THEMES[def.theme];
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, hex(th.skyTop)); gr.addColorStop(1, hex(th.ground[0]));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < T.N; i++) { minX = Math.min(minX, T.px[i]); maxX = Math.max(maxX, T.px[i]); minZ = Math.min(minZ, T.pz[i]); maxZ = Math.max(maxZ, T.pz[i]); }
    const pad = 10, sc = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxZ - minZ));
    const ox = (W - (maxX - minX) * sc) / 2, oz = (H - (maxZ - minZ) * sc) / 2;
    const m = (x, z) => [W - (ox + (x - minX) * sc), H - (oz + (z - minZ) * sc)];
    g.lineJoin = 'round';
    const path = () => { g.beginPath(); for (let i = 0; i <= T.N; i += 3) { const [x, y] = m(T.px[i % T.N], T.pz[i % T.N]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
    path(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = def.walls ? 10 : 8; g.stroke();
    path(); g.strokeStyle = th.night ? '#00f0ff' : (def.theme === 'toyroom' ? '#ff7a1a' : '#ffffff'); g.lineWidth = 4; g.stroke();
    T.rampInfo.forEach(r => { const [x, y] = m(T.px[r.start], T.pz[r.start]); g.fillStyle = '#ffcc00'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); });
    T.boostInfo.forEach(r => { const [x, y] = m(T.px[r.start], T.pz[r.start]); g.fillStyle = '#00f0ff'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
    const [sx, sy] = m(T.px[0], T.pz[0]); g.fillStyle = '#ff2d55'; g.fillRect(sx - 4, sy - 4, 8, 8);
  }

  function buildMenu() {
    const list = $('trackList');
    list.innerHTML = '';
    RC.TRACK_DEFS.forEach((def, idx) => {
      const b = document.createElement('button');
      b.className = 'tcard'; b.dataset.id = def.id;
      b.style.setProperty('--d', [0, 40, 70, 95, 115, 135, 150, 165][idx % 8] + 'ms');
      const c = document.createElement('canvas'); c.width = 150; c.height = 104;
      b.appendChild(c);
      const badge = document.createElement('span'); badge.className = 'diff d' + def.diff; badge.textContent = RC.DIFF[def.diff]; b.appendChild(badge);
      if (def.walls) { const w = document.createElement('span'); w.className = 'wallbadge'; w.title = 'Banden – kein Rausfahren möglich'; w.textContent = '▥'; b.appendChild(w); }
      const n = document.createElement('div'); n.className = 'tn'; n.textContent = def.name; b.appendChild(n);
      const t = document.createElement('div'); t.className = 'tb'; b.appendChild(t);
      b.onclick = () => {
        RC.Audio.init(); RC.Audio.click();
        S.trackId = def.id; saveS(); refresh();
        setTimeout(() => RC.Game.preview(def.id, S.reverse), 20);
      };
      list.appendChild(b);
      trackThumb(def, c);
    });

    [0, 1].forEach(p => {
      const box = $('sw' + p); box.innerHTML = '';
      RC.CAR_COLORS.forEach((c, i) => {
        const b = document.createElement('button');
        b.className = 'sw'; b.title = c.name;
        b.style.background = '#' + c.hex.toString(16).padStart(6, '0');
        b.onclick = () => {
          if (S.colors[1 - p] === i && S.players === 2) return;
          RC.Audio.init(); RC.Audio.click();
          S.colors[p] = i; saveS(); refresh();
        };
        box.appendChild(b);
      });
    });

    $('startBtn').onclick = startRace;
    $('clearBtn').onclick = () => {
      const def = RC.TRACK_DEFS.find(d => d.id === S.trackId);
      if (confirm('Alle Zeiten und den Ghost für „' + def.name + (S.reverse ? ' (rückwärts)' : '') + '“ löschen?')) { RC.Records.clear(key()); refresh(); }
    };
    $('resumeBtn').onclick = () => RC.Game.resume();
    $('restartBtn').onclick = () => { UI.hidePause(); RC.Game.restart(); };
    $('menuBtn').onclick = () => { UI.hidePause(); RC.Game.toMenu(); };
    $('againBtn').onclick = () => { $('results').classList.add('hidden'); RC.Game.restart(); };
    $('resMenuBtn').onclick = () => { $('results').classList.add('hidden'); RC.Game.toMenu(); };
    refresh();
  }

  function medalHtml(k, t) {
    const m = RC.medalFor(k, t);
    return m >= 0 ? '<span class="medal m' + m + '" title="' + RC.MEDAL_NAMES[m] + '">' + RC.MEDAL_ICONS[m] + '</span>' : '';
  }

  function refresh() {
    seg('modeSeg', S.players, v => { S.players = +v; if (S.players === 2 && S.laps === 0) S.laps = 3; if (S.colors[0] === S.colors[1]) S.colors[1] = (S.colors[0] + 1) % RC.CAR_COLORS.length; saveS(); refresh(); });
    $('lapInf').disabled = S.players === 2;
    seg('lapSeg', S.laps, v => { S.laps = +v; saveS(); });
    seg('ghostSeg', S.ghost ? 1 : 0, v => { S.ghost = v === '1'; saveS(); });
    seg('dirSeg', S.reverse ? 1 : 0, v => { S.reverse = v === '1'; saveS(); refresh(); setTimeout(() => RC.Game.preview(S.trackId, S.reverse), 20); });
    $('p2col').style.visibility = S.players === 2 ? 'visible' : 'hidden';
    [0, 1].forEach(p => {
      $('sw' + p).querySelectorAll('.sw').forEach((b, i) => {
        b.classList.toggle('on', S.colors[p] === i);
        b.classList.toggle('taken', S.players === 2 && S.colors[1 - p] === i);
      });
    });
    document.querySelectorAll('.tcard').forEach(b => {
      b.classList.toggle('on', b.dataset.id === S.trackId);
      const k = RC.trackKey(b.dataset.id, S.reverse);
      const best = RC.Records.best(k);
      b.querySelector('.tb').innerHTML = best ? medalHtml(k, best) + ' ' + RC.formatTime(best) : '<span class="mut">noch keine Zeit</span>';
    });
    const def = RC.TRACK_DEFS.find(d => d.id === S.trackId);
    const T = RC.Game.getTrack(def.id, S.reverse);
    const feats = [];
    if (T.rampInfo.length) feats.push(T.rampInfo.length + '× Kicker');
    if (T.humpInfo.length) feats.push(T.humpInfo.length + '× Hügel');
    if (T.boostInfo.length) feats.push(T.boostInfo.length + '× Boost');
    if (def.walls) feats.push('Banden');
    $('tdesc').textContent = def.desc + ' · ' + Math.round(T.length) + ' m' + (feats.length ? ' · ' + feats.join(', ') : '');
    renderLeaderboard(def);
  }

  function renderLeaderboard(def) {
    const k = key();
    $('lbName').textContent = def.name + (S.reverse ? ' ⟲' : '');
    const rec = RC.Records.get(k);
    const lb = $('leaderboard');
    lb.innerHTML = '';
    if (!rec.top.length) lb.innerHTML = '<li class="empty">Noch keine Rundenzeiten – fahr die erste!</li>';
    rec.top.forEach((r, i) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="rk">' + (i + 1) + '.</span><span class="t">' + RC.formatTime(r.t) + ' ' + medalHtml(k, r.t) + '</span><span>' + r.name + '</span><span class="d">' + r.date + '</span>';
      lb.appendChild(li);
    });
    const mt = RC.medalTimes(k);
    const have = RC.medalFor(k, rec.top.length ? rec.top[0].t : null);
    $('medalRow').innerHTML = mt ? mt.map((t, i) => '<div class="mcell' + (have >= 0 && have <= i ? ' got' : '') + '"><span>' + RC.MEDAL_ICONS[i] + '</span><b>' + t.toFixed(1) + ' s</b><small>' + RC.MEDAL_NAMES[i] + '</small></div>').join('') : '';
    $('ghostInfo').textContent = rec.ghost ? '👻 Ghost gespeichert: ' + RC.formatTime(rec.ghost.time) + ' (' + rec.ghost.name + ')' : 'Noch kein Ghost – die erste gültige Runde wird zum Ghost.';
  }

  function startRace() {
    RC.Audio.init();
    if (S.players === 2 && S.laps === 0) S.laps = 3;
    $('menu').classList.add('hidden');
    const cfg = {
      trackId: S.trackId, reverse: S.reverse, players: S.players, laps: S.laps, ghost: S.ghost,
      colors: [RC.CAR_COLORS[S.colors[0]].hex, RC.CAR_COLORS[S.colors[1]].hex]
    };
    if (document.activeElement) document.activeElement.blur();
    RC.Game.start(cfg);
  }

  UI.showMenu = function (first) {
    const m = $('menu');
    m.classList.toggle('first', !!first);
    m.classList.remove('hidden');
    $('pause').classList.add('hidden');
    $('results').classList.add('hidden');
    refresh();
  };
  // Pause: per Taste ausgelöst -> bewusst OHNE Animation
  UI.showPause = function () { $('pause').classList.remove('hidden'); if (document.activeElement) document.activeElement.blur(); };
  UI.hidePause = function () { $('pause').classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); };

  UI.showResults = function (d) {
    const two = d.players.length === 2;
    let title = 'ZEITFAHREN BEENDET';
    if (two) {
      const fin = d.players.filter(p => p.finished).sort((a, b) => a.total - b.total);
      title = fin.length ? 'P' + (fin[0].id + 1) + ' GEWINNT! 🏆' : 'RENNEN BEENDET';
    }
    $('resTitle').textContent = title;
    const cards = d.players.map((p, ci) => {
      const col = '#' + new THREE.Color(p.color).getHexString();
      const fastest = p.lapTimes.length ? Math.min.apply(null, p.lapTimes) : null;
      const rows = p.lapTimes.map((t, i) => '<tr class="' + (t === fastest ? 'fast' : '') + '"><td>Runde ' + (i + 1) + '</td><td>' + RC.formatTime(t) + '</td></tr>').join('');
      const md = RC.medalFor(d.key, p.best);
      const st = p.stunts;
      return '<div class="res-card" style="--pc:' + col + ';--d:' + (ci * 60 + 80) + 'ms"><h4 style="color:' + col + '">P' + (p.id + 1) + (two && !p.finished ? ' · nicht im Ziel' : '') + '</h4>' +
        '<div class="row-lbl">Gesamtzeit</div><div class="big">' + RC.formatTime(p.total) + '</div>' +
        (md >= 0 ? '<div class="medalwin m' + md + '">' + RC.MEDAL_ICONS[md] + ' ' + RC.MEDAL_NAMES[md] + '</div>' : '') +
        '<table>' + rows + '<tr><td><b>Beste Runde</b></td><td>' + RC.formatTime(p.best) + '</td></tr></table>' +
        '<div class="stunts"><span>✈ ' + st.air.toFixed(1) + ' s Air</span><span>🎯 ' + st.perfect + '× perfekt</span><span>⚡ ' + st.boosts + '× Boost</span></div></div>';
    }).join('');
    const bestNow = d.top.length ? d.top[0].t : null;
    let note = '';
    if (bestNow !== null && (d.recordAtStart === null || bestNow < d.recordAtStart - 1e-6)) note = '🏁 Neuer Streckenrekord: ' + RC.formatTime(bestNow) + ' – der Ghost fährt ab jetzt diese Runde.';
    const lb = d.top.slice(0, 5).map((r, i) => '<li><span class="rk">' + (i + 1) + '.</span><span class="t">' + RC.formatTime(r.t) + ' ' + medalHtml(d.key, r.t) + '</span><span>' + r.name + '</span><span class="d">' + r.date + '</span></li>').join('');
    $('resBody').innerHTML = '<div class="res-grid">' + cards + '</div>' + (note ? '<div class="res-note">' + note + '</div>' : '') +
      '<div class="label mt" style="text-align:left">Top 5 · ' + d.track.name + (d.reverse ? ' ⟲' : '') + '</div><ol class="lb" style="text-align:left">' + (lb || '<li class="empty">–</li>') + '</ol>';
    $('results').classList.remove('hidden');
    resultsShownAt = performance.now();
    RC.inputCapture = false;
  };
})(window);
