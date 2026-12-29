/* 年兽怕响 · WebAudio 程序化音频：五声音阶背景乐 + 合成爆竹/烟花/年兽音效（零音频文件） */
(function () {
  'use strict';

  var ctx = null;
  var master = null, comp = null, sfxBus = null, musicBus = null;
  var noiseBuf = null;
  var muted = false;
  var musicPaused = false;
  var musicWanted = false;
  var audioReady = false;
  var musicTimer = null;
  var loopStartTime = 0;
  var eventIdx = 0;
  var lastPopWall = 0;
  var lastFuseWall = 0;
  var lastTickWall = 0;

  var LOOKAHEAD = 0.55;
  var SCHED_INTERVAL = 90;
  var BPM = 104;
  var BEAT = 60 / BPM;
  var LOOP_BEATS = 32; // 8 小节 × 4 拍

  // 五声音阶（C 宫）：C D E G A
  var N = {
    A2: 110.0, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0,
    C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.0, C7: 2093.0
  };

  // 8 小节旋律（每小节 4 拍；null = 休止）
  var MELODY = [
    [['E5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 0.5]],
    [['C5', 1], ['D5', 0.5], ['E5', 0.5], ['G5', 1.5], [null, 0.5]],
    [['A5', 1], ['G5', 0.5], ['E5', 0.5], ['D5', 0.5], ['E5', 0.5], ['C5', 1]],
    [['D5', 0.5], ['E5', 0.5], ['G5', 0.5], ['A5', 0.5], ['C6', 1.5], [null, 0.5]],
    [['E6', 0.75], ['D6', 0.25], ['C6', 0.5], ['A5', 0.5], ['G5', 0.5], ['E5', 0.5], ['G5', 1]],
    [['A5', 0.5], ['C6', 0.5], ['A5', 0.5], ['G5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1]],
    [['D5', 0.5], ['E5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['G4', 0.5]],
    [['A4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 0.5], ['G5', 1.5], [null, 0.5]]
  ];
  // 低音根音/五度（每小节）
  var BASS = [['C3', 'G3'], ['A2', 'E3'], ['F3', 'C4'], ['G3', 'D4'], ['C3', 'G3'], ['A2', 'E3'], ['F3', 'C4'], ['G3', 'D4']];

  // 展开一整个循环的事件表（按拍排序）
  var EVENTS = (function () {
    var ev = [];
    var acc = 0, i, j, b, bar;
    for (i = 0; i < MELODY.length; i++) {
      for (j = 0; j < MELODY[i].length; j++) {
        var note = MELODY[i][j][0], beats = MELODY[i][j][1];
        if (note && N[note]) {
          ev.push({ beat: acc + i * 0, type: 'melody', freq: N[note], dur: beats * BEAT });
        }
        acc += beats;
      }
      // 每小节固定 4 拍（旋律设计恰好 4 拍/小节）
      acc = (i + 1) * 4;
    }
    for (bar = 0; bar < 8; bar++) {
      var roots = BASS[bar];
      ev.push({ beat: bar * 4, type: 'bass', freq: N[roots[0]], dur: BEAT * 1.8, vol: 0.36 });
      ev.push({ beat: bar * 4 + 2, type: 'bass', freq: N[roots[1]], dur: BEAT * 1.2, vol: 0.26 });
      ev.push({ beat: bar * 4, type: 'bell', freq: bar % 2 === 0 ? N.C6 : N.G6, vol: 0.1 });
      for (b = 0; b < 4; b++) {
        var bb = bar * 4 + b;
        ev.push({ beat: bb, type: 'shaker', vol: 0.055 });
        ev.push({ beat: bb + 0.5, type: 'shaker', vol: 0.034 });
        if (b === 1 || b === 3) ev.push({ beat: bb, type: 'wood', vol: 0.11, freq: 900 });
        if (bar >= 4 && b === 0) ev.push({ beat: bb + 0.5, type: 'wood', vol: 0.065, freq: 1200 });
      }
    }
    ev.sort(function (a, b2) { return a.beat - b2.beat; });
    return ev;
  })();

  function wall() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function safe(fn) { try { return fn(); } catch (e) { return undefined; } }

  // ---------------- 建图 ----------------
  function buildGraph() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.62;
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.2;
    sfxBus.connect(comp);
    musicBus.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);
    var len = Math.floor(ctx.sampleRate * 1.0);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    audioReady = true;
    return true;
  }

  function unlock() {
    if (!audioReady) {
      if (!safe(buildGraph)) return false;
    }
    safe(function () { if (ctx.state === 'suspended') ctx.resume(); });
    if (musicWanted && !muted && !musicPaused) ensureMusic();
    return true;
  }

  function applyMute() {
    if (!audioReady) return;
    safe(function () {
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.02);
    });
    if (muted) stopMusic(); else if (musicWanted && !musicPaused) ensureMusic();
  }

  // ---------------- 背景乐 ----------------
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function ensureMusic() {
    if (!audioReady || musicTimer || muted || musicPaused) return;
    loopStartTime = ctx.currentTime + 0.16;
    eventIdx = 0;
    musicTimer = setInterval(scheduleMusic, SCHED_INTERVAL);
    scheduleMusic();
  }

  function scheduleMusic() {
    if (!audioReady || !ctx || muted || musicPaused) return;
    try {
      if (ctx.state === 'suspended') return;
      var horizon = ctx.currentTime + LOOKAHEAD;
      var guard = 0;
      while (guard++ < 120) {
        if (!EVENTS.length) break;
        if (eventIdx >= EVENTS.length) { eventIdx = 0; loopStartTime += LOOP_BEATS * BEAT; }
        var ev = EVENTS[eventIdx];
        var t = loopStartTime + ev.beat * BEAT;
        if (t > horizon) break;
        var tt = Math.max(t, ctx.currentTime + 0.005);
        if (ev.type === 'melody') pluck(ev.freq, tt, ev.dur, 0.6, 'triangle');
        else if (ev.type === 'bass') bassNote(ev.freq, tt, ev.dur, ev.vol);
        else if (ev.type === 'shaker') shaker(tt, ev.vol);
        else if (ev.type === 'wood') woodblock(tt, ev.vol, ev.freq);
        else if (ev.type === 'bell') bell(tt, ev.vol, ev.freq);
        eventIdx++;
      }
    } catch (e) { /* 音频异常不应影响游戏 */ }
  }

  function pluck(freq, t, dur, vol, type) {
    var g = ctx.createGain();
    var o1 = ctx.createOscillator();
    var o2 = ctx.createOscillator();
    o1.type = type || 'triangle';
    o2.type = 'sine';
    o1.frequency.value = freq;
    o2.frequency.value = freq * 2.001;
    var g2 = ctx.createGain();
    g2.gain.value = 0.16;
    o2.connect(g2); g2.connect(g);
    o1.connect(g);
    var a = Math.min(0.012, dur * 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.12, dur * 1.5));
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(1200, t + Math.max(0.2, dur));
    g.connect(lp); lp.connect(musicBus);
    o1.start(t); o2.start(t);
    o1.stop(t + Math.max(0.2, dur * 1.6) + 0.05);
    o2.stop(t + Math.max(0.2, dur * 1.6) + 0.05);
  }

  function bassNote(freq, t, dur, vol) {
    var g = ctx.createGain();
    var o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    var o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 0.5;
    var g2 = ctx.createGain();
    g2.gain.value = 0.5;
    o2.connect(g2); g2.connect(g);
    o.connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, dur * 1.1));
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    g.connect(lp); lp.connect(musicBus);
    o.start(t); o2.start(t);
    o.stop(t + dur * 1.3 + 0.1);
    o2.stop(t + dur * 1.3 + 0.1);
  }

  function shaker(t, vol) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    src.connect(hp); hp.connect(g); g.connect(musicBus);
    src.start(t, rand(0, 0.6)); src.stop(t + 0.09);
  }

  function woodblock(t, vol, freq) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq || 920, t);
    o.frequency.exponentialRampToValueAtTime((freq || 920) * 0.72, t + 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.14);
  }

  function bell(t, vol, freq) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq || N.A5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 1.0);
  }

  // ---------------- 音效基础件 ----------------
  function envGain(peak, attack, decay, t, bus) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.001, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, attack + decay));
    g.connect(bus || sfxBus);
    return g;
  }

  function noiseHit(t, dur, peak, type, freq, q, bus) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = freq || 1500;
    f.Q.value = q || 0.8;
    var g = envGain(peak, 0.004, dur, t, bus);
    src.connect(f); f.connect(g);
    src.start(t, rand(0, 0.4)); src.stop(t + dur + 0.08);
    return src;
  }

  function thump(t, f0, f1, dur, peak) {
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = envGain(peak, 0.005, dur, t);
    o.connect(g); o.start(t); o.stop(t + dur + 0.08);
  }

  function tone(t, freq, dur, peak, type) {
    var o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    var g = envGain(peak, 0.008, dur, t);
    o.connect(g); o.start(t); o.stop(t + dur + 0.1);
  }

  function chime(notes, gap, dur, peak, type) {
    var t = ctx.currentTime + 0.012;
    for (var i = 0; i < notes.length; i++) {
      var f = typeof notes[i] === 'number' ? notes[i] : N[notes[i]];
      tone(t + i * gap, f, dur, peak, type || 'triangle');
    }
  }

  // ---------------- 具体音效 ----------------
  function firecracker(kind, combo) {
    var t = ctx.currentTime + 0.004;
    var w = wall();
    if (w - lastPopWall < 24) return;
    lastPopWall = w;
    var p = rand(0.9, 1.12);
    noiseHit(t, 0.13, kind === 'golden' ? 0.85 : 0.72, 'bandpass', 1500 * p, 0.7);
    noiseHit(t + 0.012, 0.06, 0.42, 'highpass', 3600 * p, 0.6);
    thump(t, 170 * p, 48, 0.15, kind === 'golden' ? 0.9 : 0.72);
    for (var i = 0; i < 3; i++) {
      noiseHit(t + 0.035 + i * rand(0.02, 0.04), 0.03, 0.26 - i * 0.05, 'highpass', rand(2600, 5200), 0.9);
    }
    if (kind === 'golden') {
      var spark = [N.C6, N.E6, N.G6, N.A6, N.C7];
      for (var k = 0; k < spark.length; k++) tone(t + 0.02 + k * 0.034, spark[k] * rand(0.98, 1.02), 0.2, 0.11, 'sine');
    } else if (combo && combo >= 8) {
      tone(t + 0.03, N.E6 * p, 0.12, 0.05, 'sine');
    }
  }

  function fuseHiss() {
    var w = wall();
    if (w - lastFuseWall < 45) return;
    lastFuseWall = w;
    var t = ctx.currentTime + 0.002;
    noiseHit(t, 0.34, 0.15, 'highpass', 3200, 0.8);
    noiseHit(t + 0.08, 0.2, 0.09, 'bandpass', 5200, 1.5);
  }

  function goldenBoom() {
    var t = ctx.currentTime + 0.01;
    thump(t, 110, 32, 0.4, 1.0);
    noiseHit(t, 0.34, 0.9, 'lowpass', 1800, 0.5);
    noiseHit(t + 0.02, 0.12, 0.55, 'highpass', 3000, 0.7);
    tone(t + 0.05, N.G5, 0.5, 0.12, 'triangle');
    tone(t + 0.11, N.C6, 0.6, 0.12, 'triangle');
  }

  function coinSfx() {
    var t = ctx.currentTime + 0.006;
    tone(t, 1318.5, 0.09, 0.16, 'sine');
    tone(t + 0.065, 1760, 0.16, 0.15, 'sine');
  }

  function passJingle() {
    var t = ctx.currentTime + 0.02;
    var seq = [['C5', 0], ['E5', 0.1], ['G5', 0.2], ['A5', 0.3], ['C6', 0.42], ['E6', 0.56], ['G6', 0.72]];
    for (var i = 0; i < seq.length; i++) {
      tone(t + seq[i][1], N[seq[i][0]], 0.42, 0.18, 'triangle');
      tone(t + seq[i][1], N[seq[i][0]] * 2, 0.22, 0.05, 'sine');
    }
    thump(t + 0.8, 130, 62, 0.8, 0.5);
    noiseHit(t + 0.8, 0.5, 0.16, 'bandpass', 900, 0.6);
    noiseHit(t + 0.82, 0.35, 0.1, 'highpass', 4200, 0.7);
  }

  function growl(vol, pit) {
    var t = ctx.currentTime + 0.01;
    vol = vol || 0.4; pit = pit || 1;
    var o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(120 * pit, t);
    o.frequency.linearRampToValueAtTime(70 * pit, t + 0.6);
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    var trem = ctx.createOscillator(); trem.frequency.value = 19;
    var tg = ctx.createGain(); tg.gain.value = 0.14;
    trem.connect(tg); tg.connect(g.gain);
    o.connect(lp); lp.connect(g); g.connect(sfxBus);
    o.start(t); trem.start(t); o.stop(t + 0.8); trem.stop(t + 0.8);
  }

  function failSfx() {
    var t = ctx.currentTime + 0.01;
    var seq = [['G4', 0], ['E4', 0.16], ['D4', 0.32], ['C4', 0.5], ['A3', 0.72]];
    for (var i = 0; i < seq.length; i++) tone(t + seq[i][1], N[seq[i][0]], 0.34, 0.16, 'triangle');
    growl(0.5, 0.92);
    thump(t, 80, 40, 0.3, 0.7);
  }

  function reviveSfx() {
    var t = ctx.currentTime + 0.01;
    thump(t, 100, 34, 0.45, 0.9);
    chime(['G5', 'C6', 'E6'], 0.07, 0.4, 0.16, 'triangle');
    // 一串万响
    for (var i = 0; i < 9; i++) {
      (function (delay, k) {
        window.setTimeout(function () {
          safe(function () {
            if (!audioReady || muted) return;
            noiseHit(ctx.currentTime, 0.1, 0.42 + k * 0.02, 'bandpass', rand(900, 1900), 0.8);
            noiseHit(ctx.currentTime, 0.06, 0.36, 'highpass', rand(2600, 5000), 0.8);
            if (k % 2 === 0) thump(ctx.currentTime, 140, 50, 0.12, 0.5);
          });
        }, 40 + i * 62);
      })(i * 0.06, i);
    }
  }

  function boostSfx() {
    var t = ctx.currentTime + 0.01;
    var seq = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'];
    for (var i = 0; i < seq.length; i++) tone(t + i * 0.055, N[seq[i]], 0.28, 0.16, 'square');
    thump(t + 0.3, 180, 60, 0.25, 0.55);
    noiseHit(t + 0.3, 0.28, 0.18, 'bandpass', 2200, 0.9);
  }

  function incenseSfx() {
    var t = ctx.currentTime + 0.01;
    chime(['G5', 'C6', 'D6'], 0.09, 0.5, 0.15, 'sine');
    noiseHit(t, 0.35, 0.14, 'bandpass', 1400, 1.2);
  }

  function fireworkSfx() {
    var t = ctx.currentTime + 0.005;
    thump(t, 150, 40, 0.3, 0.5);
    noiseHit(t, 0.28, 0.38, 'lowpass', 1400, 0.5);
    for (var i = 0; i < 6; i++) noiseHit(t + 0.05 + i * 0.045, 0.05, 0.2, 'highpass', rand(3500, 6500), 1);
  }

  function sheepSfx() {
    var t = ctx.currentTime + 0.01;
    var o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(340, t);
    o.frequency.linearRampToValueAtTime(300, t + 0.14);
    o.frequency.linearRampToValueAtTime(260, t + 0.34);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    var trem = ctx.createOscillator(); trem.frequency.value = 28;
    var tg = ctx.createGain(); tg.gain.value = 0.06;
    trem.connect(tg); tg.connect(g.gain);
    o.connect(lp); lp.connect(g); g.connect(sfxBus);
    o.start(t); trem.start(t); o.stop(t + 0.46); trem.stop(t + 0.46);
  }

  var SFX = {
    pop: function (d) { safe(function () { firecracker('normal', d && d.combo); }); },
    popGolden: function (d) { safe(function () { firecracker('golden', d && d.combo); }); },
    fuse: function () { safe(fuseHiss); },
    golden: function () { safe(goldenBoom); },
    pass: function () { safe(passJingle); },
    fail: function () { safe(failSfx); },
    growl: function (d) { safe(function () { growl(d && d.vol, d && d.pit); }); },
    coin: function () { safe(coinSfx); },
    click: function () { safe(function () { tone(ctx.currentTime + 0.005, 660, 0.045, 0.07, 'triangle'); }); },
    upgrade: function () { safe(function () { chime(['C5', 'E5', 'G5', 'C6'], 0.07, 0.34, 0.15, 'triangle'); }); },
    buyFail: function () { safe(function () { tone(ctx.currentTime + 0.005, 180, 0.16, 0.1, 'square'); }); },
    triple: function () { safe(function () { chime(['E5', 'G5', 'C6', 'E6'], 0.06, 0.32, 0.15, 'sine'); coinSfx(); }); },
    boost: function () { safe(boostSfx); },
    incense: function () { safe(incenseSfx); },
    revive: function () { safe(reviveSfx); },
    firework: function () { safe(fireworkSfx); },
    sheep: function () { safe(sheepSfx); },
    tick: function () {
      safe(function () {
        var w = wall();
        if (w - lastTickWall < 300) return;
        lastTickWall = w;
        tone(ctx.currentTime + 0.005, 1040, 0.06, 0.1, 'sine');
      });
    },
    toast: function () { safe(function () { chime(['A5', 'C6'], 0.06, 0.18, 0.08, 'sine'); }); }
  };

  var API = {
    unlock: unlock,
    sfx: function (name, data) { if (SFX[name] && !muted && audioReady) SFX[name](data); },
    setMuted: function (m) { muted = !!m; applyMute(); },
    isMuted: function () { return muted; },
    setMusicWanted: function (b) {
      musicWanted = !!b;
      if (musicWanted && !muted && !musicPaused) ensureMusic(); else stopMusic();
    },
    setMusicPaused: function (p) {
      musicPaused = !!p;
      if (musicPaused) stopMusic(); else if (musicWanted && !muted) ensureMusic();
    },
    isReady: function () { return audioReady; },
    debugInfo: function () {
      return { ready: audioReady, state: ctx ? ctx.state : 'none', muted: muted, musicOn: !!musicTimer, paused: musicPaused, wanted: musicWanted };
    }
  };

  window.NSP = window.NSP || {};
  window.NSP.Audio = API;
})();
