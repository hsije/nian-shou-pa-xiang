/* 年兽怕响 · 本地存档（localStorage，全部 try/catch 兜底，沙箱禁用时退化为内存存档） */
(function () {
  'use strict';

  var CFG = window.NSP_CONFIG;
  var DATA = window.NSP_DATA;
  var KEY = CFG.storageKey;

  function defaults() {
    return {
      v: 1,
      coins: 0,
      upgrades: { power: 0, clock: 0, combo: 0 },
      unlocked: 1,
      best: {},
      passed: {},
      sound: true,
      seenGoldenTip: false,
      seenIntro: false,
      stats: {
        runs: 0, passes: 0, fails: 0, revives: 0, adViews: 0, triples: 0, boosts: 0, incenses: 0,
        bestCombo: 0, bestScore: 0, totalScore: 0, totalCoins: 0, totalGoldens: 0, posters: 0,
        firstAt: 0, lastAt: 0
      }
    };
  }

  function num(v, min, max, dft) {
    v = Number(v);
    if (!isFinite(v)) return dft;
    v = Math.floor(v);
    if (v < min) return min;
    if (v > max) return max;
    return v;
  }

  function sanitize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    d.coins = num(raw.coins, 0, 99999999, 0);
    d.unlocked = num(raw.unlocked, 1, CFG.build.levelsOpen, 1);
    d.sound = raw.sound !== false;
    d.seenGoldenTip = !!raw.seenGoldenTip;
    d.seenIntro = !!raw.seenIntro;
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      for (var i = 0; i < DATA.UPGRADES.length; i++) {
        var u = DATA.UPGRADES[i];
        d.upgrades[u.id] = num(raw.upgrades[u.id], 0, u.max, 0);
      }
    }
    var levels = DATA.LEVELS.slice(0, CFG.build.levelsOpen);
    if (raw.best && typeof raw.best === 'object') {
      for (var j = 0; j < levels.length; j++) {
        if (raw.best[levels[j].id] != null) {
          var b = num(raw.best[levels[j].id], 0, 9999999, 0);
          if (b > 0) d.best[levels[j].id] = b;
        }
      }
    }
    if (raw.passed && typeof raw.passed === 'object') {
      for (var k = 0; k < levels.length; k++) {
        if (raw.passed[levels[k].id]) d.passed[levels[k].id] = true;
      }
    }
    if (raw.stats && typeof raw.stats === 'object') {
      var s = raw.stats;
      d.stats.runs = num(s.runs, 0, 1e9, 0);
      d.stats.passes = num(s.passes, 0, 1e9, 0);
      d.stats.fails = num(s.fails, 0, 1e9, 0);
      d.stats.revives = num(s.revives, 0, 1e9, 0);
      d.stats.adViews = num(s.adViews, 0, 1e9, 0);
      d.stats.triples = num(s.triples, 0, 1e9, 0);
      d.stats.boosts = num(s.boosts, 0, 1e9, 0);
      d.stats.incenses = num(s.incenses, 0, 1e9, 0);
      d.stats.bestCombo = num(s.bestCombo, 0, 999, 0);
      d.stats.bestScore = num(s.bestScore, 0, 99999999, 0);
      d.stats.totalScore = num(s.totalScore, 0, 1e12, 0);
      d.stats.totalCoins = num(s.totalCoins, 0, 1e12, 0);
      d.stats.totalGoldens = num(s.totalGoldens, 0, 1e9, 0);
      d.stats.posters = num(s.posters, 0, 1e9, 0);
      d.stats.firstAt = num(s.firstAt, 0, 1e15, 0);
      d.stats.lastAt = num(s.lastAt, 0, 1e15, 0);
    }
    return d;
  }

  var memoryFallback = null;
  var storageAvailable = (function () {
    try {
      var t = '__nsp_test__';
      window.localStorage.setItem(t, '1');
      window.localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  })();
  var storageWarned = false;

  function load() {
    if (!storageAvailable) {
      return memoryFallback ? sanitize(memoryFallback) : defaults();
    }
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return defaults();
      return sanitize(JSON.parse(raw));
    } catch (e) {
      if (!storageWarned) { storageWarned = true; }
      return defaults();
    }
  }

  function save(state) {
    var clean = sanitize(state);
    memoryFallback = JSON.parse(JSON.stringify(clean));
    if (!storageAvailable) return false;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(clean));
      return true;
    } catch (e) {
      // 隐私模式 / 配额不足：静默降级为本次会话内存存档
      return false;
    }
  }

  function reset() {
    memoryFallback = null;
    try {
      if (storageAvailable) window.localStorage.removeItem(KEY);
    } catch (e) { /* ignore */ }
    return defaults();
  }

  function countPassed(saveState) {
    var n = 0;
    for (var i = 0; i < DATA.LEVELS.length; i++) {
      if (saveState.passed && saveState.passed[DATA.LEVELS[i].id]) n++;
    }
    return n;
  }

  window.NSP = window.NSP || {};
  window.NSP.Storage = {
    load: load,
    save: save,
    reset: reset,
    sanitize: sanitize,
    defaults: defaults,
    countPassed: countPassed,
    isPersistent: storageAvailable
  };
})();
