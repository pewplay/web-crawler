/* Web Crawler — an original PewPlay game.
   A little spider bot crawls up a neon server corridor through twelve
   laser-guarded rooms to fetch a missing page. Everything (code, art,
   sounds, texts, room layouts) was written from scratch for PewPlay. */
(function () {
  'use strict';

  /* ---------- constants ---------- */
  var W = 720, VIEW_H = 960;
  var WALL_L = 70, WALL_R = 650;           // corridor walls (x)
  var ROOM_H = 620, ROOMS = 12;
  var PAD_B = 260, PAD_T = 320;            // start hall / goal hall heights
  var TOTAL_H = PAD_B + ROOMS * ROOM_H + PAD_T;
  var PLAYER_R = 15, PLAYER_SPEED = 285;
  var DASH_SPEED = 580, DASH_TIME = 0.2;
  var STEP = 1 / 120;                      // fixed physics step

  var MODES = {
    gentle:    { label: 'Gentle',       trapSpeed: 0.7,  mult: 1,   zapCost: 10, dashCd: 1.1 },
    classic:   { label: 'Classic',      trapSpeed: 1,    mult: 1,   zapCost: 25, dashCd: 1.6 },
    overdrive: { label: 'Overdrive ×1.5', trapSpeed: 1.25, mult: 1.5, zapCost: 25, dashCd: 1.6 }
  };

  /* Room layouts, designed for PewPlay. Trap y is measured from the room's
     top edge; the entry gate is at the room's bottom edge. Every trap type
     has its own shape and pattern, not just its own colour:
       fan   solid coral beams with triangle tips, spinning
       rings dashed violet circles expanding from a hub
       bar   striped teal block sliding side to side
       wave  dotted amber sine beam with a moving gap
       orbs  hollow teal diamonds orbiting a hub
       blink pink beams that flash a dashed warning, then fire
       dots  pulsing coral dot grid                            */
  var ROOM_DEFS = [
    { name: 'First Ping', traps: [
        { type: 'fan', x: 360, y: 300, arms: 2, len: 205, speed: 0.55, phase: 0.6 } ],
      shards: [[150, 170], [570, 440]], blocks: [] },
    { name: 'Ring Buffer', traps: [
        { type: 'rings', x: 360, y: 300, maxR: 222, period: 3.4, phase: 0 },
        { type: 'bar', y: 140, w: 200, h: 34, amp: 165, speed: 0.85, phase: 1.2 } ],
      shards: [[125, 320], [595, 320]], blocks: [[86, 520, 90, 26], [544, 520, 90, 26]] },
    { name: 'Sliding Window', traps: [
        { type: 'bar', y: 205, w: 230, h: 36, amp: 175, speed: 1.0, phase: 0 },
        { type: 'bar', y: 425, w: 230, h: 36, amp: 175, speed: 1.0, phase: 3.14 } ],
      shards: [[360, 315]], blocks: [] },
    { name: 'Sine Wave', traps: [
        { type: 'wave', y: 340, amp: 52, gapAmp: 185, speed: 0.8, phase: 0 },
        { type: 'orbs', x: 360, y: 155, R: 92, n: 2, speed: 1.25, phase: 0 } ],
      shards: [[140, 480], [580, 480]], blocks: [] },
    { name: 'Blink Alley', traps: [
        { type: 'blink', x: 205, y: 60, len: 330, dir: 1, period: 2.7, phase: 0 },
        { type: 'blink', x: 515, y: 560, len: 330, dir: -1, period: 2.7, phase: 1.35 },
        { type: 'blink', x: 360, y: 60, len: 235, dir: 1, period: 2.7, phase: 0.7 } ],
      shards: [[360, 490]], blocks: [[86, 292, 74, 26], [560, 292, 74, 26]] },
    { name: 'Dot Matrix', traps: [
        { type: 'dots', cols: [150, 290, 430, 570], rows: [195, 315, 435], speed: 1.6 } ],
      shards: [[360, 255], [360, 375]], blocks: [] },
    { name: 'Crossfire Fans', traps: [
        { type: 'fan', x: 228, y: 205, arms: 3, len: 165, speed: 0.8, phase: 0 },
        { type: 'fan', x: 492, y: 435, arms: 3, len: 165, speed: -0.8, phase: 1.1 } ],
      shards: [[120, 500], [600, 140]], star: [360, 320], blocks: [] },
    { name: 'Orbit Decay', traps: [
        { type: 'orbs', x: 360, y: 315, R: 168, n: 3, speed: 1.1, phase: 0 },
        { type: 'rings', x: 360, y: 292, maxR: 242, period: 4.2, phase: 0.45 } ],
      shards: [[122, 140], [598, 490]], blocks: [] },
    { name: 'Barrage', traps: [
        { type: 'bar', y: 165, w: 200, h: 34, amp: 190, speed: 1.2, phase: 0 },
        { type: 'bar', y: 315, w: 200, h: 34, amp: 190, speed: 1.2, phase: 2.1 },
        { type: 'bar', y: 465, w: 200, h: 34, amp: 190, speed: 1.2, phase: 4.2 } ],
      shards: [[360, 240], [360, 390]], blocks: [] },
    { name: 'Wave Rider', traps: [
        { type: 'wave', y: 205, amp: 44, gapAmp: 190, speed: 0.95, phase: 0 },
        { type: 'wave', y: 445, amp: 44, gapAmp: 190, speed: 0.95, phase: 3.14 },
        { type: 'fan', x: 360, y: 325, arms: 2, len: 148, speed: 0.9, phase: 0.4 } ],
      shards: [[130, 325]], star: [592, 325], blocks: [] },
    { name: 'The Firewall', traps: [
        { type: 'blink', x: 175, y: 55, len: 355, dir: 1, period: 2.3, phase: 0 },
        { type: 'blink', x: 300, y: 565, len: 355, dir: -1, period: 2.3, phase: 1.15 },
        { type: 'blink', x: 420, y: 55, len: 355, dir: 1, period: 2.3, phase: 0.55 },
        { type: 'blink', x: 545, y: 565, len: 355, dir: -1, period: 2.3, phase: 1.7 },
        { type: 'dots', cols: [150, 290, 430, 570], rows: [310], speed: 1.9 } ],
      shards: [[360, 145], [360, 485]], blocks: [] },
    { name: 'Core Dump', traps: [
        { type: 'bar', y: 125, w: 185, h: 34, amp: 185, speed: 1.15, phase: 0.8 },
        { type: 'fan', x: 360, y: 275, arms: 4, len: 195, speed: 0.72, phase: 0.3 },
        { type: 'rings', x: 360, y: 412, maxR: 112, period: 2.9, phase: 0.2 } ],
      shards: [[128, 380], [592, 380]], star: [360, 385], blocks: [] }
  ];

  function roomTop(r) { return PAD_T + (ROOMS - r) * ROOM_H; }        // r: 1..12
  function roomBottom(r) { return roomTop(r) + ROOM_H; }
  function gateY(r) { return roomBottom(r); }                          // entry gate of room r
  var GOAL = { x: 360, y: PAD_T - 130 };
  var START_POS = { x: 360, y: TOTAL_H - 110 };

  /* shards/stars with stable ids */
  var PICKUPS = [];
  ROOM_DEFS.forEach(function (def, i) {
    var top = roomTop(i + 1);
    def.shards.forEach(function (s, j) {
      PICKUPS.push({ id: 's' + (i + 1) + '-' + j, kind: 'shard', x: s[0], y: top + s[1], room: i + 1 });
    });
    if (def.star) PICKUPS.push({ id: 'star' + (i + 1), kind: 'star', x: def.star[0], y: top + def.star[1], room: i + 1 });
  });
  var TOTAL_SHARDS = PICKUPS.filter(function (p) { return p.kind === 'shard'; }).length;

  /* ---------- dom ---------- */
  function $(id) { return document.getElementById(id); }
  var canvas = $('game'), ctx = canvas.getContext('2d');
  var els = {
    play: $('play'), start: $('start'), overlay: $('overlay'), banner: $('banner'),
    room: $('stat-room'), score: $('stat-score'), shards: $('stat-shards'),
    time: $('stat-time'), zaps: $('stat-zaps'), log: $('log'),
    dashFill: $('dash-fill'), btnDash: $('btn-dash'),
    btnPlay: $('btn-play'), btnContinue: $('btn-continue'), record: $('record'),
    ovTitle: $('ov-title'), ovName: $('ov-name'), ovText: $('ov-text'),
    ovStats: $('ov-stats'), ovMain: $('ov-main'), ovAlt: $('ov-alt'), ovMenu: $('ov-menu'),
    btnSound: $('btn-sound')
  };
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- storage ---------- */
  var LS = 'web-crawler:';
  function lsGet(k, d) { try { var v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function lsDel(k) { try { localStorage.removeItem(LS + k); } catch (e) { /* ignore */ } }

  /* ---------- audio (all synthesized) ---------- */
  var audioCtx = null, muted = !!lsGet('muted', false);
  function ensureAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !audioCtx) return;
    var t0 = audioCtx.currentTime + (delay || 0);
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function sfx(name) {
    if (muted) return;
    ensureAudio(); if (!audioCtx) return;
    if (name === 'shard') { tone(880, 0.12, 'sine', 0.12); tone(1320, 0.16, 'sine', 0.1, null, 0.06); }
    else if (name === 'star') { [1046, 1318, 1568].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.13, null, i * 0.07); }); }
    else if (name === 'gate') { tone(659, 0.14, 'triangle', 0.13); tone(988, 0.2, 'triangle', 0.13, null, 0.09); }
    else if (name === 'zap') { tone(220, 0.28, 'sawtooth', 0.14, 55); tone(1400, 0.1, 'square', 0.05, 300); }
    else if (name === 'dash') { tone(500, 0.18, 'sine', 0.09, 1150); }
    else if (name === 'win') { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.14, null, i * 0.11); }); }
    else if (name === 'click') { tone(700, 0.06, 'sine', 0.07); }
  }
  function paintSoundBtn() {
    els.btnSound.setAttribute('aria-pressed', muted ? 'false' : 'true');
    els.btnSound.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
    var w = els.btnSound.querySelector('.wave');
    if (w) w.style.opacity = muted ? '0.25' : '1';
  }
  function toggleMute() { muted = !muted; lsSet('muted', muted); paintSoundBtn(); if (!muted) sfx('click'); }

  /* ---------- state ---------- */
  var mode = lsGet('mode', 'classic');
  if (!MODES[mode]) mode = 'classic';
  var state = 'start';            // start | playing | paused | won
  var player = { x: START_POS.x, y: START_POS.y, vx: 0, vy: 0, face: -Math.PI / 2, legPhase: 0 };
  var checkpoint = { x: START_POS.x, y: START_POS.y, room: 0 };
  var room = 1, score = 0, zaps = 0, elapsed = 0, trapTime = 0;
  var collected = {};             // pickup id -> true
  var dashCd = 0, dashLeft = 0, dashDir = { x: 0, y: -1 }, invuln = 0;
  var camY = TOTAL_H - VIEW_H, shake = 0, bannerTimer = 0, zapFlash = 0;
  var particles = [], floaters = [];
  var keys = {}, joy = null;      // joystick {ax, ay, dx, dy} in canvas coords
  var lastRoomAnnounced = 0;

  function modeCfg() { return MODES[mode]; }
  function fmtTime(s) {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function log(msg) { els.log.textContent = msg; }
  function banner(msg) {
    els.banner.textContent = msg;
    els.banner.classList.remove('hidden');
    bannerTimer = 2.2;
  }
  function addScore(base, x, y, label) {
    var pts = Math.round(base * modeCfg().mult);
    score += pts;
    if (x != null) floaters.push({ x: x, y: y, text: (label || ('+' + pts)), t: 0 });
    return pts;
  }

  /* ---------- hazard geometry (shared by game, drawing and tests) ---------- */
  function distSeg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    var cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }
  /* blink phase: 0..0.55 off, 0.55..0.75 warning (dashed), 0.75..1 firing */
  function blinkPhase(trap, tt) {
    var p = ((tt / trap.period + trap.phase) % 1 + 1) % 1;
    return p < 0.55 ? 'off' : (p < 0.75 ? 'warn' : 'on');
  }
  function trapHit(trap, top, x, y, tt) {
    var r = PLAYER_R;
    if (trap.type === 'fan') {
      var cy = top + trap.y;
      if (Math.hypot(x - trap.x, y - cy) < r + 13) return true;
      for (var i = 0; i < trap.arms; i++) {
        var a = trap.phase + tt * trap.speed + i * (Math.PI * 2 / trap.arms);
        if (distSeg(x, y, trap.x, cy, trap.x + Math.cos(a) * trap.len, cy + Math.sin(a) * trap.len) < r + 5) return true;
      }
      return false;
    }
    if (trap.type === 'rings') {
      var cy2 = top + trap.y, d = Math.hypot(x - trap.x, y - cy2);
      if (d < r + 11) return true;
      for (var k = 0; k < 2; k++) {
        var frac = ((tt / trap.period + trap.phase + k * 0.5) % 1 + 1) % 1;
        var rr = 24 + frac * (trap.maxR - 24);
        if (Math.abs(d - rr) < r + 4) return true;
      }
      return false;
    }
    if (trap.type === 'bar') {
      var bx = 360 + Math.sin(tt * trap.speed + trap.phase) * trap.amp;
      var by = top + trap.y;
      return Math.abs(x - bx) < trap.w / 2 + r - 2 && Math.abs(y - by) < trap.h / 2 + r - 2;
    }
    if (trap.type === 'wave') {
      var gapX = 360 + Math.sin(tt * trap.speed * 0.9 + trap.phase) * trap.gapAmp;
      if (Math.abs(x - gapX) < 58) return false;               // the moving gap
      var wy = top + trap.y + Math.sin(x / 95 + tt * trap.speed * 2.2 + trap.phase) * trap.amp;
      return Math.abs(y - wy) < r + 5;
    }
    if (trap.type === 'orbs') {
      var cy3 = top + trap.y;
      if (Math.hypot(x - trap.x, y - cy3) < r + 11) return true;
      for (var j = 0; j < trap.n; j++) {
        var a2 = trap.phase + tt * trap.speed + j * (Math.PI * 2 / trap.n);
        if (Math.hypot(x - (trap.x + Math.cos(a2) * trap.R), y - (cy3 + Math.sin(a2) * trap.R)) < r + 14) return true;
      }
      return false;
    }
    if (trap.type === 'blink') {
      if (blinkPhase(trap, tt) !== 'on') return false;
      var y1 = top + trap.y, y2 = y1 + trap.dir * trap.len;
      return distSeg(x, y, trap.x, y1, trap.x, y2) < r + 5;
    }
    if (trap.type === 'dots') {
      for (var c = 0; c < trap.cols.length; c++) {
        for (var rw = 0; rw < trap.rows.length; rw++) {
          var dr = 21 + Math.sin(tt * trap.speed + (c + rw) * 1.35) * 8;
          if (Math.hypot(x - trap.cols[c], y - (top + trap.rows[rw])) < r + dr - 3) return true;
        }
      }
      return false;
    }
    return false;
  }
  function hazardAt(x, y, t, trapSpeed) {
    var tt = t * (trapSpeed == null ? modeCfg().trapSpeed : trapSpeed);
    for (var r = 1; r <= ROOMS; r++) {
      var top = roomTop(r);
      if (y < top - 60 || y > top + ROOM_H + 60) continue;
      var traps = ROOM_DEFS[r - 1].traps;
      for (var i = 0; i < traps.length; i++) if (trapHit(traps[i], top, x, y, tt)) return true;
    }
    return false;
  }
  function blockedAt(x, y) {
    if (x < WALL_L + PLAYER_R || x > WALL_R - PLAYER_R) return true;
    for (var r = 1; r <= ROOMS; r++) {
      var top = roomTop(r), blocks = ROOM_DEFS[r - 1].blocks;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (x > b[0] - PLAYER_R && x < b[0] + b[2] + PLAYER_R &&
            y > top + b[1] - PLAYER_R && y < top + b[1] + b[3] + PLAYER_R) return true;
      }
    }
    return false;
  }

  /* ---------- run management ---------- */
  function shardCount() {
    return PICKUPS.filter(function (p) { return p.kind === 'shard' && collected[p.id]; }).length;
  }
  function saveRun() {
    if (state !== 'playing' && state !== 'paused') return;
    lsSet('run', {
      mode: mode, room: checkpoint.room, score: score, zaps: zaps,
      elapsed: Math.round(elapsed * 10) / 10,
      collected: Object.keys(collected)
    });
  }
  function refreshStart() {
    document.querySelectorAll('.pp-seg [data-mode]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mode') === mode);
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false');
    });
    var run = lsGet('run', null), best = lsGet('best', {});
    if (run && MODES[run.mode]) {
      els.btnContinue.classList.remove('hidden');
      els.btnContinue.textContent = 'Continue — room ' + Math.max(1, run.room) + '/12 (' + MODES[run.mode].label + ')';
    } else els.btnContinue.classList.add('hidden');
    var parts = [];
    Object.keys(MODES).forEach(function (m) {
      if (best[m]) parts.push(MODES[m].label + ' best ' + best[m].score + ' · ' + fmtTime(best[m].time));
    });
    els.record.textContent = parts.length ? parts.join('   ·   ') :
      'No completed crawl yet. The missing page is waiting at the top.';
  }
  function showStart() {
    state = 'start';
    els.play.classList.add('hidden');
    els.overlay.classList.add('hidden');
    els.start.classList.remove('hidden');
    refreshStart();
    draw();
  }
  function startRun(newMode, resume) {
    mode = newMode; lsSet('mode', mode);
    score = 0; zaps = 0; elapsed = 0; trapTime = 0;
    collected = {}; particles = []; floaters = [];
    dashCd = 0; dashLeft = 0; invuln = 0; shake = 0; zapFlash = 0;
    checkpoint = { x: START_POS.x, y: START_POS.y, room: 0 };
    room = 1; lastRoomAnnounced = 0;
    if (resume) {
      var run = lsGet('run', null);
      if (run) {
        score = run.score || 0; zaps = run.zaps || 0; elapsed = run.elapsed || 0;
        (run.collected || []).forEach(function (id) { collected[id] = true; });
        var cr = Math.max(0, Math.min(ROOMS, run.room || 0));
        if (cr > 0) checkpoint = { x: 360, y: gateY(cr) - 52, room: cr };
        room = Math.max(1, cr);
        lastRoomAnnounced = room;
      }
    }
    player.x = checkpoint.x; player.y = checkpoint.y;
    player.vx = 0; player.vy = 0; player.face = -Math.PI / 2;
    camY = clampCam(player.y - VIEW_H * 0.58);
    state = 'playing';
    els.start.classList.add('hidden');
    els.overlay.classList.add('hidden');
    els.play.classList.remove('hidden');
    log(resume ? 'Welcome back, crawler. Room ' + room + ' of 12.' :
      'Room 1 — ' + ROOM_DEFS[0].name + '. Watch the fan, slip through.');
    updateHud();
    saveRun();
  }
  function clampCam(y) { return Math.max(0, Math.min(TOTAL_H - VIEW_H, y)); }

  function updateHud() {
    els.room.textContent = Math.min(ROOMS, room) + '/' + ROOMS;
    els.score.textContent = score;
    els.shards.textContent = shardCount() + '/' + TOTAL_SHARDS;
    els.time.textContent = fmtTime(elapsed);
    els.zaps.textContent = zaps;
    var frac = dashCd <= 0 ? 1 : 1 - dashCd / modeCfg().dashCd;
    els.dashFill.style.width = Math.round(frac * 100) + '%';
    els.dashFill.style.background = frac >= 1 ? '#2ee6c8' : '#7c5cfc';
    els.btnDash.disabled = state !== 'playing' || dashCd > 0;
  }

  /* ---------- panels ---------- */
  function showPanel(kind) {
    var stats = '';
    function row(k, v) { stats += '<dt>' + k + '</dt><dd>' + v + '</dd>'; }
    if (kind === 'pause') {
      els.ovTitle.textContent = 'Paused';
      els.ovName.textContent = 'Room ' + room + ' — ' + ROOM_DEFS[room - 1].name;
      els.ovText.textContent = 'Your checkpoint is saved. The lasers are holding still… for now.';
      row('Score', score); row('Shards ◆', shardCount() + '/' + TOTAL_SHARDS);
      row('Time', fmtTime(elapsed)); row('Zaps ✕', zaps);
      els.ovMain.textContent = 'Resume';
      els.ovAlt.textContent = 'Restart run';
      els.ovAlt.classList.remove('hidden');
    } else { /* won */
      els.ovTitle.textContent = 'Page found!';
      els.ovName.textContent = '200 OK — crawl complete';
      els.ovText.textContent = 'The missing page is back where it belongs, and the little crawler takes a bow on eight legs.';
      row('Final score', score); row('Time', fmtTime(elapsed));
      row('Shards ◆', shardCount() + '/' + TOTAL_SHARDS); row('Zaps ✕', zaps);
      var best = lsGet('best', {})[mode];
      if (best) row('Best (' + modeCfg().label + ')', best.score + ' · ' + fmtTime(best.time));
      els.ovMain.textContent = 'Crawl again';
      els.ovAlt.classList.add('hidden');
    }
    els.ovStats.innerHTML = stats;
    els.overlay.classList.remove('hidden');
    els.ovMain.focus();
  }
  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused'; saveRun(); showPanel('pause'); updateHud();
  }
  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing'; els.overlay.classList.add('hidden'); updateHud();
  }
  function winGame() {
    state = 'won';
    var bonus = addScore(Math.max(0, 1800 - Math.floor(elapsed) * 5), GOAL.x, GOAL.y - 40, null);
    log('Page found! Time bonus +' + bonus + '.');
    sfx('win');
    burst(GOAL.x, GOAL.y, '#ffe45e', 42);
    var best = lsGet('best', {});
    if (!best[mode] || score > best[mode].score) {
      best[mode] = { score: score, time: Math.round(elapsed) };
      lsSet('best', best);
    }
    lsDel('run');
    updateHud();
    showPanel('won');
  }
  function burst(x, y, color, n) {
    if (reducedMotion) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 240;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.5 + Math.random() * 0.6, color: color });
    }
  }

  /* ---------- gameplay step ---------- */
  function inputVector() {
    var x = 0, y = 0;
    if (keys.ArrowLeft || keys.KeyA) x -= 1;
    if (keys.ArrowRight || keys.KeyD) x += 1;
    if (keys.ArrowUp || keys.KeyW) y -= 1;
    if (keys.ArrowDown || keys.KeyS) y += 1;
    if (x || y) { var l = Math.hypot(x, y); return { x: x / l, y: y / l }; }
    if (joy) {
      var d = Math.hypot(joy.dx, joy.dy);
      if (d > 9) {
        var s = Math.min(1, d / 62);
        return { x: joy.dx / d * s, y: joy.dy / d * s };
      }
    }
    return { x: 0, y: 0 };
  }
  function tryDash() {
    if (state !== 'playing' || dashCd > 0 || dashLeft > 0) return;
    var v = inputVector();
    if (v.x || v.y) { var l = Math.hypot(v.x, v.y); dashDir = { x: v.x / l, y: v.y / l }; }
    else dashDir = { x: Math.cos(player.face), y: Math.sin(player.face) };
    dashLeft = DASH_TIME;
    dashCd = modeCfg().dashCd;
    invuln = Math.max(invuln, DASH_TIME + 0.08);
    sfx('dash');
    burst(player.x, player.y, '#2ee6c8', 10);
    updateHud();
  }
  function zap() {
    zaps++;
    score = Math.max(0, score - modeCfg().zapCost);
    zapFlash = 0.35;
    if (!reducedMotion) shake = 9;
    burst(player.x, player.y, '#ff5470', 26);
    sfx('zap');
    player.x = checkpoint.x; player.y = checkpoint.y;
    player.vx = 0; player.vy = 0;
    dashLeft = 0; invuln = 0.9;
    room = Math.max(1, checkpoint.room);
    log('✕ Zapped! Back to the checkpoint (−' + modeCfg().zapCost + ').');
    saveRun(); updateHud();
  }
  function step(dt) {
    trapTime += dt; elapsed += dt;
    if (dashCd > 0) dashCd = Math.max(0, dashCd - dt);
    if (invuln > 0) invuln = Math.max(0, invuln - dt);
    var v = inputVector();
    var speed = PLAYER_SPEED;
    if (dashLeft > 0) {
      dashLeft -= dt;
      player.vx = dashDir.x * DASH_SPEED; player.vy = dashDir.y * DASH_SPEED;
    } else {
      player.vx = v.x * speed; player.vy = v.y * speed;
    }
    if (v.x || v.y) player.face = Math.atan2(v.y, v.x);
    else if (dashLeft > 0) player.face = Math.atan2(dashDir.y, dashDir.x);
    var moving = Math.hypot(player.vx, player.vy);
    if (moving > 10) player.legPhase += dt * moving * 0.055;

    var nx = player.x + player.vx * dt;
    var ny = player.y + player.vy * dt;
    if (!blockedAt(nx, player.y)) player.x = nx;
    if (!blockedAt(player.x, ny)) player.y = ny;
    player.y = Math.max(PLAYER_R + 26, Math.min(TOTAL_H - PLAYER_R - 26, player.y));

    /* checkpoints: crossing a room's entry gate saves it */
    for (var g = 1; g <= ROOMS; g++) {
      if (g > checkpoint.room && player.y < gateY(g) - 6) {
        checkpoint = { x: 360, y: gateY(g) - 52, room: g };
        if (g > 1) {
          addScore(100, player.x, player.y - 34);
          banner('Room ' + g + ' — ' + ROOM_DEFS[g - 1].name);
          log('✓ Checkpoint! Room ' + g + ' of 12 — ' + ROOM_DEFS[g - 1].name + '.');
        } else {
          banner('Room 1 — ' + ROOM_DEFS[0].name);
          log('✓ Checkpoint set. Room 1 of 12.');
        }
        sfx('gate');
        burst(player.x, gateY(g), '#2ee6c8', 16);
        saveRun();
      }
    }
    room = ROOMS;
    for (var i = 1; i <= ROOMS; i++) {
      if (player.y >= roomTop(i) && player.y < roomBottom(i)) { room = i; break; }
    }
    if (player.y >= roomBottom(1)) room = 1;

    /* pickups */
    for (var p = 0; p < PICKUPS.length; p++) {
      var pk = PICKUPS[p];
      if (collected[pk.id]) continue;
      if (Math.hypot(player.x - pk.x, player.y - pk.y) < PLAYER_R + 17) {
        collected[pk.id] = true;
        if (pk.kind === 'star') {
          addScore(150, pk.x, pk.y - 26, '★ +');
          log('★ Star shard! +' + Math.round(150 * modeCfg().mult) + '.');
          sfx('star'); burst(pk.x, pk.y, '#ffe45e', 24);
        } else {
          addScore(50, pk.x, pk.y - 26);
          log('◆ Data shard ' + shardCount() + '/' + TOTAL_SHARDS + '.');
          sfx('shard'); burst(pk.x, pk.y, '#ffe45e', 12);
        }
        saveRun();
      }
    }

    /* goal */
    if (Math.hypot(player.x - GOAL.x, player.y - GOAL.y) < PLAYER_R + 34) { winGame(); return; }

    /* lasers */
    if (invuln <= 0 && hazardAt(player.x, player.y, trapTime)) { zap(); return; }

    camY = clampCam(player.y - VIEW_H * 0.58);
    updateHud();
  }

  /* ---------- drawing ---------- */
  function theme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }
  var PAL = {
    dark:  { bg: '#10142e', floor: '#161c3d', grid: '#232a52', wall: '#39406e', wallEdge: '#7c5cfc',
             text: '#aeb8e8', gate: '#2ee6c8', gateDim: '#1d5c50', block: '#2a3160', blockEdge: '#4a549c' },
    light: { bg: '#dfe4f5', floor: '#eef1fc', grid: '#c3cbec', wall: '#8b96c9', wallEdge: '#6a4af0',
             text: '#3c4470', gate: '#0a9b7d', gateDim: '#9fd8cb', block: '#c9d1f2', blockEdge: '#8b96c9' }
  };
  function drawSpider(x, y, face, scale, ghost) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(face + Math.PI / 2); ctx.scale(scale, scale);
    ctx.globalAlpha = ghost ? 0.45 : 1;
    ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    for (var s = -1; s <= 1; s += 2) {
      for (var i = 0; i < 4; i++) {
        var ly = -13 + i * 9;
        var swing = Math.sin(player.legPhase + i * 1.7 + (s > 0 ? Math.PI : 0)) * 5;
        ctx.beginPath();
        ctx.moveTo(s * 11, ly);
        ctx.quadraticCurveTo(s * 24, ly - 6 + swing, s * 31, ly + 4 + swing);
        ctx.stroke();
      }
    }
    var body = ctx.createRadialGradient(-5, -7, 3, 0, 0, 19);
    body.addColorStop(0, '#a78bfa'); body.addColorStop(1, '#6a4af0');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4c2fb8'; ctx.lineWidth = 2; ctx.stroke();
    /* coral scarf */
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.moveTo(-13, 9); ctx.quadraticCurveTo(0, 17, 13, 9);
    ctx.lineTo(9, 21); ctx.quadraticCurveTo(0, 26, -9, 21);
    ctx.closePath(); ctx.fill();
    /* eyes look up (direction of travel) */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-6, -6, 4.4, 0, Math.PI * 2); ctx.arc(6, -6, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16162e';
    ctx.beginPath(); ctx.arc(-6, -7.6, 2.2, 0, Math.PI * 2); ctx.arc(6, -7.6, 2.2, 0, Math.PI * 2); ctx.fill();
    /* star antenna */
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -25); ctx.stroke();
    drawStar(0, -30, 6.5, '#ffe45e');
    ctx.restore();
  }
  function drawStar(x, y, r, color) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawTrap(trap, top, tt) {
    var i, a;
    if (trap.type === 'fan') {
      var cy = top + trap.y;
      ctx.strokeStyle = 'rgba(255,84,112,0.28)'; ctx.lineWidth = 17; ctx.lineCap = 'round';
      for (i = 0; i < trap.arms; i++) {
        a = trap.phase + tt * trap.speed + i * (Math.PI * 2 / trap.arms);
        ctx.beginPath(); ctx.moveTo(trap.x, cy);
        ctx.lineTo(trap.x + Math.cos(a) * trap.len, cy + Math.sin(a) * trap.len); ctx.stroke();
      }
      ctx.strokeStyle = '#ff5470'; ctx.lineWidth = 7;
      for (i = 0; i < trap.arms; i++) {
        a = trap.phase + tt * trap.speed + i * (Math.PI * 2 / trap.arms);
        var tx = trap.x + Math.cos(a) * trap.len, ty = cy + Math.sin(a) * trap.len;
        ctx.beginPath(); ctx.moveTo(trap.x, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(a);
        ctx.fillStyle = '#ff5470';
        ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#39406e';
      ctx.beginPath(); ctx.arc(trap.x, cy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5470';
      ctx.beginPath(); ctx.arc(trap.x, cy, 7, 0, Math.PI * 2); ctx.fill();
    } else if (trap.type === 'rings') {
      var cy2 = top + trap.y;
      for (var k = 0; k < 2; k++) {
        var frac = ((tt / trap.period + trap.phase + k * 0.5) % 1 + 1) % 1;
        var rr = 24 + frac * (trap.maxR - 24);
        ctx.strokeStyle = 'rgba(177,140,255,' + (0.95 - frac * 0.55) + ')';
        ctx.lineWidth = 8; ctx.setLineDash([16, 11]);
        ctx.beginPath(); ctx.arc(trap.x, cy2, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#39406e';
      ctx.beginPath(); ctx.arc(trap.x, cy2, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b18cff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(trap.x, cy2, 8, 0, Math.PI * 2); ctx.stroke();
    } else if (trap.type === 'bar') {
      var bx = 360 + Math.sin(tt * trap.speed + trap.phase) * trap.amp, by = top + trap.y;
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx - trap.w / 2, by - trap.h / 2, trap.w, trap.h, 10);
      else ctx.rect(bx - trap.w / 2, by - trap.h / 2, trap.w, trap.h);
      ctx.clip();
      ctx.fillStyle = '#0e7c6b'; ctx.fillRect(bx - trap.w / 2, by - trap.h / 2, trap.w, trap.h);
      ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 9;
      for (var sx = bx - trap.w / 2 - 30; sx < bx + trap.w / 2 + 30; sx += 34) {
        ctx.beginPath(); ctx.moveTo(sx, by + trap.h / 2 + 4); ctx.lineTo(sx + 22, by - trap.h / 2 - 4); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx - trap.w / 2, by - trap.h / 2, trap.w, trap.h, 10);
      else ctx.rect(bx - trap.w / 2, by - trap.h / 2, trap.w, trap.h);
      ctx.stroke();
      ctx.fillStyle = '#083f36';
      ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✕', bx, by + 1);
    } else if (trap.type === 'wave') {
      var gapX = 360 + Math.sin(tt * trap.speed * 0.9 + trap.phase) * trap.gapAmp;
      ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.setLineDash([1, 17]);
      ctx.beginPath();
      var started = false;
      for (var x = WALL_L + 4; x <= WALL_R - 4; x += 10) {
        if (Math.abs(x - gapX) < 58) { started = false; continue; }
        var wy = top + trap.y + Math.sin(x / 95 + tt * trap.speed * 2.2 + trap.phase) * trap.amp;
        if (!started) { ctx.moveTo(x, wy); started = true; } else ctx.lineTo(x, wy);
      }
      ctx.stroke(); ctx.setLineDash([]);
      /* gap markers */
      ctx.fillStyle = '#2ee6c8';
      [-66, 66].forEach(function (off) {
        var gx = gapX + off;
        var gy = top + trap.y + Math.sin(gx / 95 + tt * trap.speed * 2.2 + trap.phase) * trap.amp;
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(off < 0 ? 0 : Math.PI);
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
        ctx.restore();
      });
    } else if (trap.type === 'orbs') {
      var cy3 = top + trap.y;
      ctx.strokeStyle = 'rgba(46,230,200,0.35)'; ctx.lineWidth = 3; ctx.setLineDash([5, 9]);
      ctx.beginPath(); ctx.arc(trap.x, cy3, trap.R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      for (i = 0; i < trap.n; i++) {
        a = trap.phase + tt * trap.speed + i * (Math.PI * 2 / trap.n);
        var ox = trap.x + Math.cos(a) * trap.R, oy = cy3 + Math.sin(a) * trap.R;
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(a + Math.PI / 4);
        ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 6;
        ctx.strokeRect(-13, -13, 26, 26);
        ctx.fillStyle = '#ff5470';
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#39406e';
      ctx.beginPath(); ctx.arc(trap.x, cy3, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2ee6c8';
      ctx.beginPath(); ctx.arc(trap.x, cy3, 6, 0, Math.PI * 2); ctx.fill();
    } else if (trap.type === 'blink') {
      var ph = blinkPhase(trap, tt);
      var y1 = top + trap.y, y2 = y1 + trap.dir * trap.len;
      /* emitters */
      ctx.fillStyle = '#39406e';
      ctx.fillRect(trap.x - 17, y1 - 13, 34, 26);
      ctx.fillRect(trap.x - 17, y2 - 13, 34, 26);
      ctx.fillStyle = ph === 'on' ? '#ff5470' : (ph === 'warn' ? '#ffb020' : '#5a628f');
      ctx.beginPath(); ctx.arc(trap.x, y1, 6.5, 0, Math.PI * 2); ctx.arc(trap.x, y2, 6.5, 0, Math.PI * 2); ctx.fill();
      if (ph === 'warn') {
        ctx.strokeStyle = 'rgba(255,176,32,0.85)'; ctx.lineWidth = 4; ctx.setLineDash([12, 12]);
        ctx.beginPath(); ctx.moveTo(trap.x, y1); ctx.lineTo(trap.x, y2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ffb020'; ctx.font = '800 24px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', trap.x + 26, (y1 + y2) / 2);
      } else if (ph === 'on') {
        ctx.strokeStyle = 'rgba(255,84,112,0.3)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(trap.x, y1); ctx.lineTo(trap.x, y2); ctx.stroke();
        ctx.strokeStyle = '#ff5470'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(trap.x, y1); ctx.lineTo(trap.x, y2); ctx.stroke();
      }
    } else if (trap.type === 'dots') {
      trap.cols.forEach(function (cx, c) {
        trap.rows.forEach(function (ry, rw) {
          var dr = 21 + Math.sin(tt * trap.speed + (c + rw) * 1.35) * 8;
          ctx.fillStyle = 'rgba(255,107,94,0.3)';
          ctx.beginPath(); ctx.arc(cx, top + ry, dr + 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff6b5e';
          ctx.beginPath(); ctx.arc(cx, top + ry, dr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7a1f16';
          ctx.beginPath(); ctx.arc(cx, top + ry, dr * 0.38, 0, Math.PI * 2); ctx.fill();
        });
      });
    }
  }
  function draw() {
    var pal = PAL[theme()];
    var tt = trapTime * modeCfg().trapSpeed;
    ctx.save();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, VIEW_H);
    var shX = 0, shY = 0;
    if (shake > 0 && !reducedMotion) {
      shX = (Math.random() - 0.5) * shake; shY = (Math.random() - 0.5) * shake;
    }
    ctx.translate(shX, -camY + shY);
    var viewTop = camY - 40, viewBot = camY + VIEW_H + 40;

    /* floor + circuit grid */
    ctx.fillStyle = pal.floor;
    ctx.fillRect(WALL_L, 0, WALL_R - WALL_L, TOTAL_H);
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var gx = WALL_L + 58; gx < WALL_R; gx += 58) { ctx.moveTo(gx, Math.max(0, viewTop)); ctx.lineTo(gx, Math.min(TOTAL_H, viewBot)); }
    for (var gy = Math.floor(viewTop / 58) * 58; gy < viewBot; gy += 58) { ctx.moveTo(WALL_L, gy); ctx.lineTo(WALL_R, gy); }
    ctx.stroke();

    /* room bands, names, gates, blocks */
    for (var r = 1; r <= ROOMS; r++) {
      var top = roomTop(r), bot = roomBottom(r);
      if (bot < viewTop || top > viewBot) continue;
      if (r % 2 === 0) {
        ctx.fillStyle = theme() === 'light' ? 'rgba(106,74,240,0.05)' : 'rgba(124,92,252,0.06)';
        ctx.fillRect(WALL_L, top, WALL_R - WALL_L, ROOM_H);
      }
      ctx.fillStyle = pal.text;
      ctx.font = '700 21px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha = 0.75;
      ctx.fillText(r + ' · ' + ROOM_DEFS[r - 1].name, WALL_L + 16, bot - 18);
      ctx.globalAlpha = 1;
      /* entry gate */
      var saved = checkpoint.room >= r;
      ctx.strokeStyle = saved ? pal.gate : pal.gateDim;
      ctx.lineWidth = saved ? 6 : 4;
      ctx.setLineDash(saved ? [] : [14, 10]);
      ctx.beginPath(); ctx.moveTo(WALL_L, bot); ctx.lineTo(WALL_R, bot); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = saved ? pal.gate : pal.gateDim;
      ctx.font = '800 24px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(saved ? '✓' : '◇', 360, bot - 12);
      /* blocks */
      ROOM_DEFS[r - 1].blocks.forEach(function (b) {
        ctx.fillStyle = pal.block;
        ctx.fillRect(b[0], top + b[1], b[2], b[3]);
        ctx.strokeStyle = pal.blockEdge; ctx.lineWidth = 3;
        ctx.strokeRect(b[0], top + b[1], b[2], b[3]);
      });
      /* traps */
      ROOM_DEFS[r - 1].traps.forEach(function (trap) { drawTrap(trap, top, tt); });
    }

    /* goal: the missing page */
    if (GOAL.y > viewTop - 120 && GOAL.y < viewBot + 120) {
      var pulse = reducedMotion ? 0 : Math.sin(trapTime * 3) * 4;
      ctx.save(); ctx.translate(GOAL.x, GOAL.y);
      ctx.fillStyle = 'rgba(255,228,94,0.22)';
      ctx.beginPath(); ctx.arc(0, 0, 74 + pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, -46); ctx.lineTo(16, -46); ctx.lineTo(34, -28); ctx.lineTo(34, 46); ctx.lineTo(-34, 46);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, -46); ctx.lineTo(16, -28); ctx.lineTo(34, -28); ctx.stroke();
      ctx.strokeStyle = '#8b96c9'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      [-16, 2, 20].forEach(function (ly, i) {
        ctx.beginPath(); ctx.moveTo(-20, ly); ctx.lineTo(i === 2 ? 6 : 20, ly); ctx.stroke();
      });
      drawStar(0, -66 + pulse * 0.4, 13, '#ffe45e');
      ctx.restore();
      ctx.fillStyle = pal.text; ctx.font = '700 20px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('the missing page', GOAL.x, GOAL.y + 86);
    }

    /* pickups */
    PICKUPS.forEach(function (pk) {
      if (collected[pk.id] || pk.y < viewTop || pk.y > viewBot) return;
      var bob = reducedMotion ? 0 : Math.sin(trapTime * 3.2 + pk.x) * 4;
      if (pk.kind === 'star') {
        ctx.fillStyle = 'rgba(255,228,94,0.25)';
        ctx.beginPath(); ctx.arc(pk.x, pk.y + bob, 30, 0, Math.PI * 2); ctx.fill();
        drawStar(pk.x, pk.y + bob, 19, '#ffe45e');
      } else {
        ctx.save(); ctx.translate(pk.x, pk.y + bob); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ffe45e'; ctx.fillRect(-11, -11, 22, 22);
        ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.strokeRect(-11, -11, 22, 22);
        ctx.restore();
      }
    });

    /* walls */
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, Math.max(0, viewTop), WALL_L, Math.min(TOTAL_H, viewBot) - Math.max(0, viewTop));
    ctx.fillRect(WALL_R, Math.max(0, viewTop), W - WALL_R, Math.min(TOTAL_H, viewBot) - Math.max(0, viewTop));
    ctx.strokeStyle = pal.wallEdge; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(WALL_L, Math.max(0, viewTop)); ctx.lineTo(WALL_L, Math.min(TOTAL_H, viewBot));
    ctx.moveTo(WALL_R, Math.max(0, viewTop)); ctx.lineTo(WALL_R, Math.min(TOTAL_H, viewBot));
    ctx.stroke();
    /* wall rivets */
    ctx.fillStyle = pal.wallEdge;
    for (var ry2 = Math.floor(viewTop / 116) * 116 + 40; ry2 < viewBot; ry2 += 116) {
      ctx.beginPath(); ctx.arc(35, ry2, 6, 0, Math.PI * 2); ctx.arc(W - 35, ry2, 6, 0, Math.PI * 2); ctx.fill();
    }

    /* particles + floaters */
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.font = '800 23px system-ui, sans-serif'; ctx.textAlign = 'center';
    floaters.forEach(function (f) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      ctx.fillStyle = '#ffe45e';
      ctx.fillText(f.text, f.x, f.y - f.t * 46);
    });
    ctx.globalAlpha = 1;

    /* player */
    var blinkOff = invuln > 0 && invuln < 1.2 && Math.floor(trapTime * 14) % 2 === 0;
    if (!blinkOff) drawSpider(player.x, player.y, player.face, 1, false);
    if (invuln > 0 && invuln < 1.2) {
      ctx.strokeStyle = 'rgba(46,230,200,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.arc(player.x, player.y, 30, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (dashLeft > 0) {
      ctx.strokeStyle = 'rgba(46,230,200,0.65)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (var ti = 1; ti <= 3; ti++) {
        ctx.beginPath();
        ctx.moveTo(player.x - dashDir.x * ti * 22, player.y - dashDir.y * ti * 22);
        ctx.lineTo(player.x - dashDir.x * (ti * 22 + 16), player.y - dashDir.y * (ti * 22 + 16));
        ctx.stroke();
      }
    }
    ctx.restore();

    /* joystick overlay (screen space) */
    if (joy && state === 'playing') {
      ctx.strokeStyle = 'rgba(174,184,232,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(joy.ax, joy.ay, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(124,92,252,0.85)';
      var jd = Math.hypot(joy.dx, joy.dy), jc = Math.min(jd, 46);
      var jx = jd ? joy.ax + joy.dx / jd * jc : joy.ax;
      var jy = jd ? joy.ay + joy.dy / jd * jc : joy.ay;
      ctx.beginPath(); ctx.arc(jx, jy, 19, 0, Math.PI * 2); ctx.fill();
    }
    if (zapFlash > 0) {
      ctx.fillStyle = 'rgba(255,84,112,' + Math.min(0.4, zapFlash) + ')';
      ctx.fillRect(0, 0, W, VIEW_H);
    }
  }

  /* ---------- input ---------- */
  window.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0 &&
        state === 'playing') e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    if (state === 'playing') {
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
      if (e.code === 'Escape' || e.code === 'KeyP') pauseGame();
    } else if (state === 'paused') {
      if (e.code === 'Escape' || e.code === 'KeyP') resumeGame();
    } else if (state === 'start' && (e.code === 'Enter' || e.code === 'Space')) {
      ensureAudio(); startRun(mode, false);
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; joy = null; if (state === 'playing') pauseGame(); });

  function canvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * W,
      y: (e.clientY - rect.top) / rect.height * VIEW_H
    };
  }
  canvas.addEventListener('pointerdown', function (e) {
    ensureAudio();
    if (state !== 'playing') return;
    var p = canvasPos(e);
    joy = { ax: p.x, ay: p.y, dx: 0, dy: 0, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!joy || e.pointerId !== joy.id) return;
    var p = canvasPos(e);
    joy.dx = p.x - joy.ax; joy.dy = p.y - joy.ay;
  });
  function endJoy(e) { if (joy && e.pointerId === joy.id) joy = null; }
  canvas.addEventListener('pointerup', endJoy);
  canvas.addEventListener('pointercancel', endJoy);
  canvas.addEventListener('dblclick', function () { tryDash(); });

  document.querySelectorAll('.pp-seg [data-mode]').forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.getAttribute('data-mode'); lsSet('mode', mode);
      ensureAudio(); sfx('click'); refreshStart();
    });
  });
  els.btnPlay.addEventListener('click', function () { ensureAudio(); sfx('click'); startRun(mode, false); });
  els.btnContinue.addEventListener('click', function () {
    var run = lsGet('run', null);
    ensureAudio(); sfx('click');
    startRun(run && MODES[run.mode] ? run.mode : mode, true);
  });
  $('btn-pause').addEventListener('click', function () { ensureAudio(); pauseGame(); });
  els.btnSound.addEventListener('click', function () { ensureAudio(); toggleMute(); });
  els.btnDash.addEventListener('click', function () { ensureAudio(); tryDash(); });
  els.ovMain.addEventListener('click', function () {
    ensureAudio();
    if (state === 'paused') resumeGame();
    else if (state === 'won') startRun(mode, false);
  });
  els.ovAlt.addEventListener('click', function () { ensureAudio(); startRun(mode, false); });
  els.ovMenu.addEventListener('click', function () {
    ensureAudio(); sfx('click');
    if (state === 'paused') saveRun();
    showStart();
  });
  window.addEventListener('pewplay-theme', draw);

  /* ---------- main loop ---------- */
  var lastTs = 0, acc = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state === 'playing') {
      acc += dt;
      var guard = 0;
      while (acc >= STEP && guard++ < 40) {
        step(STEP); acc -= STEP;
        if (state !== 'playing') { acc = 0; break; }
      }
    } else if (state === 'start') {
      trapTime += dt * 0.6;               // gentle idle motion behind start art
      camY = clampCam(TOTAL_H - VIEW_H - 500 + Math.sin(trapTime * 0.14) * 420);
      player.x = 360 + Math.sin(trapTime * 0.5) * 90;
      player.y = camY + VIEW_H * 0.62;
      player.face = -Math.PI / 2 + Math.cos(trapTime * 0.5) * 0.5;
      player.legPhase += dt * 9;
    }
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) els.banner.classList.add('hidden');
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
    if (zapFlash > 0) zapFlash = Math.max(0, zapFlash - dt);
    particles = particles.filter(function (p) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      return p.t < p.life;
    });
    floaters = floaters.filter(function (f) { f.t += dt; return f.t < 1.1; });
    if (state === 'playing') updateHud();
    draw();
  }

  /* ---------- screenshot arrange + test hooks ---------- */
  function arrange(arrMode, arrRoom) {
    startRun(MODES[arrMode] ? arrMode : 'classic', false);
    var r = Math.max(1, Math.min(ROOMS, arrRoom || 5));
    checkpoint = { x: 360, y: gateY(r) - 52, room: r };
    room = r;
    player.x = 300; player.y = roomTop(r) + ROOM_H * 0.62;
    player.face = -Math.PI / 2;
    score = 850; zaps = 2; elapsed = 96; trapTime = 7.3;
    PICKUPS.forEach(function (pk) { if (pk.room < r) collected[pk.id] = true; });
    invuln = 30;
    camY = clampCam(player.y - VIEW_H * 0.58);
    log('Room ' + r + ' of 12 — ' + ROOM_DEFS[r - 1].name + '.');
    banner('Room ' + r + ' — ' + ROOM_DEFS[r - 1].name);
    updateHud(); draw();
  }
  window.WebCrawler = {
    arrange: arrange,
    debug: {
      state: function () {
        return {
          state: state, mode: mode, room: room, score: score, zaps: zaps,
          elapsed: elapsed, trapTime: trapTime,
          x: player.x, y: player.y, checkpointRoom: checkpoint.room,
          shards: shardCount(), totalShards: TOTAL_SHARDS,
          dashCd: dashCd, invuln: invuln
        };
      },
      hazardAt: hazardAt,
      blockedAt: blockedAt,
      rooms: ROOM_DEFS.map(function (d, i) {
        return { n: i + 1, name: d.name, top: roomTop(i + 1), bottom: roomBottom(i + 1), gate: gateY(i + 1) };
      }),
      goal: GOAL, start: START_POS, totalH: TOTAL_H,
      teleport: function (x, y) { player.x = x; player.y = y; camY = clampCam(y - VIEW_H * 0.58); },
      setInvuln: function (s) { invuln = s; },
      dash: tryDash,
      start: function (m) { startRun(m || mode, false); }
    }
  };

  paintSoundBtn();
  showStart();
  requestAnimationFrame(frame);
})();
