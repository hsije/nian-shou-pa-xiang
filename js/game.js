/* 年兽怕响 · 核心玩法：点燃→引信→连爆→连击倍率→响力；5 关、升级、4 个激励点、复活、海报与存档 */
(function () {
  'use strict';

  var CFG = window.NSP_CONFIG;
  var DATA = window.NSP_DATA;
  var T = DATA.TUNING, LEVELS = DATA.LEVELS, UPGRADES = DATA.UPGRADES;
  var Art, UI, Storage, Audio;

  function fmt(n) { n = Math.round(Number(n) || 0); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function wallNow() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); }
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
    var t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  var canvas = null;
  var ROTS = [-0.22, 0.18, -0.12, 0.2, -0.18, 0.1];
  var nextEntId = 1;

  var G = {
    state: 'boot',
    save: null,
    selected: 1,
    level: null,
    result: null,
    score: 0,
    target: 0,
    timeLeft: 0,
    totalTime: 0,
    combo: 0,
    comboTier: 1,
    comboDeadline: 0,
    maxCombo: 0,
    maxTier: 1,
    boostRemain: 0,
    clock: 0,
    timeScale: 1,
    adPaused: false,
    crackers: [],
    slotEnt: [],
    respawns: [],
    events: [],
    nextGoldenAt: 0,
    goldenEnt: null,
    explosionsSinceGolden: 0,
    goldensSpawned: 0,
    goldensExploded: 0,
    explosions: 0,
    used: { revive: false, boost: false, incense: false, triple: false },
    beastScaredUntil: 0,
    lastTickSec: -1,
    finaleAt: 0,
    passShown: false,
    pointer: { id: null, down: false, x: 0, y: 0 },
    runStartAt: 0,
    _advancing: false
  };

  // ---------------- 数值工具 ----------------
  function lvlOf(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
    return null;
  }
  function upg(id) { return (G.save && G.save.upgrades && G.save.upgrades[id]) || 0; }
  function levelDuration() { return T.TIME.duration + upg('clock') * T.TIME.clockStep; }
  function baseScore() { return T.SCORE.base + T.SCORE.powerStep * upg('power'); }
  function powerRadius() { return T.CHAIN.radius + T.CHAIN.radiusStep * upg('power'); }
  function comboWindow() { return T.COMBO.window + T.COMBO.windowStep * upg('combo'); }
  function boostMul() { return G.boostRemain > 0 ? T.BOOST.mult : 1; }
  function tierFor(combo) {
    var tiers = T.SCORE.tiers;
    for (var i = tiers.length - 1; i >= 0; i--) if (combo >= tiers[i]) return i + 1;
    return 1;
  }
  function persist() {
    try { Storage.save(G.save); } catch (e) { /* 存档异常不影响游戏 */ }
  }
  function isLevelUnlocked(id) {
    return id >= 1 && id <= CFG.build.levelsOpen && id <= (G.save.unlocked || 1);
  }

  // ---------------- 初始化 ----------------
  function init() {
    Art = window.NSP.Art; UI = window.NSP.UI; Storage = window.NSP.Storage; Audio = window.NSP.Audio;
    canvas = document.getElementById('scene');
    G.save = Storage.load();
    G.selected = clamp(G.save.unlocked || 1, 1, CFG.build.levelsOpen);
    G.level = lvlOf(G.selected) || LEVELS[0];
    Audio.setMuted(!G.save.sound);
    Audio.setMusicWanted(true);

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (G.state === 'playing' && !G.adPaused) { e.preventDefault(); pause(); }
        else if (G.state === 'paused') { e.preventDefault(); resume(); }
      }
    });
    Art.setCrackers(G.crackers);
  }

  function boot() {
    setupReady(clamp(G.save.unlocked || 1, 1, CFG.build.levelsOpen));
  }

  // ---------------- 场景：首屏/选关 ----------------
  function setupReady(levelId) {
    var lv = lvlOf(levelId) || LEVELS[0];
    if (!isLevelUnlocked(lv.id)) lv = lvlOf(clamp(G.save.unlocked || 1, 1, CFG.build.levelsOpen)) || LEVELS[0];
    G.selected = lv.id;
    G.level = lv;
    G.state = 'ready';
    G.result = null;
    G.score = 0; G.target = lv.target;
    G.totalTime = levelDuration(); G.timeLeft = G.totalTime;
    G.combo = 0; G.comboTier = 1; G.maxCombo = 0; G.maxTier = 1; G.boostRemain = 0;
    G.used = { revive: false, boost: false, incense: false, triple: false };
    G.adPaused = false;
    G.clock = 0; G.events = []; G.respawns = [];
    G.finaleAt = 0; G.passShown = false;
    Art.setTheme(lv.theme);
    Art.resetLevel();
    Art.view.state = 'ready';
    Art.view.progress = 0;
    Art.setBeastMode('idle');
    buildIdleCrackers();
    Audio.setMusicPaused(false);
    UI.gotoReady();
  }

  function buildIdleCrackers() {
    G.crackers.length = 0;
    G.slotEnt = [];
    G.goldenEnt = null;
    G.respawns = [];
    G.events = [];
    var slots = T.SLOTS.normalOrder.slice(0, T.CRACKER.normalCount);
    for (var i = 0; i < slots.length; i++) spawnNormal(i, 0, true);
  }

  function makeCracker(kind, slot, x, y, spawnWall, rot) {
    return {
      id: nextEntId++, kind: kind, slot: slot, x: x, y: y,
      state: 'idle', lit: false, fuseEnd: 0, litAt: 0, chained: false,
      spawnWall: spawnWall, phase: rand(0, 6.28), rot: rot, sparkAcc: 0,
      despawnAt: 0
    };
  }
  function spawnNormal(slot, delayMs, immediate) {
    if (G.slotEnt[slot]) return G.slotEnt[slot];
    var s = T.SLOTS.normals[slot];
    if (!s) return null;
    var ent = makeCracker('normal', slot, s.x, s.y, immediate ? wallNow() - 3000 : wallNow() + (delayMs || 0), ROTS[slot] || 0);
    G.slotEnt[slot] = ent;
    G.crackers.push(ent);
    return ent;
  }
  function spawnGolden() {
    if (G.goldenEnt || G.state !== 'playing') return null;
    var p = T.SLOTS.golden;
    var ent = makeCracker('golden', -1, p.x, p.y, wallNow(), 0);
    ent.despawnAt = G.clock + T.GOLDEN.life;
    G.goldenEnt = ent;
    G.crackers.push(ent);
    G.goldensSpawned++;
    G.explosionsSinceGolden = 0;
    G.nextGoldenAt = G.clock + rand(T.GOLDEN.intervalMin, T.GOLDEN.intervalMax);
    Art.addFloat(p.x, p.y - 88, '万响炮！', { color: '#ffe08a', size: 40, life: 1.1, big: true, stroke: 'rgba(96,26,10,0.92)' });
    if (!G.save.seenGoldenTip) {
      G.save.seenGoldenTip = true; persist();
      UI.toast('金色万响炮出现！点燃它，响力炸裂', 'gold');
    }
    return ent;
  }
  function maybeSpawnGolden() {
    if (G.state !== 'playing' || G.goldenEnt) return;
    if (G.clock < T.GOLDEN.firstAt) return;
    if (G.clock >= G.nextGoldenAt || G.explosionsSinceGolden >= T.GOLDEN.afterExplosions) spawnGolden();
  }

  // ---------------- 开局 ----------------
  function startLevel(levelId) {
    var lv = lvlOf(levelId);
    if (!lv || !isLevelUnlocked(lv.id)) return false;
    G.selected = lv.id;
    G.level = lv;
    G.state = 'playing';
    G.result = null;
    G.target = lv.target;
    G.score = 0;
    G.combo = 0; G.comboTier = 1; G.comboDeadline = 0; G.maxCombo = 0; G.maxTier = 1;
    G.boostRemain = 0;
    G.used = { revive: false, boost: false, incense: false, triple: false };
    G.adPaused = false;
    G.totalTime = levelDuration();
    G.timeLeft = G.totalTime;
    G.clock = 0;
    G.events = []; G.respawns = [];
    G.nextGoldenAt = T.GOLDEN.firstAt;
    G.goldenEnt = null;
    G.explosionsSinceGolden = 0; G.goldensSpawned = 0; G.goldensExploded = 0; G.explosions = 0;
    G.finaleAt = 0; G.passShown = false;
    G.beastScaredUntil = 0; G.lastTickSec = -1;
    G.pointer.down = false; G.pointer.id = null;
    G.runStartAt = wallNow();

    Art.setTheme(lv.theme);
    Art.resetLevel();
    Art.view.state = 'playing';
    Art.view.progress = 0;
    Art.setBeastMode('idle');

    G.crackers.length = 0;
    G.slotEnt = [];
    G.goldenEnt = null;
    var slots = T.SLOTS.normalOrder.slice(0, T.CRACKER.normalCount);
    for (var i = 0; i < slots.length; i++) spawnNormal(i, i * 42, false);

    G.save.stats.runs++;
    var nowMs = Date.now();
    if (!G.save.stats.firstAt) G.save.stats.firstAt = nowMs;
    G.save.stats.lastAt = nowMs;
    persist();

    Audio.setMusicPaused(false);
    UI.gotoPlaying();
    return true;
  }

  function restartLevel() {
    if (!G.level) return;
    startLevel(G.level.id);
  }
  function nextLevel() {
    if (G.state !== 'pass' || !G.result) return;
    var nextId = G.result.levelId + 1;
    if (isLevelUnlocked(nextId)) startLevel(nextId);
    else goHome(G.save.unlocked);
  }
  function goHome(levelId) {
    var id = levelId || clamp(G.save.unlocked || 1, 1, CFG.build.levelsOpen);
    Audio.setMusicPaused(false);
    setupReady(id);
  }
  function selectLevel(id) {
    if (G.state !== 'ready') return false;
    if (!isLevelUnlocked(id)) return false;
    setupReady(id);
    return true;
  }
  function pause() {
    if (G.state !== 'playing' || G.adPaused) return;
    G.state = 'paused';
    G.pointer.down = false; G.pointer.id = null;
    Audio.setMusicPaused(true);
    UI.gotoPause();
  }
  function resume() {
    if (G.state !== 'paused') return;
    G.state = 'playing';
    Audio.setMusicPaused(false);
    UI.gotoPlaying();
  }
  function onHidden() {
    if (document.hidden && G.state === 'playing' && !G.adPaused) pause();
  }

  // ---------------- 点燃 / 连锁 / 爆炸 ----------------
  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    Audio.unlock();
    Audio.setMusicWanted(true);
    if (G.state === 'ready') {
      // 首屏：任何位置的第一下都直接点燃最近爆竹并开始计时
      if (!startLevel(G.selected)) return;
      e.preventDefault();
      G.pointer.down = true; G.pointer.id = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      var p0 = Art.toWorld(e.clientX, e.clientY);
      G.pointer.x = p0.x; G.pointer.y = p0.y;
      var t = pickAt(p0.x, p0.y, true);
      if (t) ignite(t, 'tap');
      return;
    }
    if (G.state === 'finale') {
      e.preventDefault();
      if (!G.passShown) showPassNow();
      return;
    }
    if (G.state !== 'playing' || G.adPaused) return;
    e.preventDefault();
    G.pointer.down = true; G.pointer.id = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    var p = Art.toWorld(e.clientX, e.clientY);
    G.pointer.x = p.x; G.pointer.y = p.y;
    var hit = pickAt(p.x, p.y, false);
    if (hit) ignite(hit, 'tap');
  }

  function onPointerMove(e) {
    if (!G.pointer.down || e.pointerId !== G.pointer.id) return;
    if (G.state !== 'playing' || G.adPaused) return;
    e.preventDefault();
    var p = Art.toWorld(e.clientX, e.clientY);
    var x1 = G.pointer.x, y1 = G.pointer.y;
    G.pointer.x = p.x; G.pointer.y = p.y;
    var list = G.crackers.slice();
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.state !== 'idle' || c.lit) continue;
      var r = (c.kind === 'golden' ? T.CRACKER.goldenHitRadius : T.CRACKER.hitRadius) + 10;
      if (segDist(c.x, c.y, x1, y1, p.x, p.y) <= r) ignite(c, 'drag');
    }
  }
  function endPointer(e) {
    if (G.pointer.id == null || e.pointerId !== G.pointer.id) return;
    G.pointer.down = false;
    var id = G.pointer.id;
    G.pointer.id = null;
    try { canvas.releasePointerCapture(id); } catch (err) { /* ignore */ }
  }

  function pickAt(x, y, first) {
    var near = null, bd = Infinity, nearIn = null, bdin = Infinity;
    for (var i = 0; i < G.crackers.length; i++) {
      var e = G.crackers[i];
      if (e.state !== 'idle' || e.lit) continue;
      if (e.kind === 'golden' && e.despawnAt && G.clock >= e.despawnAt) continue;
      var d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; near = e; }
      var r = e.kind === 'golden' ? T.CRACKER.goldenHitRadius : T.CRACKER.hitRadius;
      if (d <= r && d < bdin) { bdin = d; nearIn = e; }
    }
    if (nearIn) return nearIn;
    if (!near) return null;
    if (first || bd <= T.CRACKER.tapReach) return near;
    return null;
  }

  function ignite(ent, source) {
    if (G.state !== 'playing' || !ent || ent.lit || ent.state !== 'idle') return false;
    if (ent.kind === 'golden' && ent.despawnAt && G.clock >= ent.despawnAt) return false;
    ent.lit = true;
    ent.state = 'lit';
    ent.litAt = G.clock;
    ent.chained = source === 'chain';
    var fuse;
    if (source === 'chain') fuse = ent.kind === 'golden' ? T.FUSE.golden * 0.55 : T.FUSE.chain;
    else fuse = ent.kind === 'golden' ? T.FUSE.golden : rand(T.FUSE.min, T.FUSE.max);
    ent.fuseEnd = G.clock + fuse;
    if (source !== 'chain') {
      Audio.sfx('fuse');
      var tip = Art.fusePoint(ent);
      Art.fuseSpark(tip.x, tip.y);
    }
    return true;
  }

  function chainFrom(x, y, radius) {
    var list = G.crackers.slice();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.state !== 'idle' || e.lit) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius) ignite(e, 'chain');
    }
  }

  function removeCracker(ent) {
    var idx = G.crackers.indexOf(ent);
    if (idx >= 0) G.crackers.splice(idx, 1);
    if (ent.kind === 'golden') { if (G.goldenEnt === ent) G.goldenEnt = null; }
    else if (G.slotEnt[ent.slot] === ent) G.slotEnt[ent.slot] = null;
  }

  function explode(ent) {
    removeCracker(ent);
    if (ent.kind === 'golden') {
      if (G.goldenEnt === ent) G.goldenEnt = null;
    } else {
      G.respawns.push({ at: G.clock + rand(T.CRACKER.respawnMin, T.CRACKER.respawnMax), slot: ent.slot });
    }
    G.explosions++;

    if (ent.kind === 'golden') {
      G.goldensExploded++;
      var x = ent.x, y = ent.y;
      Art.goldenExplosion(x, y);
      Art.shake(22); Art.flash(0.2, '255,226,160');
      Audio.sfx('golden');
      Audio.sfx('popGolden', { combo: G.combo + 1 });
      Art.setBeastMode('scared');
      G.beastScaredUntil = G.clock + 0.95;
      // 第一发计分
      scoreBurst(x, y - 10, { golden: true, banner: true });
      // 其余连发（每 0.07s 一发，每发单独计连击）
      var total = T.GOLDEN.bursts;
      for (var b = 1; b < total; b++) {
        (function (bi) {
          G.events.push({
            at: G.clock + bi * T.GOLDEN.burstGap,
            fn: function () {
              if (G.state !== 'playing') return;
              var bx = x + rand(-84, 84), by = y + rand(-78, 34);
              scoreBurst(bx, by, { golden: true });
              if (G.state !== 'playing') return;
              Audio.sfx('popGolden', { combo: G.combo });
              Art.burst(bx, by, { golden: true, lite: true, shake: false, flash: false, coins: bi === total - 1 ? 5 : 0 });
              Art.shake(4);
              Art.flash(0.03, '255,226,160');
            }
          });
        })(b);
      }
      chainFrom(x, y, T.GOLDEN.chainRadius);
      return;
    }

    // 普通爆竹
    scoreBurst(ent.x, ent.y, {});
    if (G.state !== 'playing') return;
    Audio.sfx('pop', { combo: G.combo });
    Art.burst(ent.x, ent.y, {});
    chainFrom(ent.x, ent.y, powerRadius());
  }

  // 计分：单枚基础响力 × 连击倍率 ×（神装 ×2）
  function scoreBurst(x, y, opts) {
    opts = opts || {};
    var prevTier = G.comboTier;
    G.combo += 1;
    G.comboDeadline = G.clock + comboWindow();
    G.comboTier = tierFor(G.combo);
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    if (G.comboTier > G.maxTier) G.maxTier = G.comboTier;

    var base = baseScore();
    var mul = boostMul();
    var pts = Math.round(base * G.comboTier * mul);
    G.score += pts;

    var fx = clamp(x, 86, 664);
    if (G.comboTier > prevTier) {
      Art.addFloat(fx, y - 76, '连击 ×' + G.comboTier + ' 倍率！', { color: '#ffe9a0', size: 38, life: 1.05, stroke: 'rgba(100,26,10,0.92)', big: true });
    }
    Art.addFloat(fx + rand(-16, 16), y - 38, '+' + pts, {
      color: G.comboTier >= 4 ? '#ffe9a0' : (G.comboTier === 3 ? '#ffecb8' : '#fff8e6'),
      size: G.combo >= 8 ? 42 : 34, life: 0.95
    });
    if (opts.banner) Art.addFloat(fx, y - 112, '万响齐发！', { color: '#ffd77a', size: 44, life: 1.25, stroke: 'rgba(96,26,10,0.95)', big: true });
    if (G.combo === T.SCORE.tiers[4]) Art.addFloat(fx + rand(-20, 20), y - 142, '五倍满连！', { color: '#fff1b8', size: 44, life: 1.3, stroke: 'rgba(100,20,12,0.95)', big: true });

    if (G.score >= G.target && G.state === 'playing') onPass();
  }

  function onPass() {
    if (G.state !== 'playing') return;
    G.state = 'finale';
    G.finaleAt = wallNow();
    G.passShown = false;
    G.pointer.down = false; G.pointer.id = null;
    G.combo = 0; G.comboTier = 1;
    Art.view.progress = 1;
    Art.setBeastMode('flee');
    Audio.sfx('pass');
    var remain = Math.max(0, G.timeLeft);
    Art.startFinale('提前过关 · 香火还剩 ' + remain.toFixed(1) + ' 秒');
  }

  function showPassNow() {
    if (G.state !== 'finale' && G.state !== 'pass') return;
    if (G.passShown) return;
    G.passShown = true;
    var lv = G.level;
    var finalScore = Math.round(G.score);
    var save = G.save;
    // 存档结算
    save.passed[lv.id] = true;
    if (finalScore > (save.best[lv.id] || 0)) save.best[lv.id] = finalScore;
    save.unlocked = Math.max(save.unlocked || 1, Math.min(lv.id + 1, CFG.build.levelsOpen));
    save.stats.passes++;
    save.stats.bestCombo = Math.max(save.stats.bestCombo, G.maxCombo);
    save.stats.bestScore = Math.max(save.stats.bestScore, finalScore);
    save.stats.totalScore += finalScore;
    save.stats.totalGoldens += G.goldensExploded;
    var baseCoins = Math.floor(finalScore / T.COINS.perScore) + lv.passBonus;
    save.coins += baseCoins;
    save.stats.totalCoins += baseCoins;
    save.stats.lastAt = Date.now();
    persist();

    G.result = {
      levelId: lv.id, levelName: lv.name, levelTag: lv.tag, target: lv.target,
      score: finalScore, maxCombo: G.maxCombo, maxTier: G.maxTier, goldens: G.goldensExploded,
      beasts: Storage.countPassed(save), passBonus: lv.passBonus, coinsBase: baseCoins, coins: baseCoins,
      triple: false, timeLeft: Math.max(0, G.timeLeft), totalTime: G.totalTime,
      elapsed: Math.max(0, G.totalTime - Math.max(0, G.timeLeft)), passLine: lv.passLine,
      mode: CFG.build.mode
    };
    G.state = 'pass';
    G.used.triple = false;
    Art.view.progress = 1;
    Art.stopFinale();
    Art.setBeastMode('gone');
    UI.showPass();
  }

  function fail() {
    if (G.state !== 'playing') return;
    G.timeLeft = 0;
    G.state = 'fail';
    G.combo = 0; G.comboTier = 1;
    G.pointer.down = false; G.pointer.id = null;
    Art.view.progress = 1;
    Art.setBeastMode('roar');
    Art.shake(18); Art.flash(0.24, '255,120,96');
    Audio.sfx('fail');
    G.save.stats.fails++;
    G.save.stats.lastAt = Date.now();
    persist();
    G.result = {
      levelId: G.level.id, levelName: G.level.name, score: Math.round(G.score), target: G.level.target,
      diff: Math.max(0, G.level.target - Math.round(G.score)), reviveUsed: G.used.revive
    };
    UI.showFail();
  }

  // ---------------- 激励视频点 ----------------
  function useBoost() {
    if (G.state !== 'playing' || G.adPaused || G.used.boost || G.boostRemain > 0 || !CFG.build.adsEnabled) return;
    G.adPaused = true;
    window.AdBridge.showRewarded(T.BOOST.slot, {
      onSuccess: function () {
        G.adPaused = false;
        if (G.state !== 'playing') { UI.syncHud(); return; }
        G.used.boost = true;
        G.boostRemain = T.BOOST.seconds;
        G.save.stats.boosts++; G.save.stats.adViews++; persist();
        Audio.sfx('boost');
        Art.flash(0.13, '255,226,170');
        Art.addFloat(375, 760, '神装开局！前 10 秒响力 ×2', { color: '#ffe9a0', size: 40, life: 1.35, stroke: 'rgba(80,22,10,0.92)', big: true });
        UI.toast('神装到身！前 10 秒响力 ×2', 'gold');
        UI.syncHud();
      },
      onCancel: function () {
        G.adPaused = false;
        UI.toast('广告未看完，神装没有开启');
        UI.syncHud();
      }
    });
  }

  function useIncense() {
    if (G.state !== 'playing' || G.adPaused || G.used.incense || !CFG.build.adsEnabled) return;
    G.adPaused = true;
    window.AdBridge.showRewarded(T.INCENSE.slot, {
      onSuccess: function () {
        G.adPaused = false;
        if (G.state !== 'playing') { UI.syncHud(); return; }
        G.used.incense = true;
        G.timeLeft += T.INCENSE.seconds;
        G.totalTime += T.INCENSE.seconds;
        G.save.stats.incenses++; G.save.stats.adViews++; persist();
        Audio.sfx('incense');
        Art.flash(0.1, '255,226,170');
        Art.addFloat(375, 760, '续炷香 +8 秒！', { color: '#ffe9a0', size: 42, life: 1.3, stroke: 'rgba(80,22,10,0.92)', big: true });
        UI.toast('续炷香 +8 秒，年兽又被逼退一步', 'gold');
        UI.syncHud();
      },
      onCancel: function () {
        G.adPaused = false;
        UI.toast('广告未看完，香火没续上');
        UI.syncHud();
      }
    });
  }

  function useTriple() {
    if (G.state !== 'pass' || !G.result || G.used.triple || !CFG.build.adsEnabled) return;
    var r = G.result;
    window.AdBridge.showRewarded(T.TRIPLE.slot, {
      onSuccess: function () {
        if (G.state !== 'pass' || !G.result || G.used.triple) return;
        G.used.triple = true;
        var extra = r.coinsBase * (T.TRIPLE.mult - 1);
        G.save.coins += extra;
        G.save.stats.triples++; G.save.stats.adViews++; G.save.stats.totalCoins += extra;
        r.coins = r.coinsBase * T.TRIPLE.mult;
        r.triple = true;
        persist();
        Audio.sfx('triple');
        UI.markTriple(r);
        UI.updateTop();
        UI.toast('金币 ×3！+' + fmt(extra) + ' 铜钱到账', 'gold');
      },
      onCancel: function () {
        UI.toast('广告未看完，金币保持原样');
      }
    });
  }

  function revive() {
    if (G.state !== 'fail' || !CFG.build.adsEnabled || G.used.revive) return;
    window.AdBridge.showRewarded(T.REVIVE.slot, {
      onSuccess: function () {
        if (G.state !== 'fail') return;
        G.used.revive = true;
        G.save.stats.revives++; G.save.stats.adViews++; persist();
        G.timeLeft = T.REVIVE.seconds;
        G.totalTime += T.REVIVE.seconds;
        G.score += T.REVIVE.score;
        G.combo = 0; G.comboTier = 1; G.comboDeadline = 0;
        G.lastTickSec = -1;
        G.result = null;
        G.state = 'playing';
        G.adPaused = false;
        G.beastScaredUntil = G.clock + 1.0;
        Art.view.state = 'playing';
        Art.view.progress = clamp(1 - G.timeLeft / G.totalTime, 0, 1);
        Art.setBeastMode('scared');
        Art.addFloat(375, 720, '+300 响力 · 续命成功！', { color: '#ffe9a0', size: 46, life: 1.5, stroke: 'rgba(80,22,10,0.92)', big: true });
        Art.flash(0.15, '255,226,170');
        Art.shake(16);
        Audio.sfx('revive');
        UI.gotoPlaying();
        UI.toast('万响鞭炮炸响！年兽被吓退，再战 10 秒！', 'gold');
        UI.syncHud();
      },
      onCancel: function () {
        UI.toast('广告未看完，年兽还在门口…');
        if (G.state === 'fail') UI.showFail();
      }
    });
  }

  // ---------------- 香火铺 / 声音 / 海报 ----------------
  function buyUpgrade(id) {
    var u = null;
    for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) u = UPGRADES[i];
    if (!u) return { ok: false, reason: 'unknown' };
    var lvl = upg(id);
    if (lvl >= u.max) return { ok: false, reason: 'max' };
    var cost = u.costs[lvl];
    if (G.save.coins < cost) return { ok: false, reason: 'poor' };
    G.save.coins -= cost;
    G.save.upgrades[id] = lvl + 1;
    persist();
    Audio.sfx('upgrade');
    return { ok: true, lvl: lvl + 1, cost: cost, name: u.name };
  }

  function toggleSound() {
    G.save.sound = !G.save.sound;
    persist();
    Audio.setMuted(!G.save.sound);
    if (G.save.sound) { Audio.unlock(); Audio.sfx('click'); }
    UI.setSoundUI(G.save.sound);
    UI.toast(G.save.sound ? '声音已开启' : '已静音，专注放炮');
  }

  function recordPoster() {
    G.save.stats.posters++;
    persist();
  }

  // ---------------- 主循环 ----------------
  function tick(now, dt) {
    if (G.state === 'finale') {
      Art.view.progress = 1;
      if (!G.passShown && G.finaleAt && now - G.finaleAt >= 2600) showPassNow();
      UI.syncHud();
      return;
    }
    if (G.state === 'playing' && !G.adPaused) {
      var gdt = Math.min(dt, 0.05) * G.timeScale;
      stepPlaying(gdt);
    }
    UI.syncHud();
  }

  function stepPlaying(gdt) {
    G.clock += gdt;
    G.timeLeft -= gdt;
    if (G.boostRemain > 0) {
      G.boostRemain = Math.max(0, G.boostRemain - gdt);
      if (G.boostRemain === 0) {
        UI.toast('神装时间到，继续连击！');
        Audio.sfx('toast');
      }
    }
    if (G.combo > 0 && G.clock > G.comboDeadline) { G.combo = 0; G.comboTier = 1; }
    if (G.beastScaredUntil && G.clock > G.beastScaredUntil) { G.beastScaredUntil = 0; Art.setBeastMode('idle'); }
    Art.view.progress = clamp(1 - G.timeLeft / G.totalTime, 0, 1);

    // 定时事件（万响炮连发）
    if (G.events.length) {
      for (var ei = G.events.length - 1; ei >= 0; ei--) {
        if (G.clock >= G.events[ei].at) {
          var ev = G.events[ei];
          G.events.splice(ei, 1);
          if (typeof ev.fn === 'function') ev.fn();
          if (G.state !== 'playing') return;
        }
      }
    }

    maybeSpawnGolden();

    // 引爆 & 万响炮飞走
    var list = G.crackers.slice();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (G.state !== 'playing') return;
      if (e.state === 'lit') {
        e.sparkAcc = (e.sparkAcc || 0) + gdt;
        while (e.sparkAcc >= 0.034) {
          e.sparkAcc -= 0.034;
          var tip = Art.fusePoint(e);
          Art.fuseSpark(tip.x, tip.y);
        }
        if (G.clock >= e.fuseEnd) explode(e);
      } else if (e.kind === 'golden' && e.state === 'idle' && e.despawnAt && G.clock >= e.despawnAt) {
        removeCracker(e);
        G.goldenEnt = null;
        G.explosionsSinceGolden = 0;
        Audio.sfx('toast');
        Art.addFloat(e.x, e.y - 60, '万响炮飞走了…', { color: '#ffe2b8', size: 28, life: 1.05 });
        UI.toast('手慢了！万响炮飞走了，下一发马上来');
      }
    }
    if (G.state !== 'playing') return;

    // 补新爆竹
    for (var ri = G.respawns.length - 1; ri >= 0; ri--) {
      if (G.clock >= G.respawns[ri].at) {
        var slot = G.respawns[ri].slot;
        G.respawns.splice(ri, 1);
        if (!G.slotEnt[slot]) spawnNormal(slot, 0, false);
      }
    }

    // 最后 5 秒滴答提示
    var sec = Math.ceil(G.timeLeft);
    if (sec !== G.lastTickSec) {
      G.lastTickSec = sec;
      if (sec <= 5 && sec > 0) Audio.sfx('tick');
    }
    if (G.timeLeft <= 0) {
      fail();
    }
  }

  // ---------------- 调试 / QA 接口（不影响正常玩法） ----------------
  var debug = {
    getState: function () {
      var idle = G.crackers.filter(function (c) { return c.state === 'idle'; }).map(function (c) {
        var pt = Art.toClient(c.x, c.y);
        return { id: c.id, kind: c.kind, x: Math.round(c.x), y: Math.round(c.y), clientX: Math.round(pt.x * 10) / 10, clientY: Math.round(pt.y * 10) / 10, lit: c.lit, state: c.state };
      });
      return {
        state: G.state, mode: CFG.build.mode, adsEnabled: CFG.build.adsEnabled, levelsOpen: CFG.build.levelsOpen,
        levelId: G.level ? G.level.id : null, levelName: G.level ? G.level.name : null, target: G.target,
        score: Math.round(G.score), timeLeft: Math.round(G.timeLeft * 100) / 100, totalTime: G.totalTime,
        combo: G.combo, comboTier: G.comboTier, maxCombo: G.maxCombo, maxTier: G.maxTier,
        boostRemain: Math.round(G.boostRemain * 100) / 100, used: JSON.parse(JSON.stringify(G.used)),
        goldensSpawned: G.goldensSpawned, goldensExploded: G.goldensExploded, explosions: G.explosions,
        coins: G.save.coins, upgrades: JSON.parse(JSON.stringify(G.save.upgrades)), unlocked: G.save.unlocked,
        passed: JSON.parse(JSON.stringify(G.save.passed)), best: JSON.parse(JSON.stringify(G.save.best)),
        selected: G.selected, result: G.result ? JSON.parse(JSON.stringify(G.result)) : null,
        timeScale: G.timeScale, adPaused: G.adPaused, idleCrackers: idle, idleCount: idle.length,
        audio: Audio.debugInfo(), ads: (window.AdBridge && window.AdBridge.debugInfo) ? window.AdBridge.debugInfo() : null,
        ui: UI.debugInfo()
      };
    },
    getSave: function () { return JSON.parse(JSON.stringify(G.save)); },
    getCrackers: function () {
      return G.crackers.map(function (c) {
        var pt = Art.toClient(c.x, c.y);
        return { id: c.id, kind: c.kind, x: c.x, y: c.y, clientX: pt.x, clientY: pt.y, state: c.state, lit: c.lit, slot: c.slot };
      });
    },
    igniteNearest: function (x, y) {
      if (G.state === 'ready') { if (!startLevel(G.selected)) return false; }
      if (G.state !== 'playing') return false;
      var t = pickAt(x == null ? 375 : x, y == null ? 980 : y, true);
      if (!t) return false;
      return ignite(t, 'debug');
    },
    igniteGolden: function () {
      if (G.state !== 'playing' || !G.goldenEnt) return false;
      return ignite(G.goldenEnt, 'debug');
    },
    startLevel: function (id) { return startLevel(id || G.selected); },
    setTimeLeft: function (t) { if (G.state === 'playing') G.timeLeft = Math.max(0, Number(t) || 0); },
    forceFail: function () { if (G.state === 'playing') G.timeLeft = 0.01; },
    setTimeScale: function (x) { G.timeScale = clamp(Number(x) || 1, 0.1, 25); return G.timeScale; },
    addCoins: function (n) { G.save.coins = Math.max(0, G.save.coins + Math.round(Number(n) || 0)); persist(); UI.updateTop(); if (G.state === 'ready') UI.renderReady(); return G.save.coins; },
    nextLevel: nextLevel, restartLevel: restartLevel, goHome: goHome, pause: pause, resume: resume
  };

  var Game = {
    init: init, boot: boot, tick: tick,
    startLevel: startLevel, restartLevel: restartLevel, nextLevel: nextLevel, goHome: goHome,
    selectLevel: selectLevel, pause: pause, resume: resume, onHidden: onHidden, toggleSound: toggleSound,
    buyUpgrade: buyUpgrade, useBoost: useBoost, useIncense: useIncense, useTriple: useTriple, revive: revive,
    recordPoster: recordPoster,
    debug: debug,
    // 供 UI 读取的状态引用
    get save() { return G.save; },
    get state() { return G.state; },
    get level() { return G.level; },
    get selected() { return G.selected; },
    get score() { return G.score; },
    get target() { return G.target; },
    get timeLeft() { return G.timeLeft; },
    get totalTime() { return G.totalTime; },
    get combo() { return G.combo; },
    get comboTier() { return G.comboTier; },
    get maxCombo() { return G.maxCombo; },
    get maxTier() { return G.maxTier; },
    get boostRemain() { return G.boostRemain; },
    get used() { return G.used; },
    get result() { return G.result; },
    get adPaused() { return G.adPaused; },
    get clock() { return G.clock; },
    goHomeWith: goHome
  };

  window.NSP = window.NSP || {};
  window.NSP.Game = Game;
  window.NSP.debug = debug;
})();
