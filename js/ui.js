/* 年兽怕响 · DOM 界面层：HUD、首屏、关卡路线、香火铺、结算/失败/暂停、海报、Toast */
(function () {
  'use strict';

  var CFG = window.NSP_CONFIG;
  var DATA = window.NSP_DATA;
  var LEVELS = DATA.LEVELS, UPGRADES = DATA.UPGRADES, T = DATA.TUNING;
  var $ = function (id) { return document.getElementById(id); };
  var G = null;
  var el = {};
  var cache = { score: -1, target: -1, secs: -1, combo: -1, tier: -1, boostTxt: '', pct: -1, coins: -1, sound: null };
  var shopFrom = 'ready';
  var posterState = null;
  var lastToast = null;
  var toastSeq = 0;
  var readyBuiltFor = '';
  var shopBuiltKey = '';

  function fmt(n) {
    n = Math.round(Number(n) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sfx(name, data) { if (window.NSP.Audio) NSP.Audio.sfx(name, data); }
  function retrigger(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  function setText(node, text) { if (node && node.textContent !== String(text)) node.textContent = String(text); }

  function init(game) {
    G = game;
    el.stage = $('stage');
    el.hudPlay = $('hud-play'); el.btnPause = $('btn-pause'); el.btnSound = $('btn-sound');
    el.hudLevelNo = $('hud-level-no'); el.hudLevelName = $('hud-level-name'); el.hudCoins = $('hud-coins');
    el.hudScore = $('hud-score'); el.hudTarget = $('hud-target'); el.scoreFill = $('score-fill');
    el.hudTime = $('hud-time'); el.timeFill = $('time-fill'); el.timeSpark = $('time-spark'); el.timerBox = $('timer-box');
    el.hudCombo = $('hud-combo'); el.comboCount = $('combo-count'); el.comboMult = $('combo-mult'); el.hudBoost = $('hud-boost'); el.boostLeft = $('boost-left');
    el.hudActions = $('hud-actions'); el.btnBoost = $('btn-boost'); el.btnIncense = $('btn-incense');
    el.route = $('level-route'); el.readyBest = $('ready-best'); el.readyBeasts = $('ready-beasts');
    el.readyHintSub = $('ready-hint-sub'); el.readyHintText = $('ready-hint-text'); el.demoRibbon = $('demo-ribbon');
    el.passEyebrow = $('pass-eyebrow'); el.passTitle = $('pass-title'); el.passSub = $('pass-sub'); el.passSeal = $('pass-seal');
    el.passScore = $('pass-score'); el.passTarget = $('pass-target'); el.passCombo = $('pass-combo'); el.passBeasts = $('pass-beasts'); el.passGoldens = $('pass-goldens');
    el.passCoins = $('pass-coins'); el.passCoinsNote = $('pass-coins-note'); el.passFlavor = $('pass-flavor');
    el.demoNote = $('demo-note'); el.btnPassNext = $('btn-pass-next'); el.btnPassTriple = $('btn-pass-triple');
    el.failEyebrow = $('fail-eyebrow'); el.failSub = $('fail-sub'); el.failScore = $('fail-score'); el.failTarget = $('fail-target');
    el.btnFailRevive = $('btn-fail-revive'); el.btnFailRetry = $('btn-fail-retry'); el.failTip = $('fail-tip');
    el.posterImg = $('poster-img'); el.toasts = $('toasts');
    el.pauseLevel = $('pause-level'); el.pauseScore = $('pause-score');
    el.shopCoins = $('shop-coins'); el.shopList = $('shop-list');

    // 声音
    on(el.btnSound, 'click', function () { G.toggleSound(); });
    on($('btn-pause'), 'click', function () { G.pause(); });
    if (el.btnBoost) on(el.btnBoost, 'click', function () { G.useBoost(); });
    if (el.btnIncense) on(el.btnIncense, 'click', function () { G.useIncense(); });

    // 首屏
    on($('btn-ready-shop'), 'click', function () { openShop('ready'); });
    on(el.route, 'click', function (e) {
      var node = e.target && e.target.closest ? e.target.closest('.route-node') : null;
      if (!node) return;
      var id = Number(node.getAttribute('data-level'));
      if (!id) return;
      if (G.selectLevel(id)) return;
      if (id > CFG.build.levelsOpen) toast('试玩版仅开放前 2 关，完整版共 5 关', 'red');
      else toast('先击退前面的年兽，才能解锁这一关', 'red');
    });

    // 暂停
    on($('btn-pause-resume'), 'click', function () { G.resume(); });
    on($('btn-pause-shop'), 'click', function () { openShop('pause'); });
    on($('btn-pause-restart'), 'click', function () { G.restartLevel(); });
    on($('btn-pause-home'), 'click', function () { G.goHome(G.level ? G.level.id : 1); });

    // 过关
    on(el.btnPassNext, 'click', function () { G.nextLevel(); });
    if (el.btnPassTriple) on(el.btnPassTriple, 'click', function () { G.useTriple(); });
    on($('btn-pass-poster'), 'click', function () { openPoster(); });
    on($('btn-pass-retry'), 'click', function () { G.restartLevel(); });
    on($('btn-pass-shop'), 'click', function () { openShop('pass'); });

    // 失败
    if (el.btnFailRevive) on(el.btnFailRevive, 'click', function () { G.revive(); });
    on(el.btnFailRetry, 'click', function () { G.restartLevel(); });
    on($('btn-fail-shop'), 'click', function () { openShop('fail'); });
    on($('btn-fail-home'), 'click', function () { G.goHome(G.level ? G.level.id : 1); });

    // 海报
    on($('btn-poster-close'), 'click', function () { closePoster(); });
    on($('btn-poster-back'), 'click', function () { closePoster(); });
    on($('btn-poster-save'), 'click', function () { savePoster(); });

    // 香火铺
    on($('btn-shop-close'), 'click', function () { closeShop(); });
    on(el.shopList, 'click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.shop-buy') : null;
      if (!btn || btn.disabled) return;
      var id = btn.getAttribute('data-upgrade');
      var res = G.buyUpgrade(id);
      if (res && res.ok) {
        var up = UPGRADES.filter(function (u) { return u.id === id; })[0];
        toast((up ? up.name : '香火') + '升到 Lv.' + res.lvl + '！', 'gold');
        renderShop(id);
        updateTop();
      } else if (res && res.reason === 'poor') {
        sfx('buyFail');
        toast('铜钱不足，再放几挂炮攒一攒', '');
      } else if (res && res.reason === 'max') {
        toast('已经满级啦');
      }
    });

    setSoundUI(G.save.sound);
  }

  function on(node, evt, fn) {
    if (!node) return;
    node.addEventListener(evt, function (e) {
      e.preventDefault();
      fn(e);
    });
  }

  // ---------------- 覆盖层切换 ----------------
  function setOverlay(name) {
    var list = document.querySelectorAll('.overlay[data-overlay]');
    for (var i = 0; i < list.length; i++) {
      var ov = list[i].getAttribute('data-overlay');
      list[i].hidden = !(name && ov === name);
    }
    el.stage.setAttribute('data-overlay', name || '');
  }

  function resetCache() {
    cache.score = -1; cache.target = -1; cache.secs = -1; cache.combo = -1; cache.tier = -1;
    cache.boostTxt = ''; cache.pct = -1; cache.coins = -1;
  }

  function updateTop() {
    var lv = G.level, save = G.save;
    if (!lv) return;
    setText(el.hudLevelNo, '第' + lv.id + '关');
    setText(el.hudLevelName, lv.name);
    if (cache.coins !== save.coins) {
      cache.coins = save.coins;
      setText(el.hudCoins, fmt(save.coins));
    }
  }

  function setSoundUI(on) {
    if (!el.btnSound) return;
    el.btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.btnSound.setAttribute('aria-label', on ? '声音：开' : '声音：关');
    el.btnSound.setAttribute('title', on ? '声音开关（当前：开）' : '声音开关（当前：关）');
    cache.sound = on;
  }

  // ---------------- 首屏 ----------------
  function gotoReady() {
    el.stage.setAttribute('data-state', 'ready');
    setOverlay('ready');
    el.hudPlay.hidden = true;
    el.btnPause.hidden = true;
    if (el.hudActions) el.hudActions.hidden = true;
    el.hudCombo.hidden = true;
    el.hudBoost.hidden = true;
    resetCache();
    updateTop();
    renderReady();
  }

  function renderReady() {
    var lv = G.level, save = G.save;
    if (!lv) return;
    updateTop();
    setText(el.readyBest, save.best && save.best[lv.id] ? fmt(save.best[lv.id]) : '—');
    setText(el.readyBeasts, NSP.Storage.countPassed(save) + ' / ' + CFG.build.levelsOpen);
    el.demoRibbon.hidden = CFG.build.mode !== 'demo';
    var dur = T.TIME.duration + (save.upgrades.clock || 0) * T.TIME.clockStep;
    var hintSub = (CFG.build.mode === 'demo' ? '试玩版 · ' : '') + '目标 ' + fmt(lv.target) + ' 响力 · 限时 ' + dur + ' 秒 · 可划一串';
    setText(el.readyHintSub, hintSub);
    setText(el.readyHintText, '轻点任意处 · 点燃爆竹开响');
    buildRoute();
  }

  function buildRoute() {
    var save = G.save, openMax = CFG.build.levelsOpen, html = '';
    for (var i = 0; i < LEVELS.length; i++) {
      var lv = LEVELS[i];
      var withinBuild = lv.id <= openMax;
      var unlocked = withinBuild && lv.id <= save.unlocked;
      var passed = !!save.passed[lv.id];
      var current = lv.id === G.selected;
      var cls = 'route-node';
      if (passed) cls += ' is-passed';
      if (current) cls += ' is-current';
      if (!unlocked) cls += ' is-locked';
      var sub;
      if (current) sub = passed ? '最佳 ' + fmt(save.best[lv.id] || 0) : (unlocked ? '目标 ' + fmt(lv.target) : '未解锁');
      else if (passed) sub = '最佳 ' + fmt(save.best[lv.id] || 0);
      else if (!withinBuild) sub = '完整版';
      else if (!unlocked) sub = '未解锁';
      else sub = '目标 ' + fmt(lv.target);
      html += '<button type="button" class="' + cls + '" data-level="' + lv.id + '"' + (current ? ' aria-current="true"' : '') +
        ' aria-label="第' + lv.id + '关 ' + lv.name + (passed ? ' 已通关' : unlocked ? '' : ' 未解锁') + '">' +
        '<span class="route-dot">' + lv.id + (passed ? '<span class="route-check">✓</span>' : '') + '</span>' +
        '<span class="route-name">' + lv.name + '</span>' +
        '<span class="route-sub">' + sub + '</span></button>';
    }
    el.route.innerHTML = html;
    readyBuiltFor = G.selected + '|' + save.unlocked + '|' + JSON.stringify(save.passed) + '|' + JSON.stringify(save.best) + '|' + save.coins;
  }

  // ---------------- 局内 HUD ----------------
  function gotoPlaying() {
    el.stage.setAttribute('data-state', 'playing');
    setOverlay(null);
    el.hudPlay.hidden = false;
    el.btnPause.hidden = false;
    resetCache();
    syncHud();
  }

  function syncHud() {
    var s = G.state, lv = G.level, save = G.save;
    if (!lv) return;
    updateTop();
    var showPlay = (s === 'playing' || s === 'paused' || s === 'finale');
    if (el.hudPlay.hidden === showPlay) el.hudPlay.hidden = !showPlay;
    if (el.btnPause.hidden === (s === 'playing')) el.btnPause.hidden = (s !== 'playing');

    // 激励视频按钮
    var ads = CFG.build.adsEnabled;
    var boostAvail = ads && s === 'playing' && !G.used.boost && !G.adPaused;
    var incenseAvail = ads && s === 'playing' && !G.used.incense && !G.adPaused;
    if (el.btnBoost) {
      if (el.btnBoost.hidden === boostAvail) el.btnBoost.hidden = !boostAvail;
      if (el.btnIncense.hidden === incenseAvail) el.btnIncense.hidden = !incenseAvail;
      var anyAct = boostAvail || incenseAvail;
      if (el.hudActions.hidden === anyAct) el.hudActions.hidden = !anyAct;
    }
    if (!showPlay) {
      el.hudCombo.hidden = true; el.hudBoost.hidden = true;
      return;
    }

    // 响力
    var score = Math.round(G.score);
    if (cache.score !== score) {
      var grew = score > cache.score && cache.score >= 0;
      cache.score = score;
      setText(el.hudScore, fmt(score));
      if (grew) retrigger(el.hudScore, 'pop');
    }
    if (cache.target !== lv.target) {
      cache.target = lv.target;
      setText(el.hudTarget, fmt(lv.target));
    }
    var fill = clamp(score / lv.target * 100, 0, 100);
    if (cache.fillPct == null || Math.abs(fill - cache.fillPct) > 0.15) {
      cache.fillPct = fill;
      el.scoreFill.style.width = fill.toFixed(1) + '%';
    }

    // 香火时间
    var secs = Math.ceil(Math.max(0, G.timeLeft));
    if (cache.secs !== secs) { cache.secs = secs; setText(el.hudTime, secs); }
    var pct = clamp(G.timeLeft / G.totalTime * 100, 0, 100);
    if (cache.pct < 0 || Math.abs(pct - cache.pct) > 0.12) {
      cache.pct = pct;
      el.timeFill.style.width = pct.toFixed(1) + '%';
      el.timeSpark.style.left = pct.toFixed(1) + '%';
    }
    var low = (s === 'playing') && G.timeLeft <= 5.2;
    if (el.timerBox.classList.contains('is-low') !== low) el.timerBox.classList.toggle('is-low', low);
    var isBoost = G.boostRemain > 0.01;
    if (el.timerBox.classList.contains('is-boost') !== isBoost) el.timerBox.classList.toggle('is-boost', isBoost);

    // 连击
    var comboTier = G.comboTier || 1;
    var showCombo = G.combo > 0 && (s === 'playing' || s === 'paused');
    if (el.hudCombo.hidden === showCombo) el.hudCombo.hidden = !showCombo;
    if (showCombo) {
      if (cache.combo !== G.combo) {
        var first = cache.combo < 0;
        cache.combo = G.combo;
        setText(el.comboCount, G.combo);
        setText(el.comboMult, comboTier.toFixed(1) + 'x');
        if (!first || true) retrigger(el.hudCombo, 'pop');
      }
      if (cache.tier !== comboTier) {
        cache.tier = comboTier;
        el.hudCombo.classList.toggle('tier-4', comboTier === 4);
        el.hudCombo.classList.toggle('tier-5', comboTier === 5);
      }
      el.hudCombo.classList.toggle('tier-4', comboTier === 4);
      el.hudCombo.classList.toggle('tier-5', comboTier === 5);
    } else {
      cache.combo = -1; cache.tier = -1;
    }

    // 神装倒计时
    if (isBoost && (s === 'playing' || s === 'paused')) {
      if (el.hudBoost.hidden) el.hudBoost.hidden = false;
      var bt = G.boostRemain.toFixed(1) + 's';
      if (cache.boostTxt !== bt) { cache.boostTxt = bt; setText(el.boostLeft, bt); }
    } else {
      if (!el.hudBoost.hidden) el.hudBoost.hidden = true;
      cache.boostTxt = '';
    }
  }

  // ---------------- 暂停 ----------------
  function gotoPause() {
    el.stage.setAttribute('data-state', 'paused');
    setOverlay('pause');
    setText(el.pauseLevel, '第' + G.level.id + '关 · ' + G.level.name);
    setText(el.pauseScore, fmt(Math.round(G.score)) + ' / ' + fmt(G.level.target));
    el.btnPause.hidden = true;
    if (el.hudActions) el.hudActions.hidden = true;
    syncHud();
  }

  // ---------------- 过关 ----------------
  function showPass() {
    var r = G.result;
    if (!r) return;
    el.stage.setAttribute('data-state', 'pass');
    setOverlay('pass');
    el.hudPlay.hidden = true;
    el.btnPause.hidden = true;
    if (el.hudActions) el.hudActions.hidden = true;
    el.hudCombo.hidden = true;
    el.hudBoost.hidden = true;
    var openMax = CFG.build.levelsOpen;
    var allClear = r.beasts >= openMax;
    var demoEnd = CFG.build.mode === 'demo' && r.levelId >= openMax;
    var title, seal1, seal2, eyebrow;
    if (allClear && CFG.build.mode !== 'demo') {
      title = '五关全通 · 守岁官！'; seal1 = '全通'; seal2 = '守岁';
      eyebrow = '五关全通 · ' + CFG.title;
    } else if (demoEnd) {
      title = '试玩通关！'; seal1 = '试玩'; seal2 = '通关';
      eyebrow = '试玩版 · 第 ' + r.levelId + ' 关 · ' + r.levelName;
    } else {
      title = '击退年兽！'; seal1 = '击退'; seal2 = '年兽';
      eyebrow = '第 ' + r.levelId + ' 关 · ' + r.levelName;
    }
    setText(el.passEyebrow, eyebrow);
    setText(el.passTitle, title);
    el.passSeal.innerHTML = '<i>' + seal1 + '</i><i>' + seal2 + '</i>';
    setText(el.passSub, r.timeLeft > 0.05 ? ('提前过关 · 香火还剩 ' + r.timeLeft.toFixed(1) + ' 秒') : '压哨过关 · 香火刚好燃尽');
    setText(el.passScore, fmt(r.score));
    setText(el.passTarget, fmt(r.target));
    setText(el.passCombo, '×' + r.maxTier);
    setText(el.passBeasts, r.beasts + ' 只');
    setText(el.passGoldens, r.goldens + ' 发');
    updatePassCoins(r);
    el.passFlavor.textContent = allClear && CFG.build.mode !== 'demo' ? '从灶糖小试到元宵灯会，年兽再也不敢靠近这扇福字门啦！' : (r.passLine || '');

    // 演示版/买断版提示
    if (demoEnd) {
      el.demoNote.hidden = false;
      el.demoNote.innerHTML = '试玩版到此结束 · 完整版共 5 关，还有「五关全通」守岁官海报！<br><b>' + CFG.xhsShareHint + '</b>';
    } else {
      el.demoNote.hidden = true;
    }
    // 下一关按钮
    var nextLv = null;
    for (var i = 0; i < LEVELS.length; i++) { if (LEVELS[i].id === r.levelId + 1 && LEVELS[i].id <= openMax) nextLv = LEVELS[i]; }
    if (demoEnd) setText(el.btnPassNext, '回到选关');
    else if (allClear) setText(el.btnPassNext, '回到选关 · 再战一轮');
    else if (nextLv) setText(el.btnPassNext, '下一关 · ' + nextLv.name);
    else setText(el.btnPassNext, '回到选关');
    // 视频 ×3
    if (el.btnPassTriple) {
      if (!CFG.build.adsEnabled) {
        el.btnPassTriple.hidden = true;
      } else {
        el.btnPassTriple.hidden = false;
        if (r.triple) {
          el.btnPassTriple.disabled = true;
          el.btnPassTriple.classList.add('claimed');
          el.btnPassTriple.innerHTML = '<span class="ad-play" aria-hidden="true">▶</span> 已领取 · 金币 ×3';
        } else {
          el.btnPassTriple.disabled = false;
          el.btnPassTriple.classList.remove('claimed');
          el.btnPassTriple.innerHTML = '<span class="ad-play" aria-hidden="true">▶</span> 看视频，金币 ×3 <small>再得 ' + fmt(r.coinsBase * 2) + ' 铜钱</small>';
        }
      }
    }
    updateTop();
  }

  function updatePassCoins(r) {
    setText(el.passCoins, '+' + fmt(r.coins));
    var note = '响力÷10（' + fmt(Math.floor(r.score / 10)) + '） + 过关奖励（' + fmt(r.passBonus) + '）';
    if (r.triple) note += ' · 视频 ×3 已领取';
    setText(el.passCoinsNote, note);
    retrigger(el.passCoins, 'bump');
  }

  function markTriple(r) {
    if (!r) r = G.result;
    if (!r) return;
    updatePassCoins(r);
    if (el.btnPassTriple && CFG.build.adsEnabled) {
      el.btnPassTriple.disabled = true;
      el.btnPassTriple.classList.add('claimed');
      el.btnPassTriple.innerHTML = '<span class="ad-play" aria-hidden="true">▶</span> 已领取 · 金币 ×3';
    }
    updateTop();
  }

  // ---------------- 失败 ----------------
  function showFail() {
    var r = G.result;
    if (!r) return;
    el.stage.setAttribute('data-state', 'fail');
    setOverlay('fail');
    el.hudPlay.hidden = true;
    el.btnPause.hidden = true;
    if (el.hudActions) el.hudActions.hidden = true;
    el.hudCombo.hidden = true;
    el.hudBoost.hidden = true;
    setText(el.failEyebrow, '第 ' + r.levelId + ' 关 · ' + r.levelName);
    el.failSub.innerHTML = '香火燃尽，还差 <b>' + fmt(r.diff) + '</b> 响力';
    setText(el.failScore, fmt(r.score));
    setText(el.failTarget, fmt(r.target));
    var canRevive = CFG.build.adsEnabled && !G.used.revive;
    if (el.btnFailRevive) {
      el.btnFailRevive.hidden = !canRevive;
      el.btnFailRevive.disabled = false;
    }
    el.btnFailRetry.className = canRevive ? 'btn btn-ghost btn-xl' : 'btn btn-gold btn-xl';
    setText(el.btnFailRetry, canRevive ? '再试一次' : '再试一次 · 免费');
    setText(el.failTip, G.used.revive ? '本关复活机会已用完。回香火铺添些香火，下次一鼓作气！' : '小贴士：在 1.2 秒内连续点燃相邻爆竹，连击倍率最高 ×5！');
    updateTop();
  }

  // ---------------- 香火铺 ----------------
  function openShop(from) {
    shopFrom = from || 'ready';
    setOverlay('shop');
    el.stage.setAttribute('data-overlay', 'shop');
    renderShop();
    sfx('click');
  }

  function closeShop() {
    sfx('click');
    if (shopFrom === 'pass') { setOverlay('pass'); el.stage.setAttribute('data-overlay', 'pass'); }
    else if (shopFrom === 'pause') { setOverlay('pause'); el.stage.setAttribute('data-overlay', 'pause'); }
    else if (shopFrom === 'fail') { setOverlay('fail'); el.stage.setAttribute('data-overlay', 'fail'); }
    else { setOverlay('ready'); el.stage.setAttribute('data-overlay', 'ready'); renderReady(); }
    updateTop();
    if (shopFrom === 'fail') showFail();
  }

  function upgradeDesc(u, lvl) {
    var next = Math.min(lvl + 1, u.max);
    if (u.id === 'power') {
      var base = T.SCORE.base + T.SCORE.powerStep * lvl, rad = T.CHAIN.radius + T.CHAIN.radiusStep * lvl;
      return '每响 ' + base + ' 响力 · 连锁半径 ' + rad + (lvl < u.max ? ' → ' + (T.SCORE.base + T.SCORE.powerStep * next) + ' / ' + (T.CHAIN.radius + T.CHAIN.radiusStep * next) : '');
    }
    if (u.id === 'clock') {
      var s0 = T.TIME.duration + T.TIME.clockStep * lvl;
      return '每关香火 ' + s0 + ' 秒' + (lvl < u.max ? ' → ' + (T.TIME.duration + T.TIME.clockStep * next) + ' 秒' : '');
    }
    var w0 = (T.COMBO.window + T.COMBO.windowStep * lvl).toFixed(1);
    return '连击间隔 ' + w0 + ' 秒' + (lvl < u.max ? ' → ' + (T.COMBO.window + T.COMBO.windowStep * next).toFixed(1) + ' 秒' : '');
  }

  function renderShop(justBought) {
    var save = G.save;
    setText(el.shopCoins, fmt(save.coins));
    var html = '';
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      var lvl = save.upgrades[u.id] || 0;
      var maxed = lvl >= u.max;
      var cost = maxed ? 0 : u.costs[lvl];
      var can = !maxed && save.coins >= cost;
      var pips = '';
      for (var k = 0; k < u.max; k++) pips += '<i class="pip' + (k < lvl ? ' on' : '') + '"></i>';
      var btn;
      if (maxed) btn = '<button class="shop-buy" type="button" disabled>已满级<small>MAX</small></button>';
      else if (!can) btn = '<button class="shop-buy" type="button" disabled>铜钱不足<small>' + fmt(cost) + ' 铜钱</small></button>';
      else btn = '<button class="shop-buy' + (justBought === u.id ? ' bought' : '') + '" type="button" data-upgrade="' + u.id + '" data-cost="' + cost + '">升级<small>' + fmt(cost) + ' 铜钱</small></button>';
      html += '<div class="shop-item" data-item="' + u.id + '">' +
        '<div class="shop-glyph" aria-hidden="true">' + u.glyph + '</div>' +
        '<div class="shop-info"><div class="shop-name-row"><span class="shop-name">' + u.name + '</span><span class="shop-lv">Lv.' + lvl + ' / ' + u.max + '</span></div>' +
        '<div class="shop-desc">' + upgradeDesc(u, lvl) + ' · ' + u.desc + '</div>' +
        '<div class="shop-pips" aria-hidden="true">' + pips + '</div></div>' + btn + '</div>';
    }
    el.shopList.innerHTML = html;
    shopBuiltKey = save.coins + '|' + JSON.stringify(save.upgrades);
  }

  // ---------------- 海报 ----------------
  function openPoster() {
    if (G.state !== 'pass' || !G.result) return;
    var r = G.result;
    var out;
    try {
      out = NSP.Poster.generate(r, {});
    } catch (e) {
      toast('海报生成失败，请稍后再试', 'red');
      return;
    }
    posterState = { out: out, result: r };
    if (out.dataUrl) {
      el.posterImg.src = out.dataUrl;
      el.posterImg.alt = '年兽怕响 战绩海报：' + CFG.title + '，第 ' + r.levelId + ' 关 ' + r.levelName + '，响力 ' + r.score;
      G.recordPoster();
      setOverlay('poster');
    } else {
      toast('海报生成失败，请稍后再试', 'red');
      return;
    }
    if (out.error && window.console && console.warn) console.warn('[poster]', out.error);
  }

  function closePoster() {
    setOverlay('pass');
    sfx('click');
  }

  function savePoster() {
    if (!posterState || !posterState.out || !posterState.out.dataUrl) {
      toast('海报还没生成好，请重试', 'red');
      return;
    }
    var out = posterState.out;
    var dataUrl = out.dataUrl, filename = out.filename;
    var usedBridge = false;
    try {
      if (window.XhsBridge && typeof window.XhsBridge.saveImage === 'function') {
        window.XhsBridge.saveImage(dataUrl, filename);
        usedBridge = true;
      }
    } catch (e) { usedBridge = false; }
    if (usedBridge) {
      toast('已交给小红书保存图片', 'gold');
      return;
    }
    try {
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(function () { try { document.body.removeChild(a); } catch (e2) { /* ignore */ } }, 120);
      toast('战绩图已开始下载 · 也可长按图片保存', 'gold');
      if (G.recordPosterSaved) G.recordPosterSaved();
    } catch (e3) {
      toast('下载不可用，请长按图片保存到相册', 'red');
    }
  }

  // ---------------- Toast ----------------
  function toast(text, kind) {
    if (!el.toasts) return;
    var div = document.createElement('div');
    div.className = 'toast' + (kind === 'gold' ? ' toast-gold' : kind === 'red' ? ' toast-red' : '');
    div.textContent = text;
    div.setAttribute('data-toast', String(++toastSeq));
    while (el.toasts.children.length >= 3) el.toasts.removeChild(el.toasts.firstChild);
    el.toasts.appendChild(div);
    lastToast = { text: text, kind: kind || '', at: Date.now() };
    (function (node) {
      window.setTimeout(function () {
        node.classList.add('is-out');
        window.setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 300);
      }, 1900);
    })(div);
    sfx('toast');
  }

  function debugInfo() {
    return {
      overlay: el.stage.getAttribute('data-overlay'),
      state: el.stage.getAttribute('data-state'),
      lastToast: lastToast,
      poster: posterState ? { filename: posterState.out.filename, len: (posterState.out.dataUrl || '').length, error: posterState.out.error || null, result: posterState.result } : null
    };
  }

  window.NSP = window.NSP || {};
  window.NSP.UI = {
    init: init, setOverlay: setOverlay, gotoReady: gotoReady, gotoPlaying: gotoPlaying, gotoPause: gotoPause,
    showPass: showPass, showFail: showFail, renderReady: renderReady, renderShop: renderShop,
    openShop: openShop, closeShop: closeShop, openPoster: openPoster, closePoster: closePoster,
    syncHud: syncHud, updateTop: updateTop, resetCache: resetCache, markTriple: markTriple, setSoundUI: setSoundUI,
    toast: toast, debugInfo: debugInfo
  };
})();
