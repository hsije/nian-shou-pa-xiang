/* 年兽怕响 · 2D Canvas 自绘美术与粒子系统（全部矢量绘制，无位图/外链素材）
   画面逻辑尺寸 750×1334（9:16），舞台按 cover 方式适配任意竖屏/3:4/桌面。 */
(function () {
  'use strict';

  var DATA = window.NSP_DATA;
  var T = DATA.TUNING;
  var W = T.WORLD.W, H = T.WORLD.H;
  var FONT_TITLE = '"Kaiti SC","STKaiti","KaiTi","Noto Serif CJK SC","Songti SC","STSong",serif';
  var FONT_BODY = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  var FONT_NUM = '"DIN Alternate","Avenir Next Condensed","Arial Narrow","PingFang SC",sans-serif';

  // ---------------- 主题（5 关各有一版雪夜氛围） ----------------
  var THEMES = [
    { key: '灶糖小试', sky: ['#0a1638', '#1b2d63', '#34467f'], moon: ['#fff6dc', '#ffe2a4'], moonX: 150, moonY: 128, moonR: 44, moonA: 0.95,
      snow: 58, fireflies: 0, dawn: 0, stars: 90, crimson: '#e6a24a',
      lanterns: [['#ff7a52', '#e12a25', '#9c1018', '福'], ['#ff7a52', '#e12a25', '#9c1018', '年']], extras: [] },
    { key: '扫尘迎春', sky: ['#071331', '#152a5c', '#2c447b'], moon: ['#fff6dc', '#ffe2a4'], moonX: 602, moonY: 132, moonR: 40, moonA: 0.9,
      snow: 104, fireflies: 0, dawn: 0, stars: 100, crimson: '#e6a24a',
      lanterns: [['#ff7a52', '#e12a25', '#9c1018', '春'], ['#ff7a52', '#e12a25', '#9c1018', '福']],
      extras: [['#ffb860', '#f08a2c', '#b0601c', '祥', 214, 30, 24]] },
    { key: '除夕守岁', sky: ['#030920', '#0b1c46', '#1e3568'], moon: ['#fff6dc', '#ffe2a4'], moonX: 152, moonY: 124, moonR: 46, moonA: 1,
      snow: 86, fireflies: 0, dawn: 0, stars: 115, crimson: '#e6a24a',
      lanterns: [['#ff7a52', '#e12a25', '#9c1018', '年'], ['#ff7a52', '#e12a25', '#9c1018', '岁']], extras: [] },
    { key: '初一开门', sky: ['#241b4e', '#5b3264', '#a3525c'], moon: ['#fff0d0', '#ffd09a'], moonX: 604, moonY: 138, moonR: 42, moonA: 0.55,
      snow: 42, fireflies: 0, dawn: 1, stars: 48, crimson: '#ffb066',
      lanterns: [['#ff7a52', '#e12a25', '#9c1018', '新'], ['#ffe79b', '#f5b23c', '#b47a1c', '春']],
      extras: [['#ffe79b', '#f5b23c', '#b47a1c', '福', 214, 26, 24]] },
    { key: '元宵灯会', sky: ['#080f3d', '#1a1b5e', '#392f80'], moon: ['#fff8e2', '#ffe6b0'], moonX: 124, moonY: 128, moonR: 58, moonA: 1,
      snow: 34, fireflies: 20, dawn: 0, stars: 110, crimson: '#ffc06a',
      lanterns: [['#ff7a52', '#e12a25', '#9c1018', '元'], ['#ff7a52', '#e12a25', '#9c1018', '宵']],
      extras: [['#ffb860', '#f08a2c', '#b0601c', '灯', 86, 18, 26], ['#ffa0b8', '#f0587a', '#a82c50', '花', 214, 30, 22], ['#c49cff', '#8a5ee0', '#54349a', '好', 538, 30, 22], ['#ffe79b', '#f5b23c', '#b47a1c', '月', 666, 16, 26]] }
  ];

  // ---------------- 模块状态 ----------------
  var canvas = null, ctx = null;
  var dpr = 1, cssW = 0, cssH = 0, baseScale = 1, offX = 0, offY = 0;
  var backdrop = null, theme = THEMES[0], themeIdx = -1;
  var sprites = {};
  var snow = [], fireflies = [], lanterns = [];
  var parts = [], floats = [];
  var animT = 0;
  var shakeAmp = 0, flashA = 0, flashRGB = '255,240,210';
  var beastMode = 'idle', beastModeAt = 0;
  var view = { state: 'ready', progress: 0, finaleTitle: false, finaleSub: '' };
  var crackers = [];
  var finale = { active: false, t: 0, next: 0, left: 0 };
  var FW_COLORS = ['255,206,96', '255,96,86', '255,150,196', '112,222,255', '150,255,176', '196,156,255', '255,168,72'];
  var CONFETTI = ['#ff4d4d', '#ffd166', '#fff3d6', '#ff8fa3', '#ff9f43', '#ff2e2e', '#ffe08a'];
  var reduceMotion = false;

  // ---------------- 工具 ----------------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOutBack(t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function wallNow() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); }

  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function ell(g, cx, cy, rx, ry, rot) { g.beginPath(); g.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2); }
  function lgrad(g, x0, y0, x1, y1, stops) {
    var gr = g.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function rgrad(g, cx, cy, r0, r1, stops) {
    var gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function glow(g, cx, cy, r, stops, comp, sx, sy) {
    g.save();
    if (comp) g.globalCompositeOperation = comp;
    if (sx) { g.translate(cx, cy); g.scale(sx, sy || sx); g.translate(-cx, -cy); }
    g.fillStyle = rgrad(g, cx, cy, 0, r, stops);
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function starPath(g, x, y, r1, r2, n, rot) {
    g.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (i * Math.PI / n) + (rot || 0);
      var rr = i % 2 === 0 ? r1 : r2;
      if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }
  function goldText(g, text, x, y, size, opts) {
    opts = opts || {};
    g.save();
    g.font = (opts.weight || 800) + ' ' + size + 'px ' + (opts.font || FONT_TITLE);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (opts.stroke) {
      g.lineJoin = 'round'; g.strokeStyle = opts.stroke; g.lineWidth = opts.strokeW || size * 0.12;
      g.strokeText(text, x, y);
    }
    var gr = g.createLinearGradient(0, y - size * 0.62, 0, y + size * 0.62);
    gr.addColorStop(0, opts.c0 || '#fffbe8');
    gr.addColorStop(0.45, opts.c1 || '#ffe08a');
    gr.addColorStop(1, opts.c2 || '#f0a035');
    g.fillStyle = gr;
    g.fillText(text, x, y);
    g.restore();
  }

  // ---------------- 背景：天空/星/月/远山 ----------------
  function drawSky(g, th) {
    g.fillStyle = lgrad(g, 0, 0, 0, 700, [[0, th.sky[0]], [0.5, th.sky[1]], [1, th.sky[2]]]);
    g.fillRect(0, 0, W, 720);
    if (th.dawn) {
      glow(g, 375, 610, 560, [[0, 'rgba(255,150,90,0.46)'], [0.45, 'rgba(255,120,80,0.18)'], [1, 'rgba(255,120,80,0)']], 'lighter', 1, 0.62);
      glow(g, 375, 850, 420, [[0, 'rgba(255,170,110,0.28)'], [1, 'rgba(255,170,110,0)']], 'lighter', 1.6, 0.4);
    }
    // 地平线光晕
    glow(g, 375, 640, 520, [[0, 'rgba(255,150,90,0.16)'], [1, 'rgba(255,150,90,0)']], 'lighter', 1.2, 0.42);
  }

  function drawStars(g, th) {
    var rnd = mulberry32(20270206 + themeIdx * 13);
    for (var i = 0; i < th.stars; i++) {
      var x = rnd() * W, y = rnd() * 520, r = 0.7 + rnd() * 1.7, a = 0.25 + rnd() * 0.65;
      var dx = x - th.moonX, dy = y - th.moonY;
      if (Math.sqrt(dx * dx + dy * dy) < th.moonR * 2.4) continue;
      g.fillStyle = 'rgba(255,244,220,' + a.toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      if (r > 1.9) {
        g.strokeStyle = 'rgba(255,246,220,' + (a * 0.65).toFixed(2) + ')';
        g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(x - r * 3.2, y); g.lineTo(x + r * 3.2, y); g.moveTo(x, y - r * 3.2); g.lineTo(x, y + r * 3.2); g.stroke();
      }
    }
  }

  function drawMoon(g, th) {
    var a = th.moonA, mx = th.moonX, my = th.moonY, mr = th.moonR;
    glow(g, mx, my, mr * 5.2, [[0, 'rgba(255,236,190,' + (0.4 * a).toFixed(2) + ')'], [0.3, 'rgba(255,220,160,' + (0.18 * a).toFixed(2) + ')'], [1, 'rgba(255,220,160,0)']], 'lighter');
    g.save();
    g.globalAlpha = a;
    g.fillStyle = rgrad(g, mx - mr * 0.3, my - mr * 0.35, mr * 0.1, mr * 1.15, [[0, th.moon[0]], [1, th.moon[1]]]);
    g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(180,140,90,0.12)';
    g.beginPath(); g.arc(mx - mr * 0.28, my - mr * 0.16, mr * 0.24, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + mr * 0.3, my + mr * 0.22, mr * 0.17, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + mr * 0.05, my + mr * 0.45, mr * 0.1, 0, Math.PI * 2); g.fill();
    g.restore();
    // 云
    g.save();
    g.globalAlpha = 0.5;
    cloud(g, mx + mr * 1.5, my + mr * 0.5, mr * 3.4, mr * 0.62, 0.16);
    cloud(g, mx - mr * 1.7, my + mr * 0.85, mr * 3.8, mr * 0.55, 0.13);
    cloud(g, 560, 210, 190, 26, 0.08);
    cloud(g, 190, 330, 220, 24, 0.07);
    g.restore();
  }
  function cloud(g, x, y, w, h, a) {
    g.save();
    g.translate(x, y); g.scale(w, h);
    var gr = g.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    gr.addColorStop(0, 'rgba(180,198,238,' + a + ')');
    gr.addColorStop(1, 'rgba(180,198,238,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function drawFar(g, th) {
    // 远山
    function mountain(sign) {
      g.save();
      if (sign < 0) { g.translate(W, 0); g.scale(-1, 1); }
      g.fillStyle = lgrad(g, 0, 500, 0, 600, [[0, '#132550'], [1, '#0c1b40']]);
      g.beginPath();
      g.moveTo(-20, 600); g.lineTo(18, 548); g.quadraticCurveTo(62, 498, 104, 532);
      g.quadraticCurveTo(130, 500, 168, 534); g.quadraticCurveTo(205, 516, 238, 558);
      g.lineTo(250, 600); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(200,220,255,0.34)'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(30, 548); g.quadraticCurveTo(66, 506, 102, 536); g.stroke();
      g.beginPath(); g.moveTo(132, 512); g.quadraticCurveTo(150, 512, 166, 538); g.stroke();
      g.strokeStyle = 'rgba(8,16,40,0.5)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(80, 600); g.lineTo(70, 566); g.moveTo(150, 600); g.lineTo(158, 574); g.stroke();
      g.restore();
    }
    mountain(-1); mountain(1);
    // 远处屋舍（左侧）
    function farHouse(x, y, w, h) {
      // 屋身
      g.fillStyle = lgrad(g, 0, y, 0, y + h, [[0, '#182a56'], [1, '#0e1c40']]);
      g.fillRect(x + w * 0.14, y + h * 0.42, w * 0.72, h * 0.58);
      // 屋顶
      g.fillStyle = '#22365f';
      g.beginPath();
      g.moveTo(x - w * 0.06, y + h * 0.46); g.lineTo(x + w * 0.28, y + h * 0.1);
      g.lineTo(x + w * 0.72, y + h * 0.1); g.lineTo(x + w * 1.06, y + h * 0.46);
      g.closePath(); g.fill();
      // 雪顶
      g.strokeStyle = 'rgba(238,246,255,0.92)'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x - w * 0.04, y + h * 0.45); g.lineTo(x + w * 0.28, y + h * 0.1); g.lineTo(x + w * 0.72, y + h * 0.1); g.lineTo(x + w * 1.04, y + h * 0.45); g.stroke();
      g.fillStyle = 'rgba(238,246,255,0.92)';
      rrect(g, x + w * 0.26, y + h * 0.06, w * 0.48, 9, 4); g.fill();
      // 暖窗
      for (var i = 0; i < 2; i++) {
        var wx = x + w * (0.24 + i * 0.34), wy = y + h * 0.58;
        glow(g, wx + 12, wy + 12, 34, [[0, 'rgba(255,190,100,0.5)'], [1, 'rgba(255,190,100,0)']], 'lighter');
        g.fillStyle = '#ffcf7a'; g.fillRect(wx, wy, 22, 24);
        g.strokeStyle = 'rgba(110,50,20,0.75)'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(wx + 11, wy); g.lineTo(wx + 11, wy + 24); g.moveTo(wx, wy + 12); g.lineTo(wx + 22, wy + 12); g.stroke();
      }
    }
    farHouse(18, 506, 178, 96);
    farHouse(552, 502, 186, 100);
    // 远处小塔（右）
    g.save();
    g.translate(668, 0);
    g.fillStyle = '#15264e';
    g.fillRect(-22, 520, 44, 84);
    var tiers = [[506, 62, 18], [524, 52, 12], [542, 42, 8]];
    for (var k = 0; k < tiers.length; k++) {
      var ty = tiers[k][0], tw = tiers[k][1], thh = tiers[k][2];
      g.fillStyle = '#243760';
      g.beginPath(); g.moveTo(-tw, ty + thh); g.lineTo(-tw * 0.42, ty); g.lineTo(tw * 0.42, ty); g.lineTo(tw, ty + thh); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(238,246,255,0.88)'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-tw * 0.95, ty + thh); g.lineTo(-tw * 0.42, ty); g.lineTo(tw * 0.42, ty); g.lineTo(tw * 0.95, ty + thh); g.stroke();
    }
    g.fillStyle = '#ffcf7a';
    glow(g, 0, 566, 26, [[0, 'rgba(255,190,100,0.55)'], [1, 'rgba(255,190,100,0)']], 'lighter');
    g.fillRect(-7, 556, 14, 20);
    g.restore();
  }

  // ---------------- 背景：雪地 ----------------
  function drawGround(g, th) {
    g.fillStyle = lgrad(g, 0, 836, 0, H, [[0, '#dde9fb'], [0.22, '#cddcf4'], [0.5, '#b3c6e8'], [0.78, '#93a9d2'], [1, '#7389b8']]);
    g.fillRect(0, 840, W, H - 840);
    // 雪面起伏的蓝影
    g.save();
    g.fillStyle = 'rgba(110,135,190,0.22)';
    ell(g, 160, 980, 150, 26, -0.05); g.fill();
    ell(g, 600, 1010, 160, 28, 0.06); g.fill();
    ell(g, 370, 1170, 260, 34); g.fill();
    ell(g, 140, 1260, 200, 42, 0.04); g.fill();
    ell(g, 640, 1300, 180, 40); g.fill();
    g.restore();
    // 雪面细闪
    var rnd = mulberry32(5527 + themeIdx);
    for (var i = 0; i < 46; i++) {
      var x = 30 + rnd() * 690, y = 890 + rnd() * 400, a = 0.25 + rnd() * 0.5;
      g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, 0.8 + rnd() * 1.5, 0, Math.PI * 2); g.fill();
    }
    // 年兽脚印（从右后方延伸）
    g.save();
    g.fillStyle = 'rgba(96,120,180,0.34)';
    var tracks = [[708, 902, 10, 7], [680, 922, 11, 7.6], [650, 944, 12, 8], [616, 962, 13, 8.6]];
    for (var k = 0; k < tracks.length; k++) {
      var tr = tracks[k];
      ell(g, tr[0], tr[1], tr[2], tr[3], 0.5); g.fill();
      ell(g, tr[0] + 12, tr[1] + 8, tr[2] * 0.55, tr[3] * 0.6, 0.5); g.fill();
    }
    g.restore();
  }

  // ---------------- 背景：院墙/花窗/小羊 ----------------
  function drawWallSide(g, side) {
    var x0 = side < 0 ? -20 : 540, x1 = side < 0 ? 222 : 770;
    var w = x1 - x0;
    // 墙体
    g.fillStyle = lgrad(g, 0, 590, 0, 880, [[0, '#7c2b2f'], [0.55, '#631f26'], [1, '#47141c']]);
    g.fillRect(x0, 592, w, 280);
    // 砖缝
    g.save();
    g.strokeStyle = 'rgba(20,6,8,0.24)'; g.lineWidth = 2;
    for (var y = 630; y < 866; y += 30) {
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      for (var bx = x0 + ((y / 30) % 2 ? 30 : 0); bx < x1; bx += 64) {
        g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y + 30); g.stroke();
      }
    }
    g.restore();
    // 墙面暖光
    glow(g, side < 0 ? 108 : 644, 730, 150, [[0, 'rgba(255,170,90,0.28)'], [1, 'rgba(255,170,90,0)']], 'lighter', 1, 1);
    // 花窗
    var wx0 = side < 0 ? 56 : 598, wy0 = 660, ww = 94, wh = 112;
    // 窗框
    g.fillStyle = '#2c1512';
    rrect(g, wx0 - 8, wy0 - 8, ww + 16, wh + 16, 10); g.fill();
    g.fillStyle = lgrad(g, 0, wy0, 0, wy0 + wh, [[0, '#fff0c0'], [0.5, '#ffd27a'], [1, '#f5a03c']]);
    rrect(g, wx0, wy0, ww, wh, 4); g.fill();
    // 窗棂
    g.save();
    g.strokeStyle = '#5a2418'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(wx0 + ww / 3, wy0); g.lineTo(wx0 + ww / 3, wy0 + wh);
    g.moveTo(wx0 + ww * 2 / 3, wy0); g.lineTo(wx0 + ww * 2 / 3, wy0 + wh);
    g.moveTo(wx0, wy0 + wh / 3); g.lineTo(wx0 + ww, wy0 + wh / 3);
    g.moveTo(wx0, wy0 + wh * 2 / 3); g.lineTo(wx0 + ww, wy0 + wh * 2 / 3);
    g.stroke();
    // 窗格小菱形
    g.fillStyle = 'rgba(180,60,40,0.55)';
    g.beginPath();
    g.moveTo(wx0 + ww / 2, wy0 + wh / 2 - 9); g.lineTo(wx0 + ww / 2 + 8, wy0 + wh / 2); g.lineTo(wx0 + ww / 2, wy0 + wh / 2 + 9); g.lineTo(wx0 + ww / 2 - 8, wy0 + wh / 2); g.closePath(); g.fill();
    g.restore();
    // 窗台积雪
    g.fillStyle = '#eef4ff';
    rrect(g, wx0 - 14, wy0 + wh + 6, ww + 28, 14, 7); g.fill();
    g.fillStyle = 'rgba(150,175,220,0.6)';
    rrect(g, wx0 - 10, wy0 + wh + 16, ww + 20, 6, 3); g.fill();
    // 墙帽（青瓦 + 雪）
    g.fillStyle = '#24345e';
    rrect(g, x0, 592, w, 18, 6); g.fill();
    g.fillStyle = lgrad(g, 0, 572, 0, 616, [[0, '#ffffff'], [0.6, '#e7f0ff'], [1, '#b8cbe9']]);
    g.beginPath();
    g.moveTo(x0, 600);
    g.quadraticCurveTo(x0 + w * 0.16, 570, x0 + w * 0.36, 584);
    g.quadraticCurveTo(x0 + w * 0.52, 566, x0 + w * 0.7, 586);
    g.quadraticCurveTo(x0 + w * 0.86, 572, x1, 598);
    g.lineTo(x1, 612); g.lineTo(x0, 612); g.closePath(); g.fill();
    // 瓦当
    g.fillStyle = '#1b2a50';
    for (var tx = x0 + 14; tx < x1; tx += 30) { g.beginPath(); g.arc(tx, 612, 7, 0, Math.PI); g.fill(); }
  }

  function drawSheep(g) {
    // 2027 丁未羊年彩蛋：趴墙探头的小绵羊
    g.save();
    // 身体羊毛团
    g.fillStyle = '#f6ecd6';
    var wool = [[112, 586, 36, 28], [86, 574, 20, 20], [138, 572, 22, 22], [100, 562, 20, 18], [126, 560, 20, 18]];
    for (var i = 0; i < wool.length; i++) { ell(g, wool[i][0], wool[i][1], wool[i][2], wool[i][3]); g.fill(); }
    g.fillStyle = 'rgba(190,160,120,0.28)';
    ell(g, 112, 600, 34, 12); g.fill();
    // 耳朵
    g.fillStyle = '#ffd7b0';
    ell(g, 80, 542, 14, 8, -0.5); g.fill();
    ell(g, 144, 542, 14, 8, 0.5); g.fill();
    // 羊角
    g.strokeStyle = '#e8b04a'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(86, 534); g.bezierCurveTo(66, 520, 70, 498, 92, 502); g.stroke();
    g.beginPath(); g.moveTo(138, 534); g.bezierCurveTo(158, 520, 154, 498, 132, 502); g.stroke();
    g.strokeStyle = 'rgba(120,70,20,0.4)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(82, 522); g.lineTo(88, 528); g.moveTo(74, 510); g.lineTo(82, 512); g.stroke();
    // 头
    g.fillStyle = '#fff3dc';
    ell(g, 112, 548, 28, 26); g.fill();
    // 头顶羊毛
    g.fillStyle = '#fffaf0';
    var tufts = [[98, 524, 12], [112, 520, 13], [126, 525, 11], [90, 532, 9]];
    for (var k = 0; k < tufts.length; k++) { g.beginPath(); g.arc(tufts[k][0], tufts[k][1], tufts[k][2], 0, Math.PI * 2); g.fill(); }
    // 五官
    g.fillStyle = '#3a2418';
    ell(g, 101, 548, 3.4, 4.2); g.fill(); ell(g, 123, 548, 3.4, 4.2); g.fill();
    g.fillStyle = '#fff'; ell(g, 102.4, 546.6, 1.1, 1.1); g.fill(); ell(g, 124.4, 546.6, 1.1, 1.1); g.fill();
    g.fillStyle = 'rgba(255,140,130,0.5)';
    ell(g, 93, 559, 7, 4.4); g.fill(); ell(g, 131, 559, 7, 4.4); g.fill();
    g.fillStyle = '#ffb29a';
    g.beginPath(); g.moveTo(106, 556); g.lineTo(118, 556); g.lineTo(112, 563); g.closePath(); g.fill();
    g.strokeStyle = '#5a3a28'; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(112, 563); g.quadraticCurveTo(107, 566, 104, 563); g.moveTo(112, 563); g.quadraticCurveTo(117, 566, 120, 563); g.stroke();
    // 红围巾 + 金铃
    g.strokeStyle = '#d7262b'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(84, 576); g.quadraticCurveTo(112, 590, 140, 576); g.stroke();
    g.strokeStyle = 'rgba(255,215,140,0.85)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(86, 579); g.quadraticCurveTo(112, 592, 138, 579); g.stroke();
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(112, 594, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a4a12'; g.beginPath(); g.arc(112, 597, 2.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a4a12'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(112, 590); g.lineTo(112, 600); g.stroke();
    // 咩~ 2027
    g.save();
    g.font = '700 22px ' + FONT_TITLE;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,14,38,0.8)'; g.lineWidth = 5;
    g.strokeText('咩~ 2027', 108, 494);
    g.fillStyle = '#ffe9b8';
    g.fillText('咩~ 2027', 108, 494);
    g.restore();
    g.restore();
  }

  // ---------------- 背景：福字门楼与春联 ----------------
  function drawCouplet(g, x, y, w, h, text) {
    g.save();
    g.fillStyle = lgrad(g, 0, y, 0, y + h, [[0, '#e02f2f'], [0.5, '#bd1b22'], [1, '#8a1018']]);
    rrect(g, x, y, w, h, 6); g.fill();
    g.strokeStyle = 'rgba(255,214,130,0.9)'; g.lineWidth = 3; rrect(g, x, y, w, h, 6); g.stroke();
    g.strokeStyle = 'rgba(255,214,130,0.38)'; g.lineWidth = 1.6; rrect(g, x + 5, y + 5, w - 10, h - 10, 4); g.stroke();
    // 顶部小菱形
    g.fillStyle = 'rgba(255,214,130,0.9)';
    starPath(g, x + w / 2, y + 24, 7, 3.2, 4, Math.PI / 4); g.fill();
    starPath(g, x + w / 2, y + h - 24, 7, 3.2, 4, Math.PI / 4); g.fill();
    g.font = '700 39px ' + FONT_TITLE;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var startY = y + 56, step = (h - 112) / Math.max(1, text.length - 1);
    for (var i = 0; i < text.length; i++) {
      var cy = startY + i * step;
      g.fillStyle = 'rgba(70,8,10,0.55)';
      g.fillText(text[i], x + w / 2 + 1.5, cy + 2.5);
      g.fillStyle = '#ffe4a4';
      g.fillText(text[i], x + w / 2, cy);
    }
    g.restore();
  }

  function drawGate(g, th) {
    var cx = 375;
    // ---- 门楼屋顶 ----
    g.save();
    g.fillStyle = lgrad(g, 0, 280, 0, 356, [[0, '#2c3f6e'], [0.6, '#1a2a54'], [1, '#0e1938']]);
    g.beginPath();
    g.moveTo(180, 340); g.quadraticCurveTo(206, 330, 224, 306);
    g.lineTo(258, 284); g.lineTo(492, 284); g.lineTo(526, 306);
    g.quadraticCurveTo(544, 330, 570, 340);
    g.lineTo(556, 354); g.lineTo(194, 354); g.closePath(); g.fill();
    // 瓦垄
    g.strokeStyle = 'rgba(6,12,34,0.55)'; g.lineWidth = 2.6;
    for (var tx = 232; tx <= 520; tx += 17) {
      var k = (tx - cx) / 145;
      g.beginPath(); g.moveTo(tx - k * 2, 290); g.quadraticCurveTo(tx + k * 4, 322, tx, 350); g.stroke();
    }
    // 瓦当
    g.fillStyle = '#101d42';
    for (var ex = 204; ex <= 546; ex += 19) { g.beginPath(); g.arc(ex, 352, 6.5, 0, Math.PI); g.fill(); }
    // 雪顶
    g.strokeStyle = '#f0f6ff'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(182, 336); g.quadraticCurveTo(208, 324, 228, 300); g.quadraticCurveTo(246, 280, 268, 278); g.lineTo(482, 278); g.quadraticCurveTo(504, 280, 522, 300); g.quadraticCurveTo(542, 324, 568, 336); g.stroke();
    g.strokeStyle = 'rgba(160,184,226,0.65)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(190, 346); g.lineTo(268, 290); g.moveTo(560, 346); g.lineTo(482, 290); g.stroke();
    g.fillStyle = '#f0f6ff';
    [250, 300, 375, 450, 500].forEach(function (px) { ell(g, px, 276, 16, 8); g.fill(); });
    // 屋脊宝珠
    glow(g, cx, 270, 26, [[0, 'rgba(255,210,120,0.8)'], [1, 'rgba(255,210,120,0)']], 'lighter');
    g.fillStyle = lgrad(g, 0, 258, 0, 284, [[0, '#fff3c2'], [1, '#d9942c']]);
    g.beginPath(); g.arc(cx, 271, 9, 0, Math.PI * 2); g.fill();
    // 冰凌
    g.fillStyle = 'rgba(218,234,255,0.8)';
    [[238, 8], [288, 13], [336, 7], [414, 11], [470, 8], [512, 12]].forEach(function (ic) {
      g.beginPath(); g.moveTo(ic[0] - 3, 354); g.lineTo(ic[0] + 3, 354); g.lineTo(ic[0], 354 + ic[1]); g.closePath(); g.fill();
    });
    g.restore();

    // ---- 匾额 ----
    g.save();
    g.fillStyle = '#0c1838'; rrect(g, 300, 360, 150, 42, 8); g.fill();
    g.strokeStyle = '#ffd27a'; g.lineWidth = 3; rrect(g, 300, 360, 150, 42, 8); g.stroke();
    g.strokeStyle = 'rgba(255,210,122,0.4)'; g.lineWidth = 1.4; rrect(g, 306, 366, 138, 30, 5); g.stroke();
    goldText(g, '岁', 341, 382, 29, { stroke: 'rgba(50,10,10,0.7)', strokeW: 4 });
    goldText(g, '安', 409, 382, 29, { stroke: 'rgba(50,10,10,0.7)', strokeW: 4 });
    g.fillStyle = '#ffd27a';
    starPath(g, 318, 381, 5, 2.2, 4, Math.PI / 4); g.fill();
    starPath(g, 432, 381, 5, 2.2, 4, Math.PI / 4); g.fill();
    g.restore();

    // ---- 门柱/门框 ----
    g.fillStyle = lgrad(g, 0, 420, 0, 870, [[0, '#a12227'], [0.5, '#7c181e'], [1, '#571016']]);
    g.fillRect(220, 424, 40, 438);
    g.fillRect(490, 424, 40, 438);
    // 柱金边
    g.fillStyle = 'rgba(255,214,130,0.75)';
    g.fillRect(228, 430, 4, 424); g.fillRect(488, 430, 4, 424);
    // 柱子装饰
    g.strokeStyle = 'rgba(255,214,130,0.32)'; g.lineWidth = 2;
    [500, 640, 780].forEach(function (py) { g.beginPath(); g.moveTo(232, py); g.lineTo(262, py); g.moveTo(524, py); g.lineTo(554, py); g.stroke(); });
    // 门楣/横梁
    g.fillStyle = lgrad(g, 0, 404, 0, 432, [[0, '#7f1a20'], [0.5, '#6a141a'], [1, '#450c12']]);
    g.fillRect(214, 404, 322, 28);
    g.fillStyle = 'rgba(255,214,130,0.8)';
    g.fillRect(214, 406, 322, 3); g.fillRect(214, 426, 322, 3);
    for (var lx = 240; lx <= 510; lx += 34) { starPath(g, lx, 418, 5, 2.2, 4, Math.PI / 4); g.fill(); }
    // 门洞暗底
    g.fillStyle = '#3a0f14';
    g.fillRect(258, 430, 234, 420);
    // 两扇门
    var doorGrad = lgrad(g, 0, 430, 0, 850, [[0, '#ea3a33'], [0.35, '#cf2426'], [0.75, '#a51820'], [1, '#7d1018']]);
    g.fillStyle = doorGrad;
    rrect(g, 260, 432, 113, 416, 4); g.fill();
    rrect(g, 377, 432, 113, 416, 4); g.fill();
    // 木纹
    g.save();
    g.strokeStyle = 'rgba(70,8,10,0.22)'; g.lineWidth = 2.4;
    for (var px = 276; px < 490; px += 22) { if (px > 370 && px < 380) continue; g.beginPath(); g.moveTo(px, 436); g.lineTo(px, 844); g.stroke(); }
    g.restore();
    // 门扇高光
    g.fillStyle = 'rgba(255,255,255,0.07)';
    rrect(g, 266, 438, 30, 400, 8); g.fill();
    rrect(g, 383, 438, 30, 400, 8); g.fill();
    // 上下金饰带
    g.fillStyle = lgrad(g, 0, 0, 0, 1, [[0, '#ffe49a'], [1, '#c98a2a']]);
    g.fillStyle = lgrad(g, 0, 432, 0, 446, [[0, '#fff0b8'], [1, '#d99a35']]);
    g.fillRect(262, 434, 226, 10);
    g.fillRect(262, 830, 226, 12);
    g.fillStyle = 'rgba(90,40,10,0.5)';
    for (var dx = 274; dx < 488; dx += 18) { g.beginPath(); g.arc(dx, 439, 2.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(dx, 836, 2.6, 0, Math.PI * 2); g.fill(); }
    // 门钉
    var studYs = [456, 486, 516, 668, 698, 728, 758, 788, 814];
    var leftXs = [282, 309, 336], rightXs = [414, 441, 468];
    for (var sy = 0; sy < studYs.length; sy++) {
      for (var sx = 0; sx < 3; sx++) {
        drawStud(g, leftXs[sx], studYs[sy], 4.4);
        drawStud(g, rightXs[sx], studYs[sy], 4.4);
      }
    }
    // 门环
    drawKnocker(g, 318, 686); drawKnocker(g, 432, 686);
    // 门缝光
    g.strokeStyle = 'rgba(255,220,150,0.4)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(375, 446); g.lineTo(375, 830); g.stroke();
    // 福字菱形
    g.save();
    g.translate(375, 578);
    g.rotate(Math.PI / 4);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = lgrad(g, -70, -70, 70, 70, [[0, '#ff5a40'], [0.5, '#e22c2c'], [1, '#b01822']]);
    rrect(g, -66, -66, 132, 132, 8); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = '#ffdf9a'; g.lineWidth = 5; rrect(g, -66, -66, 132, 132, 8); g.stroke();
    g.strokeStyle = 'rgba(255,223,154,0.55)'; g.lineWidth = 1.8; rrect(g, -56, -56, 112, 112, 5); g.stroke();
    g.restore();
    g.save();
    g.translate(375, 578);
    g.font = '700 96px ' + FONT_TITLE;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.shadowColor = 'rgba(60,8,8,0.55)'; g.shadowBlur = 6; g.shadowOffsetY = 4;
    g.strokeStyle = '#7c1a12'; g.lineWidth = 7; g.strokeText('福', 0, 4);
    g.shadowColor = 'transparent';
    var fg = g.createLinearGradient(0, -52, 0, 56);
    fg.addColorStop(0, '#fffbe6'); fg.addColorStop(0.45, '#ffe39a'); fg.addColorStop(1, '#ffb63c');
    g.fillStyle = fg; g.fillText('福', 0, 4);
    g.restore();

    // 门槛与台阶
    g.fillStyle = '#b9c6dd';
    rrect(g, 244, 850, 262, 18, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    rrect(g, 248, 848, 254, 7, 4); g.fill();
    g.fillStyle = lgrad(g, 0, 868, 0, 898, [[0, '#e8eefb'], [1, '#b6c6e2']]);
    rrect(g, 224, 868, 302, 26, 8); g.fill();
    g.fillStyle = 'rgba(140,160,205,0.5)';
    rrect(g, 238, 886, 274, 8, 4); g.fill();

    // 春联
    drawCouplet(g, 160, 430, 52, 388, '爆竹声声辞旧岁');
    drawCouplet(g, 538, 430, 52, 388, '梅花朵朵报新春');
  }
  function drawStud(g, x, y, r) {
    g.fillStyle = 'rgba(80,10,10,0.55)'; g.beginPath(); g.arc(x + 1, y + 1.6, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgrad(g, x - 1.2, y - 1.4, 0.3, r * 1.5, [[0, '#fff6cf'], [0.55, '#ffd27a'], [1, '#c98a2a']]);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  function drawKnocker(g, x, y) {
    g.save();
    g.strokeStyle = 'rgba(60,10,10,0.6)'; g.lineWidth = 9; g.beginPath(); g.arc(x + 1.5, y + 2.5, 17, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = lgrad(g, x - 18, y - 18, x + 18, y + 18, [[0, '#fff3c2'], [0.5, '#ffce62'], [1, '#b8791c']]);
    g.lineWidth = 7; g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.stroke();
    g.fillStyle = rgrad(g, x - 3, y - 4, 1, 12, [[0, '#fff6cf'], [0.6, '#ffd27a'], [1, '#c98a2a']]);
    g.beginPath(); g.arc(x, y - 2, 9, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // ---------------- 背景：屋檐 ----------------
  function drawEave(g, th) {
    // 檐下暖光
    glow(g, 375, 160, 330, [[0, 'rgba(255,170,90,0.28)'], [0.5, 'rgba(255,150,80,0.1)'], [1, 'rgba(255,150,80,0)']], 'lighter', 1.5, 0.6);
    // 屋顶主体
    g.fillStyle = lgrad(g, 0, 50, 0, 146, [[0, '#31446f'], [0.5, '#1e2f59'], [1, '#0d1937']]);
    g.beginPath();
    g.moveTo(-26, 102); g.quadraticCurveTo(2, 88, 28, 62); g.lineTo(722, 62);
    g.quadraticCurveTo(748, 88, 776, 102); g.lineTo(760, 140);
    g.quadraticCurveTo(700, 148, 656, 146); g.lineTo(94, 146);
    g.quadraticCurveTo(50, 148, -10, 140); g.closePath(); g.fill();
    // 瓦垄
    g.strokeStyle = 'rgba(5,10,30,0.55)'; g.lineWidth = 3.4;
    for (var tx = 34; tx <= 720; tx += 32) {
      var k = (tx - 375) / 350;
      g.beginPath(); g.moveTo(tx - k * 8, 68); g.quadraticCurveTo(tx + k * 6, 110, tx, 146); g.stroke();
      g.strokeStyle = 'rgba(150,178,232,0.14)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(tx - k * 8 + 5, 72); g.quadraticCurveTo(tx + k * 6 + 5, 110, tx + 5, 142); g.stroke();
      g.strokeStyle = 'rgba(5,10,30,0.55)'; g.lineWidth = 3.4;
    }
    // 瓦当
    for (var ex = 44; ex <= 712; ex += 32) {
      g.fillStyle = '#0f1b3c';
      g.beginPath(); g.arc(ex, 146, 9, 0, Math.PI); g.fill();
      g.strokeStyle = 'rgba(180,205,245,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.arc(ex, 145, 9, 0.15, Math.PI - 0.15); g.stroke();
      g.fillStyle = 'rgba(240,247,255,0.9)';
      g.beginPath(); g.arc(ex, 143, 5, Math.PI, 0); g.fill();
    }
    // 雪顶
    g.save();
    g.strokeStyle = '#9fb4d8'; g.lineWidth = 27; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-22, 100); g.quadraticCurveTo(4, 86, 30, 58); g.lineTo(720, 58); g.quadraticCurveTo(746, 86, 772, 100); g.stroke();
    g.strokeStyle = '#f4f8ff'; g.lineWidth = 21;
    g.beginPath(); g.moveTo(-22, 96); g.quadraticCurveTo(4, 82, 30, 54); g.lineTo(720, 54); g.quadraticCurveTo(746, 82, 772, 96); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(20, 62); g.quadraticCurveTo(140, 42, 300, 46); g.quadraticCurveTo(500, 36, 690, 52); g.stroke();
    g.fillStyle = '#f4f8ff';
    for (var bx = 30; bx < 730; bx += 46) { ell(g, bx + (bx % 3) * 4, 48 + Math.sin(bx) * 4, 17, 10); g.fill(); }
    g.restore();
    // 檐下梁枋
    g.fillStyle = lgrad(g, 0, 140, 0, 170, [[0, '#8a2024'], [0.5, '#67151b'], [1, '#3e0b11']]);
    g.fillRect(-10, 148, 770, 26);
    g.fillStyle = 'rgba(255,214,130,0.72)';
    g.fillRect(-10, 150, 770, 3); g.fillRect(-10, 169, 770, 3);
    // 梁上金饰
    g.fillStyle = 'rgba(255,214,130,0.85)';
    for (var dx2 = 44; dx2 <= 720; dx2 += 52) { starPath(g, dx2, 160, 6, 2.6, 4, Math.PI / 4); g.fill(); }
    // 斗拱
    g.fillStyle = '#4d0f15';
    [40, 375, 710].forEach(function (bx2) {
      rrect(g, bx2 - 26, 172, 52, 12, 4); g.fill();
      rrect(g, bx2 - 16, 182, 32, 10, 4); g.fill();
      g.fillStyle = '#ffcf6b'; g.beginPath(); g.arc(bx2, 178, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4d0f15';
    });
    // 冰凌
    g.fillStyle = 'rgba(214,232,255,0.82)';
    for (var ix = 40; ix < 720; ix += 44) {
      var len = 8 + ((ix * 37) % 15);
      g.beginPath(); g.moveTo(ix - 3.5, 146); g.lineTo(ix + 3.5, 146); g.lineTo(ix + ((ix * 13) % 5) - 2, 146 + len); g.closePath(); g.fill();
    }
  }

  // ---------------- 前景雪堆 ----------------
  function drawFrontDrift(g, th) {
    g.save();
    g.fillStyle = lgrad(g, 0, 1150, 0, H, [[0, '#7f95c4'], [0.5, '#667cae'], [1, '#4d6295']]);
    g.beginPath();
    g.moveTo(-20, 1268);
    g.quadraticCurveTo(60, 1196, 150, 1216);
    g.quadraticCurveTo(230, 1232, 300, 1252);
    g.quadraticCurveTo(390, 1272, 480, 1246);
    g.quadraticCurveTo(570, 1220, 660, 1230);
    g.quadraticCurveTo(720, 1240, 770, 1272);
    g.lineTo(770, 1350); g.lineTo(-20, 1350); g.closePath(); g.fill();
    // 雪堆亮边
    g.strokeStyle = 'rgba(232,242,255,0.65)'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-10, 1264); g.quadraticCurveTo(60, 1198, 150, 1218);
    g.quadraticCurveTo(230, 1234, 300, 1254); g.quadraticCurveTo(390, 1274, 480, 1248);
    g.quadraticCurveTo(570, 1222, 660, 1232); g.quadraticCurveTo(720, 1242, 768, 1270);
    g.stroke();
    g.restore();
    // 两角松枝
    drawPine(g, 14, 1300, 1, th); drawPine(g, 736, 1306, -1, th);
  }
  function drawPine(g, x, y, dir, th) {
    g.save();
    g.translate(x, y); g.scale(dir * 0.92, 0.92);
    g.strokeStyle = '#0f2a2a'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(40, -24, 92, -38); g.stroke();
    g.strokeStyle = '#17423c'; g.lineWidth = 5;
    for (var i = 0; i < 7; i++) {
      var bx = 18 + i * 12, by = -8 - i * 4.4;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 12 + dir * 4, by - 22); g.moveTo(bx, by); g.lineTo(bx + 24, by - 12); g.stroke();
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 4, by - 22); g.stroke();
    }
    g.strokeStyle = 'rgba(236,244,255,0.92)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(30, -22); g.quadraticCurveTo(64, -36, 100, -44); g.stroke();
    g.fillStyle = 'rgba(236,244,255,0.92)';
    ell(g, 58, -36, 14, 6, -0.25); g.fill(); ell(g, 88, -44, 13, 5.5, -0.2); g.fill();
    g.restore();
  }

  // ---------------- 背景合图 ----------------
  function drawBackdropFor(g, th) {
    drawSky(g, th);
    drawStars(g, th);
    drawMoon(g, th);
    drawFar(g, th);
    drawGround(g, th);
    drawWallSide(g, -1);
    drawWallSide(g, 1);
    drawSheep(g);
    drawGate(g, th);
    drawEave(g, th);
    drawFrontDrift(g, th);
    // 暖光聚光（门、灯笼投在雪面）
    glow(g, 375, 930, 330, [[0, 'rgba(255,170,100,0.34)'], [0.5, 'rgba(255,150,90,0.12)'], [1, 'rgba(255,150,90,0)']], 'lighter', 1.25, 0.62);
    glow(g, 116, 960, 190, [[0, 'rgba(255,150,80,0.3)'], [1, 'rgba(255,150,80,0)']], 'lighter', 1, 0.7);
    glow(g, 626, 960, 190, [[0, 'rgba(255,150,80,0.3)'], [1, 'rgba(255,150,80,0)']], 'lighter', 1, 0.7);
    // 门口暖光
    glow(g, 375, 600, 280, [[0, 'rgba(255,160,80,0.22)'], [1, 'rgba(255,160,80,0)']], 'lighter');
    // 总体暗角
    g.save();
    g.fillStyle = rgrad(g, 375, 640, 340, 900, [[0, 'rgba(2,6,18,0)'], [0.65, 'rgba(2,6,18,0.08)'], [1, 'rgba(2,6,18,0.52)']]);
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  function buildBackdrop() {
    var bd = document.createElement('canvas');
    bd.width = 1500; bd.height = 2668;
    var g = bd.getContext('2d');
    g.scale(2, 2);
    drawBackdropFor(g, theme);
    backdrop = bd;
  }

  // ---------------- 动态：灯笼 ----------------
  function setupDecor() {
    var i, rnd = mulberry32(77001 + themeIdx * 31);
    lanterns = [];
    var mainX = [104, 632];
    for (i = 0; i < 2; i++) {
      var L = theme.lanterns[i];
      lanterns.push({ x: mainX[i], topY: 160, cord: 14, size: 42, colors: [L[0], L[1], L[2]], char: L[3], phase: i * 1.7 + 0.4, amp: 0.06 });
    }
    for (i = 0; i < theme.extras.length; i++) {
      var E = theme.extras[i];
      lanterns.push({ x: E[4], topY: 158, cord: E[5], size: E[6], colors: [E[0], E[1], E[2]], char: E[3], phase: 1 + i * 1.3, amp: 0.09 });
    }
    snow = [];
    for (i = 0; i < theme.snow; i++) {
      snow.push({
        x: rnd() * 800 - 25, y: rnd() * 1380 - 20,
        r: 0.9 + rnd() * 3.1, sp: 16 + rnd() * 48, drift: 8 + rnd() * 24,
        ph: rnd() * 6.28, a: 0.32 + rnd() * 0.56, front: rnd() < 0.2, big: rnd() < 0.18
      });
    }
    fireflies = [];
    for (i = 0; i < theme.fireflies; i++) {
      fireflies.push({ x: 50 + rnd() * 650, y: 620 + rnd() * 470, ph: rnd() * 6.28, sp: 0.5 + rnd() * 0.8, r: 1.2 + rnd() * 1.5, a: 0.5 + rnd() * 0.5 });
    }
  }

  function drawLantern(g, L, t) {
    var ang = Math.sin(t * 1.05 + L.phase) * L.amp;
    var S = L.size, cx = 0, cy = L.cord + S * 1.12;
    g.save();
    g.translate(L.x, L.topY);
    g.rotate(ang);
    // 光晕
    glow(g, 0, cy, S * 3.2, [[0, 'rgba(255,150,70,0.34)'], [0.45, 'rgba(255,130,60,0.12)'], [1, 'rgba(255,130,60,0)']], 'lighter');
    // 挂绳
    g.strokeStyle = '#3b2416'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L.cord); g.stroke();
    g.strokeStyle = 'rgba(255,214,130,0.65)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L.cord - 4); g.stroke();
    // 上金盖
    g.fillStyle = lgrad(g, -S * 0.5, 0, S * 0.5, 0, [[0, '#b67a24'], [0.45, '#ffe9a8'], [1, '#c98a2a']]);
    rrect(g, -S * 0.46, L.cord - 4, S * 0.92, S * 0.22, S * 0.08); g.fill();
    // 灯身
    var rx = S * 0.84, ry = S * 1.0;
    g.fillStyle = rgrad(g, cx - rx * 0.32, cy - ry * 0.36, rx * 0.1, rx * 1.75, [[0, L.colors[0]], [0.5, L.colors[1]], [1, L.colors[2]]]);
    ell(g, cx, cy, rx, ry); g.fill();
    // 灯骨
    g.strokeStyle = 'rgba(80,10,10,0.3)'; g.lineWidth = Math.max(1.4, S * 0.045);
    for (var k = -1; k <= 1; k++) {
      g.beginPath(); g.moveTo(cx, cy - ry * 0.94);
      g.bezierCurveTo(cx + k * rx * 1.3, cy - ry * 0.4, cx + k * rx * 1.3, cy + ry * 0.4, cx, cy + ry * 0.94);
      g.stroke();
    }
    // 高光
    g.fillStyle = 'rgba(255,255,255,0.22)';
    ell(g, cx - rx * 0.38, cy - ry * 0.38, rx * 0.24, ry * 0.4, -0.35); g.fill();
    // 字
    g.font = '700 ' + Math.round(S * 0.96) + 'px ' + FONT_TITLE;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(70,8,8,0.55)'; g.lineWidth = Math.max(2, S * 0.1);
    g.strokeText(L.char, cx, cy + S * 0.03);
    g.fillStyle = '#ffe9a8';
    g.fillText(L.char, cx, cy + S * 0.03);
    // 下金盖
    g.fillStyle = lgrad(g, -S * 0.5, 0, S * 0.5, 0, [[0, '#b67a24'], [0.45, '#ffe9a8'], [1, '#c98a2a']]);
    rrect(g, -S * 0.4, cy + ry * 0.9, S * 0.8, S * 0.2, S * 0.07); g.fill();
    // 流苏
    var ty0 = cy + ry * 0.9 + S * 0.2;
    g.strokeStyle = '#ffcf6b'; g.lineWidth = Math.max(2, S * 0.07); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, ty0); g.lineTo(0, ty0 + S * 0.34); g.stroke();
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(0, ty0 + S * 0.38, S * 0.1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d7262b'; g.lineWidth = Math.max(1.6, S * 0.055);
    for (var j = -2; j <= 2; j++) {
      g.beginPath(); g.moveTo(j * S * 0.09, ty0 + S * 0.44);
      g.quadraticCurveTo(j * S * 0.16 + Math.sin(t * 2 + j + L.phase) * S * 0.08, ty0 + S * 0.76, j * S * 0.12, ty0 + S * 1.12);
      g.stroke();
    }
    g.restore();
  }

  // ---------------- 年兽精灵（矢量预渲染） ----------------
  function drawLegShape(g, x, y, w, h, shade) {
    g.fillStyle = lgrad(g, x - w, y, x + w, y + h, [[0, shade ? '#2b376c' : '#3a4884'], [1, shade ? '#1b2450' : '#28346a']]);
    rrect(g, x - w / 2, y, w, h, w * 0.42); g.fill();
    ell(g, x, y + h - 4, w * 0.56, 13); g.fill();
    g.fillStyle = '#ffe6c4';
    for (var i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(x + i * w * 0.26 - 4, y + h + 5); g.lineTo(x + i * w * 0.26 + 4, y + h + 5); g.lineTo(x + i * w * 0.26 + 1, y + h + 15); g.closePath(); g.fill();
    }
  }
  function drawBeastVector(g, mode) {
    var scared = mode === 'scared', roar = mode === 'roar';
    // ---- 尾巴 ----
    g.save();
    g.strokeStyle = '#2a376e'; g.lineWidth = 34; g.lineCap = 'round';
    g.beginPath(); g.moveTo(420, 470); g.bezierCurveTo(492, 476, 528, 420, 508, 358); g.stroke();
    g.strokeStyle = '#3d4c8c'; g.lineWidth = 26;
    g.beginPath(); g.moveTo(420, 470); g.bezierCurveTo(492, 476, 528, 420, 508, 358); g.stroke();
    // 尾焰
    g.fillStyle = lgrad(g, 480, 300, 540, 380, [[0, '#ffb25a'], [0.55, '#ff8a3c'], [1, '#e2402c']]);
    g.beginPath();
    g.moveTo(486, 370); g.quadraticCurveTo(468, 330, 496, 292); g.quadraticCurveTo(506, 322, 530, 320);
    g.quadraticCurveTo(526, 300, 548, 280); g.quadraticCurveTo(548, 332, 520, 372); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,220,150,0.55)';
    g.beginPath(); g.moveTo(500, 352); g.quadraticCurveTo(498, 326, 508, 306); g.quadraticCurveTo(514, 330, 520, 344); g.closePath(); g.fill();
    g.restore();

    // ---- 后腿 ----
    drawLegShape(g, 208, 470, 62, 58, true);
    drawLegShape(g, 396, 470, 62, 58, true);

    // ---- 身体 ----
    g.fillStyle = rgrad(g, 270, 380, 20, 220, [[0, '#5b6cb8'], [0.5, '#3b4990'], [1, '#1d2756']]);
    ell(g, 300, 424, 140, 124); g.fill();
    // 肚皮
    g.fillStyle = rgrad(g, 300, 452, 8, 110, [[0, '#f2ecff'], [0.55, '#cfd9ff'], [1, '#9fb0e6']]);
    ell(g, 300, 452, 88, 78); g.fill();
    // 身体斑点
    g.fillStyle = 'rgba(255,190,120,0.35)';
    ell(g, 190, 420, 16, 11, -0.4); g.fill(); ell(g, 206, 452, 10, 8, -0.2); g.fill(); ell(g, 408, 438, 13, 10, 0.4); g.fill();

    // ---- 前腿 ----
    drawLegShape(g, 248, 496, 66, 48, false);
    drawLegShape(g, 354, 496, 66, 48, false);

    // ---- 鬃毛（头后） ----
    g.save();
    function maneTuft(x, y, ang, len, w) {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = lgrad(g, 0, 0, 0, -len, [[0, '#ffb25a'], [0.55, '#ff8a3c'], [1, '#e2402c']]);
      g.beginPath(); g.moveTo(-w / 2, 6); g.quadraticCurveTo(-w * 0.9, -len * 0.45, -w * 0.15, -len * 0.9);
      g.quadraticCurveTo(-w * 0.1, -len * 0.62, w * 0.28, -len); g.quadraticCurveTo(w * 0.62, -len * 0.5, w * 0.8, -len * 0.2);
      g.quadraticCurveTo(w * 0.9, 0, w / 2, 8); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,222,150,0.4)';
      g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(-w * 0.28, -len * 0.4, -w * 0.06, -len * 0.62); g.quadraticCurveTo(w * 0.1, -len * 0.34, w * 0.16, -len * 0.24); g.closePath(); g.fill();
      g.restore();
    }
    maneTuft(300, 168, 0, 62, 44);
    maneTuft(242, 184, -0.5, 58, 40);
    maneTuft(358, 184, 0.5, 58, 40);
    maneTuft(178, 248, -1.05, 62, 42);
    maneTuft(422, 248, 1.05, 62, 42);
    maneTuft(172, 322, -1.35, 56, 40);
    maneTuft(428, 322, 1.35, 56, 40);
    g.restore();

    // ---- 耳朵 ----
    g.save();
    function ear(sx, ang) {
      g.save(); g.translate(sx, 0); g.rotate(ang);
      g.fillStyle = lgrad(g, 0, 150, 0, 230, [[0, '#4a5aa0'], [1, '#252f62']]);
      g.beginPath(); g.moveTo(-42, 206); g.quadraticCurveTo(-62, 148, -22, 128); g.quadraticCurveTo(22, 140, 40, 200); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,150,140,0.72)';
      g.beginPath(); g.moveTo(-26, 194); g.quadraticCurveTo(-38, 160, -18, 148); g.quadraticCurveTo(6, 158, 18, 192); g.closePath(); g.fill();
      g.restore();
    }
    ear(198, -0.25); ear(402, 0.25);
    g.restore();

    // ---- 犄角 ----
    function horn(baseX, dir) {
      g.save();
      g.strokeStyle = '#8a5a1c'; g.lineWidth = 34; g.lineCap = 'round';
      g.beginPath(); g.moveTo(baseX, 172); g.quadraticCurveTo(baseX + dir * 22, 104, baseX + dir * 60, 84); g.stroke();
      g.strokeStyle = lgrad(g, baseX, 180, baseX + dir * 70, 80, [[0, '#c98a2a'], [0.5, '#ffe08a'], [1, '#fff6cf']]); g.lineWidth = 26;
      g.beginPath(); g.moveTo(baseX, 172); g.quadraticCurveTo(baseX + dir * 22, 104, baseX + dir * 60, 84); g.stroke();
      g.strokeStyle = 'rgba(140,90,20,0.45)'; g.lineWidth = 3.5;
      for (var i = 0; i < 4; i++) {
        var tt = 0.2 + i * 0.18;
        var hx = (1 - tt) * (1 - tt) * baseX + 2 * (1 - tt) * tt * (baseX + dir * 22) + tt * tt * (baseX + dir * 60);
        var hy = (1 - tt) * (1 - tt) * 172 + 2 * (1 - tt) * tt * 104 + tt * tt * 84;
        g.beginPath(); g.moveTo(hx - 10, hy + 3); g.lineTo(hx + 10, hy - 5); g.stroke();
      }
      g.restore();
    }
    horn(252, -1); horn(348, 1);

    // ---- 头 ----
    g.fillStyle = rgrad(g, 262, 226, 20, 170, [[0, '#7384cf'], [0.5, '#47579f'], [1, '#232e64']]);
    ell(g, 300, 264, 134, 120); g.fill();
    // 额头亮毛
    g.fillStyle = 'rgba(255,238,200,0.9)';
    g.beginPath(); g.moveTo(300, 162); g.quadraticCurveTo(272, 186, 282, 210); g.quadraticCurveTo(294, 196, 302, 186); g.quadraticCurveTo(306, 200, 322, 208); g.quadraticCurveTo(322, 184, 300, 162); g.closePath(); g.fill();
    // 脸颊毛
    g.fillStyle = '#4a5aa0';
    g.beginPath(); g.moveTo(176, 300); g.quadraticCurveTo(150, 310, 156, 338); g.quadraticCurveTo(176, 332, 186, 346); g.quadraticCurveTo(196, 330, 206, 336); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(424, 300); g.quadraticCurveTo(450, 310, 444, 338); g.quadraticCurveTo(424, 332, 414, 346); g.quadraticCurveTo(404, 330, 394, 336); g.closePath(); g.fill();

    // 腮红
    g.fillStyle = 'rgba(255,120,110,0.32)';
    ell(g, 210, 318, 25, 15, -0.2); g.fill(); ell(g, 390, 318, 25, 15, 0.2); g.fill();

    // ---- 眉毛 ----
    g.save();
    g.strokeStyle = '#151d48'; g.lineCap = 'round'; g.lineJoin = 'round';
    if (scared) {
      g.lineWidth = 11;
      g.beginPath(); g.moveTo(214, 206); g.quadraticCurveTo(246, 190, 284, 200); g.stroke();
      g.beginPath(); g.moveTo(386, 206); g.quadraticCurveTo(354, 190, 316, 200); g.stroke();
    } else if (roar) {
      g.lineWidth = 15;
      g.beginPath(); g.moveTo(208, 194); g.quadraticCurveTo(246, 212, 288, 232); g.stroke();
      g.beginPath(); g.moveTo(392, 194); g.quadraticCurveTo(354, 212, 312, 232); g.stroke();
    } else {
      g.lineWidth = 14;
      g.beginPath(); g.moveTo(214, 200); g.quadraticCurveTo(248, 216, 286, 228); g.stroke();
      g.beginPath(); g.moveTo(386, 200); g.quadraticCurveTo(352, 216, 314, 228); g.stroke();
    }
    g.restore();

    // ---- 眼睛 ----
    function eye(cx, cy, dir) {
      g.save();
      if (scared) {
        g.fillStyle = '#fffdf4'; ell(g, cx, cy, 39, 43); g.fill();
        g.strokeStyle = 'rgba(20,26,60,0.8)'; g.lineWidth = 3.5; ell(g, cx, cy, 39, 43); g.stroke();
        g.fillStyle = rgrad(g, cx - 3, cy - 5, 1, 16, [[0, '#6fd0e8'], [0.6, '#1e7fa2'], [1, '#0d3352']]);
        g.beginPath(); g.arc(cx, cy - 4, 15, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0a1a2c'; g.beginPath(); g.arc(cx, cy - 4, 8, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - 5, cy - 10, 4.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 5, cy + 2, 2.2, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = '#fffdf4'; ell(g, cx, cy, 34, 38); g.fill();
        g.strokeStyle = 'rgba(20,26,60,0.8)'; g.lineWidth = 3.5; ell(g, cx, cy, 34, 38); g.stroke();
        g.fillStyle = rgrad(g, cx - 3, cy - 4, 1, 20, [[0, '#ffe9a0'], [0.5, '#ffb84a'], [1, '#d96a1c']]);
        g.beginPath(); g.arc(cx + dir * 3, cy + 3, 19, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1a1208'; g.beginPath(); g.arc(cx + dir * 3, cy + 3, 10.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - 3 + dir * 3, cy - 5, 5.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(cx + 8 + dir * 3, cy + 11, 2.4, 0, Math.PI * 2); g.fill();
        if (roar) {
          g.fillStyle = '#232e64';
          g.beginPath(); g.moveTo(cx - 40, cy - 38); g.lineTo(cx + 40, cy - 38); g.lineTo(cx + 40, cy - 8); g.quadraticCurveTo(cx, cy - 24, cx - 40, cy - 2); g.closePath(); g.fill();
        }
      }
      g.restore();
    }
    eye(250, 262, -1);
    eye(350, 262, 1);

    // ---- 鼻子/嘴套 ----
    g.fillStyle = rgrad(g, 300, 312, 6, 76, [[0, '#ffe6d2'], [0.55, '#ffc4a6'], [1, '#ee9a7a']]);
    ell(g, 300, 320, 68, 46); g.fill();
    g.strokeStyle = 'rgba(110,50,40,0.35)'; g.lineWidth = 3; ell(g, 300, 320, 68, 46); g.stroke();
    // 鼻头
    g.fillStyle = '#3a2230';
    g.beginPath(); g.moveTo(284, 300); g.quadraticCurveTo(300, 290, 316, 300); g.quadraticCurveTo(322, 314, 300, 322); g.quadraticCurveTo(278, 314, 284, 300); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; ell(g, 292, 300, 6, 3.4, -0.3); g.fill();
    g.fillStyle = '#1c0f18'; ell(g, 292, 310, 3.2, 4); g.fill(); ell(g, 308, 310, 3.2, 4); g.fill();

    // ---- 嘴 ----
    g.save();
    if (roar) {
      g.fillStyle = '#3a0f1e';
      g.beginPath(); g.moveTo(258, 334); g.quadraticCurveTo(300, 348, 342, 334); g.quadraticCurveTo(352, 376, 300, 400); g.quadraticCurveTo(248, 376, 258, 334); g.closePath(); g.fill();
      g.fillStyle = '#ff6b6b'; ell(g, 300, 384, 28, 15); g.fill();
      g.fillStyle = '#fffdf4';
      g.beginPath(); g.moveTo(268, 340); g.lineTo(284, 348); g.lineTo(274, 366); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(332, 340); g.lineTo(316, 348); g.lineTo(326, 366); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(286, 396); g.lineTo(298, 380); g.lineTo(306, 394); g.closePath(); g.fill();
      // 口水/怒气
      g.strokeStyle = 'rgba(255,240,200,0.6)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(342, 366); g.quadraticCurveTo(354, 376, 348, 392); g.stroke();
    } else if (scared) {
      g.fillStyle = '#3a0f1e'; ell(g, 300, 350, 15, 17); g.fill();
      g.fillStyle = '#fffdf4';
      g.beginPath(); g.moveTo(286, 340); g.lineTo(294, 340); g.lineTo(290, 350); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(306, 340); g.lineTo(314, 340); g.lineTo(310, 350); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(110,50,40,0.6)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(282, 340); g.quadraticCurveTo(292, 344, 300, 340); g.quadraticCurveTo(308, 344, 318, 340); g.stroke();
    } else {
      g.strokeStyle = 'rgba(70,30,30,0.85)'; g.lineWidth = 4.6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(268, 340); g.quadraticCurveTo(284, 352, 300, 340); g.quadraticCurveTo(316, 352, 332, 340); g.stroke();
      g.fillStyle = '#fffdf4';
      g.beginPath(); g.moveTo(276, 342); g.lineTo(289, 346); g.lineTo(280, 362); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(324, 342); g.lineTo(311, 346); g.lineTo(320, 362); g.closePath(); g.fill();
      g.fillStyle = '#ff8a8a'; ell(g, 300, 362, 11, 8); g.fill();
    }
    g.restore();

    // ---- 胡须 ----
    g.strokeStyle = 'rgba(255,245,225,0.7)'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(230, 322); g.lineTo(178, 312); g.moveTo(230, 330); g.lineTo(184, 336); g.stroke();
    g.beginPath(); g.moveTo(370, 322); g.lineTo(422, 312); g.moveTo(370, 330); g.lineTo(416, 336); g.stroke();

    // ---- 项圈与铃铛 ----
    g.save();
    g.strokeStyle = '#5e0d13'; g.lineWidth = 26; g.lineCap = 'round';
    g.beginPath(); g.moveTo(206, 356); g.quadraticCurveTo(300, 414, 394, 356); g.stroke();
    g.strokeStyle = lgrad(g, 200, 350, 400, 400, [[0, '#b3141c'], [0.5, '#ef3b32'], [1, '#b3141c']]); g.lineWidth = 20;
    g.beginPath(); g.moveTo(206, 356); g.quadraticCurveTo(300, 414, 394, 356); g.stroke();
    g.strokeStyle = 'rgba(255,214,130,0.85)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(212, 366); g.quadraticCurveTo(300, 420, 388, 366); g.stroke();
    glow(g, 300, 408, 40, [[0, 'rgba(255,205,90,0.6)'], [1, 'rgba(255,205,90,0)']], 'lighter');
    g.fillStyle = rgrad(g, 293, 398, 2, 26, [[0, '#fff6cf'], [0.55, '#ffd166'], [1, '#c9861f']]);
    g.beginPath(); g.arc(300, 408, 21, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a4a12'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(288, 412); g.lineTo(312, 412); g.stroke();
    g.fillStyle = '#7a4a12'; g.beginPath(); g.arc(300, 418, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.65)'; ell(g, 292, 400, 6, 3.6, -0.4); g.fill();
    g.restore();

    // ---- 汗滴（受惊） ----
    if (scared) {
      g.save();
      g.fillStyle = 'rgba(160,220,255,0.9)';
      [[420, 206, 1], [182, 218, -1], [438, 254, 1]].forEach(function (d) {
        g.save(); g.translate(d[0], d[1]); g.rotate(d[2] * 0.3);
        g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(10, 2, 0, 8); g.quadraticCurveTo(-10, 2, 0, -14); g.closePath(); g.fill();
        g.restore();
      });
      g.restore();
    }
    // 摇晃线（受惊）
    if (scared) {
      g.save();
      g.strokeStyle = 'rgba(255,240,200,0.75)'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(150, 150); g.quadraticCurveTo(160, 138, 172, 148); g.moveTo(446, 140); g.quadraticCurveTo(458, 128, 470, 142); g.stroke();
      g.restore();
    }
  }

  function buildSprites() {
    sprites = {};
    ['idle', 'scared', 'roar'].forEach(function (mode) {
      var c = document.createElement('canvas');
      c.width = 1200; c.height = 1200;
      var g = c.getContext('2d');
      g.scale(2, 2);
      drawBeastVector(g, mode);
      sprites[mode] = c;
    });
  }
  var SPR_FEET_X = 300, SPR_FEET_Y = 535;

  // ---------------- 爆竹绘制 ----------------
  // 局部坐标：中心为原点；普通 46×84，万响 56×96；引信末端在 (fx, fy)
  function crackerLocal(kind) {
    if (kind === 'golden') return { w: 54, h: 92, fx: 26, fy: -68, capY: -56 };
    return { w: 44, h: 80, fx: 24, fy: -60, capY: -48 };
  }
  function paintCrackerBody(g, kind, lit, t, pop) {
    var G = kind === 'golden';
    var L = crackerLocal(kind);
    g.save();
    g.scale(pop == null ? 1 : pop, pop == null ? 1 : pop);
    // 顶部金盖
    g.fillStyle = G ? lgrad(g, 0, L.capY - 8, 0, L.capY + 6, [[0, '#fff3c2'], [1, '#c98a2a']]) : lgrad(g, 0, L.capY - 8, 0, L.capY + 6, [[0, '#ffd27a'], [1, '#a86a18']]);
    rrect(g, -L.w / 2 + 3, L.capY - 8, L.w - 6, 14, 5); g.fill();
    // 筒身
    if (G) {
      g.fillStyle = lgrad(g, -L.w / 2, 0, L.w / 2, 0, [[0, '#b3741a'], [0.25, '#fff2b8'], [0.5, '#ffcf5c'], [0.78, '#e6a02c'], [1, '#9a5d12']]);
    } else {
      g.fillStyle = lgrad(g, -L.w / 2, 0, L.w / 2, 0, [[0, '#a8121a'], [0.28, '#ff6a52'], [0.55, '#e52a2b'], [0.82, '#c01a22'], [1, '#7c0f16']]);
    }
    rrect(g, -L.w / 2, -L.h / 2, L.w, L.h, 9); g.fill();
    // 高光
    g.fillStyle = 'rgba(255,255,255,0.26)';
    rrect(g, -L.w / 2 + 6, -L.h / 2 + 8, L.w * 0.16, L.h - 22, 4); g.fill();
    // 金色两道箍
    var bandY1 = -L.h / 2 + 12, bandY2 = L.h / 2 - 18;
    g.fillStyle = lgrad(g, 0, 0, L.w, 0, [[0, '#b0741c'], [0.35, '#fff0b8'], [0.6, '#ffcf5c'], [1, '#a8691a']]);
    rrect(g, -L.w / 2 - 1.5, bandY1, L.w + 3, 8, 3); g.fill();
    rrect(g, -L.w / 2 - 1.5, bandY2, L.w + 3, 8, 3); g.fill();
    if (G) {
      // 红底金字“万响”
      g.fillStyle = 'rgba(170,20,24,0.94)';
      rrect(g, -L.w / 2 + 10, -L.h / 2 + 26, L.w - 20, L.h - 60, 6); g.fill();
      g.strokeStyle = 'rgba(255,230,160,0.85)'; g.lineWidth = 2; rrect(g, -L.w / 2 + 10, -L.h / 2 + 26, L.w - 20, L.h - 60, 6); g.stroke();
      g.font = '700 27px ' + FONT_TITLE; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffe9a8';
      g.fillText('万', 0, -10);
      g.fillText('响', 0, 20);
      // 星标
      g.fillStyle = '#fff3c2'; starPath(g, 0, 0, 0, 0, 4, 0);
      starPath(g, 0, -38, 5, 2.2, 4, Math.PI / 4); g.fill();
    } else {
      // 红筒金菱形 + “爆”字小标
      g.fillStyle = 'rgba(120,10,14,0.55)';
      g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 0); g.lineTo(0, 16); g.lineTo(-11, 0); g.closePath(); g.fill();
      g.strokeStyle = '#ffd76b'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(0, -13); g.lineTo(8.5, 0); g.lineTo(0, 13); g.lineTo(-8.5, 0); g.closePath(); g.stroke();
      g.fillStyle = '#ffd76b'; starPath(g, 0, 0, 4.6, 2, 4, Math.PI / 4); g.fill();
    }
    // 底部金盖
    g.fillStyle = lgrad(g, 0, L.h / 2 - 6, 0, L.h / 2 + 8, [[0, '#ffd27a'], [1, '#9a5d12']]);
    rrect(g, -L.w / 2 + 3, L.h / 2 - 6, L.w - 6, 14, 5); g.fill();
    // 引信
    g.strokeStyle = G ? '#8a5a1c' : '#5a3a1c'; g.lineWidth = 5.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(G ? 4 : 2, L.capY - 6); g.quadraticCurveTo(8, L.fy + 4, L.fx - 4, L.fy + 2); g.quadraticCurveTo(L.fx - 2, L.fy - 6, L.fx, L.fy); g.stroke();
    g.strokeStyle = '#e8c98a'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(G ? 4 : 2, L.capY - 6); g.quadraticCurveTo(8, L.fy + 4, L.fx - 4, L.fy + 2); g.quadraticCurveTo(L.fx - 2, L.fy - 6, L.fx, L.fy); g.stroke();
    g.restore();
  }

  function drawCrackerEntity(g, ent, now) {
    var G = ent.kind === 'golden';
    var age = (now - ent.spawnWall) / 1000;
    var pop = clamp(age / T.CRACKER.popTime, 0, 1);
    pop = pop >= 1 ? 1 : easeOutBack(pop);
    var bob = ent.lit ? 0 : Math.sin(animT * 2.2 + (ent.phase || 0)) * 2;
    var litPulse = ent.lit ? 1 + Math.sin(animT * 24 + (ent.phase || 0)) * 0.045 : 1;
    var s = pop * litPulse;
    var rot = ent.rot || 0;
    var x = ent.x, y = ent.y + bob;
    g.save();
    // 地面投影
    g.fillStyle = 'rgba(10,20,50,0.3)';
    ell(g, x + 6, ent.y + (G ? 62 : 52), (G ? 38 : 30) * Math.max(0.3, pop), (G ? 12 : 10) * Math.max(0.3, pop)); g.fill();
    // 光晕
    if (G) {
      glow(g, x, y, 108, [[0, 'rgba(255,200,90,0.55)'], [0.45, 'rgba(255,170,70,0.22)'], [1, 'rgba(255,170,70,0)']], 'lighter');
      // 旋转光芒
      g.save();
      g.translate(x, y); g.rotate(animT * 0.5);
      g.strokeStyle = 'rgba(255,224,150,0.6)'; g.lineWidth = 4; g.lineCap = 'round';
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4;
        var r1 = 66 + Math.sin(animT * 3 + i) * 5, r2 = 86 + Math.sin(animT * 3 + i) * 6;
        g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke();
      }
      g.restore();
      // 飘浮金星
      for (var k = 0; k < 4; k++) {
        var aa = animT * 0.9 + k * 1.57;
        var sx = x + Math.cos(aa) * 78, sy = y + Math.sin(aa * 1.3 + k) * 46 - 24;
        g.fillStyle = 'rgba(255,240,180,' + (0.5 + 0.35 * Math.sin(animT * 4 + k)).toFixed(2) + ')';
        starPath(g, sx, sy, 7, 2.4, 4, aa); g.fill();
      }
    } else {
      var gl = ent.lit ? 0.5 : 0.24;
      glow(g, x, y, ent.lit ? 86 : 66, [[0, 'rgba(255,170,90,' + gl + ')'], [1, 'rgba(255,150,80,0)']], 'lighter');
    }
    // 准备态提示圈
    if (view.state === 'ready' && !ent.lit) {
      g.save();
      g.strokeStyle = 'rgba(255,230,170,' + (0.22 + 0.2 * Math.sin(animT * 2.6 + (ent.phase || 0))).toFixed(2) + ')';
      g.lineWidth = 3.5;
      g.beginPath(); g.arc(x, y, (G ? 74 : 58) + Math.sin(animT * 2.6 + (ent.phase || 0)) * 5, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    // 引信火花（点燃时由粒子补足，此处画一个亮点）
    if (ent.lit) {
      var tip = fusePointFor(ent, bob);
      glow(g, tip.x, tip.y, 30, [[0, 'rgba(255,245,200,0.95)'], [0.35, 'rgba(255,190,80,0.6)'], [1, 'rgba(255,150,60,0)']], 'lighter');
      g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(tip.x, tip.y, 5.2, 0, Math.PI * 2); g.fill();
    }
    // 筒身
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    paintCrackerBody(g, ent.kind, !!ent.lit, animT, s);
    g.restore();
    g.restore();
  }

  function fusePointFor(ent, bobOverride) {
    var L = crackerLocal(ent.kind);
    var rot = ent.rot || 0;
    var sc = 1;
    var bob = bobOverride != null ? bobOverride : (ent.lit ? 0 : Math.sin(animT * 2.2 + (ent.phase || 0)) * 2);
    var lx = L.fx * sc, ly = L.fy * sc;
    return { x: ent.x + lx * Math.cos(rot) - ly * Math.sin(rot), y: ent.y + bob + lx * Math.sin(rot) + ly * Math.cos(rot) };
  }

  // ---------------- 粒子 ----------------
  function addPart(p) {
    if (parts.length > 900) parts.splice(0, 60);
    parts.push(p);
  }
  function addFloat(x, y, text, opts) {
    opts = opts || {};
    if (floats.length > 40) floats.shift();
    floats.push({ x: x, y: y, vy: opts.vy || -78, vx: opts.vx || 0, life: opts.life || 0.95, maxLife: opts.life || 0.95, text: text, color: opts.color || '#fff7e0', size: opts.size || 34, stroke: opts.stroke || 'rgba(50,12,8,0.85)', font: opts.font || FONT_NUM, weight: opts.weight || 800, big: !!opts.big, rot: opts.rot || rand(-0.08, 0.08) });
  }

  function addConfetti(x, y, n, power) {
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      var sp = rand(90, 420) * power;
      addPart({
        type: 'confetti', x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(20, 130),
        g: 760, drag: 0.9, rot: rand(0, 6.28), vr: rand(-9, 9),
        w: rand(6, 13), h: rand(4, 9), color: pick(CONFETTI), life: rand(0.9, 1.55), maxLife: 1.55,
        ph: rand(0, 6.28), sway: rand(20, 70), shape: Math.random() < 0.22 ? 'ribbon' : 'rect'
      });
    }
  }
  function addSparks(x, y, n, power, colors) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var sp = rand(120, 560) * power;
      addPart({
        type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        g: 420, drag: 1.4, life: rand(0.28, 0.62), maxLife: 0.62,
        color: pick(colors || ['255,246,200', '255,214,120', '255,168,72', '255,255,255']), w: rand(2.2, 4.2)
      });
    }
  }
  function addSmoke(x, y, n, warm) {
    for (var i = 0; i < n; i++) {
      addPart({
        type: 'smoke', x: x + rand(-16, 16), y: y + rand(-14, 10), vx: rand(-26, 26), vy: rand(-52, -16),
        r: rand(12, 24), grow: rand(22, 46), life: rand(0.55, 0.98), maxLife: 0.98,
        a: warm ? rand(0.16, 0.26) : rand(0.16, 0.26), col: warm ? '255,170,120' : '168,176,206'
      });
    }
  }
  function addCoins(x, y, n) {
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI * 0.9, -Math.PI * 0.1);
      var sp = rand(160, 400);
      addPart({
        type: 'coin', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        g: 860, drag: 0.5, rot: rand(0, 6.28), vr: rand(-7, 7), r: rand(8, 12), life: rand(0.9, 1.3), maxLife: 1.3
      });
    }
  }
  function addStars(x, y, n, spread, colors) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), sp = rand(20, 150) * (spread || 1);
      addPart({ type: 'star', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 90, drag: 1.2, life: rand(0.45, 0.95), maxLife: 0.95, size: rand(5, 11) * (spread || 1), color: pick(colors || ['255,236,170', '255,210,120', '255,255,255']), ph: rand(0, 6.28) });
    }
  }
  function addRing(x, y, rGrow, life, color, lw, startR) {
    addPart({ type: 'ring', x: x, y: y, r: startR || 10, rGrow: rGrow, life: life, maxLife: life, color: color || '255,236,190', lw: lw || 6 });
  }

  // ---------------- 对外：爆炸/烟花 ----------------
  function burst(x, y, opts) {
    opts = opts || {};
    var big = !!opts.golden;
    var lite = !!opts.lite;
    addRing(x, y, big ? (lite ? 300 : 470) : 250, big ? 0.46 : 0.3, big ? '255,214,120' : '255,236,190', big ? (lite ? 7 : 11) : 5.5, 8);
    if (big && !lite) addRing(x, y, 330, 0.62, '255,150,90', 5, 12);
    addSmoke(x, y, big ? (lite ? 6 : 11) : 5, true);
    addConfetti(x, y, big ? (lite ? 22 : 42) : 17, big ? (lite ? 1.05 : 1.25) : 1);
    addSparks(x, y, big ? (lite ? 18 : 30) : 15, big ? (lite ? 1.1 : 1.35) : 1);
    addStars(x, y, big ? (lite ? 4 : 10) : 3, big ? (lite ? 0.9 : 1.3) : 0.8);
    if (big) addCoins(x, y, opts.coins != null ? opts.coins : 7);
    if (opts.shake !== false) Art.shake(big ? (lite ? 10 : 20) : 7.5);
    if (opts.flash !== false) Art.flash(big ? 0.2 : 0.055, big ? '255,224,160' : '255,240,210');
  }
  function fuseSpark(x, y) {
    addPart({ type: 'spark', x: x + rand(-3, 3), y: y + rand(-3, 3), vx: rand(-90, 90), vy: rand(-160, 20), g: 520, drag: 1.2, life: rand(0.14, 0.3), maxLife: 0.3, color: pick(['255,246,200', '255,200,90', '255,150,60']), w: rand(1.6, 3) });
    if (Math.random() < 0.5) addPart({ type: 'smoke', x: x, y: y - 2, vx: rand(-10, 10), vy: rand(-40, -18), r: rand(4, 7), grow: rand(14, 24), life: rand(0.3, 0.5), maxLife: 0.5, a: 0.14, col: '190,196,220' });
  }
  function goldenExplosion(x, y) {
    // 金色万响炮：大范围放射 + 大量纸屑 + 金币
    Art.shake(22); Art.flash(0.22, '255,226,160');
    addRing(x, y, 560, 0.6, '255,214,120', 13, 10);
    addSmoke(x, y, 14, true);
    addConfetti(x, y, 46, 1.4);
    addSparks(x, y, 38, 1.5);
    addStars(x, y, 14, 1.5);
    addCoins(x, y, 9);
    // 礼花
    for (var i = 0; i < 3; i++) {
      fireworkBurst(x + rand(-90, 90), y + rand(-120, 40), pick(FW_COLORS), rand(0.55, 0.8));
    }
  }

  function fireworkBurst(x, y, rgb, power) {
    var n = 52, i;
    for (i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      var sp = rand(0.42, 1) * 300 * (power || 1);
      addPart({
        type: 'fw', x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        g: 140, drag: 1.3, life: rand(1.0, 1.55), maxLife: 1.55, rgb: rgb, size: rand(2.4, 4.0), tw: rand(0, 6.28)
      });
    }
    addRing(x, y, 250 * (power || 1), 0.42, rgb, 5, 6);
    addRing(x, y, 150 * (power || 1), 0.62, '255,244,214', 2.2, 4);
    addStars(x, y, 9, 1.25, [rgb, '255,255,255']);
    addPart({ type: 'ring', x: x, y: y, r: 12, rGrow: 140, life: 0.55, maxLife: 0.55, color: '255,240,200', lw: 2.5 });
    if (window.NSP && window.NSP.Audio) NSP.Audio.sfx('firework');
  }

  function launchShell() {
    var tx = rand(105, 645), ty = rand(120, 470);
    var rgb = pick(FW_COLORS);
    var sx = tx + rand(-26, 26);
    addPart({ type: 'shell', x: sx, y: 900, sx: sx, sy: 900, tx: tx, ty: ty, t: 0, dur: rand(0.34, 0.5), rgb: rgb, px: sx, py: 900, life: 1, maxLife: 1 });
  }

  function confettiRain(n) {
    for (var i = 0; i < n; i++) {
      addPart({
        type: 'confetti', x: rand(0, W), y: rand(-120, -10), vx: rand(-30, 30), vy: rand(90, 220), g: 60, drag: 0.3,
        rot: rand(0, 6.28), vr: rand(-5, 5), w: rand(6, 13), h: rand(4, 9), color: pick(CONFETTI), life: rand(2.2, 3.4), maxLife: 3.4,
        ph: rand(0, 6.28), sway: rand(30, 80), shape: Math.random() < 0.25 ? 'ribbon' : 'rect'
      });
    }
  }

  // ---------------- 精灵/年兽渲染 ----------------
  function beastPose(now) {
    var B = T.BEAST, p = clamp(view.progress, 0, 1);
    var x = lerp(B.startX, B.nearX, easeInOut(p));
    var y = lerp(B.startY, B.nearY, p);
    var s = lerp(B.startScale, B.nearScale, p);
    var since = (now - beastModeAt) / 1000;
    var mode = beastMode;
    var bob = Math.sin(animT * 1.9) * 2.6;
    y += bob; s += Math.sin(animT * 1.9) * 0.012;
    if (mode === 'flee') {
      var e = easeOutCubic(clamp(since / 1.15, 0, 1));
      x = lerp(B.nearX, 830, e);
      y = B.nearY - Math.sin(clamp(since / 0.62, 0, 1) * Math.PI) * 42;
      s = lerp(B.nearScale, 0.55, e);
    } else if (mode === 'roar') {
      var e2 = easeOutCubic(clamp(since / 0.34, 0, 1));
      x = lerp(B.nearX, 548, e2) + Math.sin(since * 38) * 1.6;
      y = lerp(B.nearY, 882, e2);
      s = lerp(B.nearScale, 1.07, e2) + Math.sin(since * 26) * 0.012;
    } else if (mode === 'scared') {
      var j = Math.max(0, 1 - since / 0.7) * 5;
      x -= Math.sin(since * 46) * j;
      s += Math.sin(since * 30) * 0.02 * Math.max(0, 1 - since / 0.9);
    } else {
      x += Math.sin(animT * 0.6) * 4;
    }
    return { x: x, y: y, s: s, mode: mode };
  }

  function drawBeastFrame(g, now) {
    if (beastMode === 'gone') return;
    var p = beastPose(now);
    // 投影
    g.fillStyle = 'rgba(8,16,40,0.32)';
    ell(g, p.x - 6, p.y + 2, 118 * p.s, 20 * p.s); g.fill();
    // 影子柔和一点
    var spr = sprites[p.mode === 'roar' ? 'roar' : (p.mode === 'scared' || p.mode === 'flee') ? 'scared' : 'idle'];
    if (!spr) return;
    var sw = 600 * p.s, sh = 600 * p.s;
    g.drawImage(spr, p.x - SPR_FEET_X * p.s, p.y - SPR_FEET_Y * p.s, sw, sh);
    // 逃跑时的烟尘/速度线
    if (p.mode === 'flee') {
      var since = (now - beastModeAt) / 1000;
      if (since < 1.2 && Math.random() < 0.6) {
        addPart({ type: 'smoke', x: p.x - 60 * p.s, y: p.y - 6, vx: rand(-70, -20), vy: rand(-30, -6), r: rand(8, 16), grow: rand(18, 32), life: rand(0.4, 0.75), maxLife: 0.75, a: 0.26, col: '210,220,240' });
      }
    }
    if (p.mode === 'scared' && Math.random() < 0.35) {
      addPart({ type: 'star', x: p.x + rand(-60, 60), y: p.y - rand(160, 260), vx: rand(-40, 40), vy: rand(-120, -20), g: 60, drag: 1, life: rand(0.4, 0.8), maxLife: 0.8, size: rand(4, 8), color: '160,220,255', ph: rand(0, 6.28) });
    }
  }

  // ---------------- 渲染 ----------------
  function updateSnow(dt) {
    var i, s;
    for (i = 0; i < snow.length; i++) {
      s = snow[i];
      s.y += s.sp * dt;
      s.x += (Math.sin(animT * 0.7 + s.ph) * s.drift + 6) * dt;
      if (s.y > 1352) { s.y = -16; s.x = rand(-20, 780); }
      if (s.x > 790) s.x = -20;
      if (s.x < -30) s.x = 780;
    }
    for (i = 0; i < fireflies.length; i++) {
      var f = fireflies[i];
      f.x += Math.sin(animT * 0.5 + f.ph) * 14 * dt;
      f.y += Math.cos(animT * 0.42 + f.ph * 1.7) * 10 * dt;
    }
  }

  function drawSnow(g, front) {
    var i, s;
    for (i = 0; i < snow.length; i++) {
      s = snow[i];
      if (!!s.front !== !!front) continue;
      var tw = 0.75 + 0.25 * Math.sin(animT * 2.4 + s.ph);
      var a = s.a * tw;
      if (s.big || front) {
        var rr = s.r * (front ? 1.35 : 1);
        g.fillStyle = rgrad(g, s.x, s.y, 0, rr * 1.6, [[0, 'rgba(255,255,255,' + (a * 0.95).toFixed(2) + ')'], [0.55, 'rgba(235,244,255,' + (a * 0.6).toFixed(2) + ')'], [1, 'rgba(235,244,255,0)']]);
        g.beginPath(); g.arc(s.x, s.y, rr * 1.6, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill();
      }
    }
    if (front) {
      for (i = 0; i < fireflies.length; i++) {
        var f = fireflies[i];
        var aa = f.a * (0.55 + 0.45 * Math.sin(animT * 2.2 + f.ph));
        glow(g, f.x, f.y, f.r * 7, [[0, 'rgba(255,220,120,' + (aa * 0.7).toFixed(2) + ')'], [1, 'rgba(255,200,90,0)']], 'lighter');
        g.fillStyle = 'rgba(255,240,170,' + aa.toFixed(2) + ')';
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function updateParts(dt) {
    var i, p;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      if (p.type === 'confetti') {
        p.vy += p.g * dt; p.vx *= (1 - p.drag * dt); p.vy *= (1 - 0.25 * dt);
        p.x += (p.vx + Math.sin(animT * 5 + p.ph) * p.sway) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      } else if (p.type === 'spark') {
        p.vy += p.g * dt; p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * 0.6 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (p.type === 'fw') {
        p.px = p.x; p.py = p.y;
        p.vy += p.g * dt; p.vx *= (1 - p.drag * dt); p.vy *= (1 - 0.7 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (p.type === 'smoke') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt; p.vx *= (1 - 0.8 * dt);
      } else if (p.type === 'ring') {
        p.r += p.rGrow * dt;
      } else if (p.type === 'coin' || p.type === 'star') {
        p.vy += p.g * dt; p.vx *= (1 - p.drag * dt); p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vr) p.rot += p.vr * dt;
      } else if (p.type === 'shell') {
        p.px = p.x; p.py = p.y;
        p.t += dt;
        if (p.t >= p.dur) {
          fireworkBurst(p.tx, p.ty, p.rgb, rand(0.8, 1.05));
          parts[i] = parts[parts.length - 1]; parts.pop();
          continue;
        }
        var k = easeOutCubic(p.t / p.dur);
        p.x = lerp(p.sx, p.tx, k); p.y = lerp(p.sy, p.ty, k);
      }
    }
    for (i = floats.length - 1; i >= 0; i--) {
      var f = floats[i];
      f.life -= dt; f.y += f.vy * dt; f.x += (f.vx || 0) * dt; f.vy *= (0.94);
      if (f.life <= 0) floats.splice(i, 1);
    }
  }

  function drawPartsPass(g, pass) {
    var i, p, a, k;
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      k = clamp(p.life / p.maxLife, 0, 1);
      if (pass === 'smoke' && p.type === 'smoke') {
        a = p.a * Math.min(1, k * 1.6);
        g.fillStyle = rgrad(g, p.x, p.y, 0, p.r, [[0, 'rgba(' + p.col + ',' + a.toFixed(3) + ')'], [0.6, 'rgba(' + p.col + ',' + (a * 0.5).toFixed(3) + ')'], [1, 'rgba(' + p.col + ',0)']]);
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      } else if (pass === 'confetti' && (p.type === 'confetti' || p.type === 'coin')) {
        if (p.type === 'confetti') {
          a = Math.min(1, k * 2.2);
          g.save(); g.globalAlpha = a; g.translate(p.x, p.y); g.rotate(p.rot);
          g.fillStyle = p.color;
          if (p.shape === 'ribbon') { rrect(g, -p.w * 1.2, -p.h * 0.4, p.w * 2.4, p.h * 0.8, 2); g.fill(); }
          else { g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
          g.restore();
        } else {
          a = Math.min(1, k * 2.2);
          g.save(); g.globalAlpha = a; g.translate(p.x, p.y);
          g.scale(Math.cos(p.rot * 1.6) * 0.6 + 0.4, 1);
          g.fillStyle = '#ffd166'; g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#8a4b12'; g.lineWidth = 1.6; g.stroke();
          g.fillStyle = '#8a4b12'; g.fillRect(-p.r * 0.28, -p.r * 0.28, p.r * 0.56, p.r * 0.56);
          g.restore();
        }
      } else if (pass === 'glow') {
        if (p.type === 'ring') {
          a = k * k;
          g.strokeStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
          g.lineWidth = Math.max(0.6, p.lw * (0.35 + k * 0.65));
          g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.stroke();
        } else if (p.type === 'spark') {
          a = Math.min(1, k * 1.8);
          g.strokeStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
          g.lineWidth = p.w * (0.4 + k * 0.6);
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.026, p.y - p.vy * 0.026); g.stroke();
        } else if (p.type === 'star') {
          a = Math.min(1, k * 2) * (0.65 + 0.35 * Math.sin(animT * 10 + p.ph));
          g.fillStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
          starPath(g, p.x, p.y, p.size * (0.5 + k * 0.6), p.size * 0.28, 4, animT * 2 + p.ph); g.fill();
        } else if (p.type === 'fw') {
          a = Math.pow(k, 1.15);
          g.strokeStyle = 'rgba(' + p.rgb + ',' + (a * 0.8).toFixed(3) + ')';
          g.lineWidth = p.size * (0.45 + k * 0.55);
          g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); g.stroke();
          g.fillStyle = 'rgba(255,250,230,' + (a * 0.85).toFixed(3) + ')';
          g.beginPath(); g.arc(p.x, p.y, p.size * 0.62 * (0.5 + k * 0.5), 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(' + p.rgb + ',' + (a * 0.92).toFixed(3) + ')';
          g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + k * 0.7), 0, Math.PI * 2); g.fill();
        } else if (p.type === 'shell') {
          var s2 = 1;
          g.strokeStyle = 'rgba(' + p.rgb + ',0.85)'; g.lineWidth = 4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); g.stroke();
          g.fillStyle = 'rgba(255,250,220,0.95)'; g.beginPath(); g.arc(p.x, p.y, 4.6, 0, Math.PI * 2); g.fill();
          glow(g, p.x, p.y, 22, [[0, 'rgba(' + p.rgb + ',0.7)'], [1, 'rgba(' + p.rgb + ',0)']], 'lighter');
        }
      }
    }
  }

  function drawFloats(g) {
    var i, f;
    for (i = 0; i < floats.length; i++) {
      f = floats[i];
      var k = clamp(f.life / f.maxLife, 0, 1);
      var age = 1 - k;
      var pop = age < 0.18 ? 0.6 + (age / 0.18) * 0.55 : 1.12 - 0.12 * clamp((age - 0.18) / 0.2, 0, 1);
      var a = age < 0.12 ? age / 0.12 : k < 0.3 ? k / 0.3 : 1;
      g.save();
      g.globalAlpha = clamp(a, 0, 1);
      g.translate(f.x, f.y);
      g.rotate(f.rot);
      g.scale(pop, pop);
      g.font = f.weight + ' ' + f.size + 'px ' + f.font;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.strokeStyle = f.stroke; g.lineWidth = Math.max(4, f.size * 0.16);
      g.strokeText(f.text, 0, 0);
      g.fillStyle = f.color;
      g.fillText(f.text, 0, 0);
      g.restore();
    }
  }

  function drawFinaleTitle(g) {
    if (!view.finaleTitle || !finale.active) return;
    var t = finale.t;
    var a = clamp((t - 0.12) / 0.26, 0, 1);
    if (a <= 0) return;
    var pop = 0.86 + 0.14 * easeOutBack(clamp((t - 0.12) / 0.42, 0, 1));
    g.save();
    g.globalAlpha = a;
    g.translate(375, 232);
    g.scale(pop, pop);
    g.shadowColor = 'rgba(255,170,70,0.8)'; g.shadowBlur = 34;
    goldText(g, '击退年兽！', 0, 0, 88, { stroke: 'rgba(86,14,14,0.94)', strokeW: 13 });
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    if (view.finaleSub) {
      g.font = '700 27px ' + FONT_BODY;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(8,14,38,0.92)'; g.lineWidth = 8; g.strokeText(view.finaleSub, 0, 66);
      g.fillStyle = '#fff1d0'; g.fillText(view.finaleSub, 0, 66);
    }
    g.restore();
  }

  // ---------------- 每帧渲染 ----------------
  function render(now, dt) {
    if (!ctx) return;
    dt = clamp(dt || 0.016, 0, 0.05);
    animT += dt;
    updateSnow(dt);

    // 特效镜头逻辑
    if (finale.active) {
      finale.t += dt;
      if (finale.left > 0 && finale.t >= finale.next) {
        launchShell();
        finale.left--;
        finale.next = finale.t + rand(0.07, 0.14);
      }
      if (finale.t > 3.6 && finale.left <= 0) finale.active = false;
    }
    updateParts(dt);

    var d = reduceMotion ? 0.35 : 1;
    var shx = 0, shy = 0;
    if (shakeAmp > 0.2) {
      shx = (Math.random() * 2 - 1) * shakeAmp * d;
      shy = (Math.random() * 2 - 1) * shakeAmp * d;
      shakeAmp *= Math.pow(0.0025, dt);
    } else shakeAmp = 0;

    // 清屏
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = theme.sky[0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // 世界变换（略放大 + 震动）
    var sc = baseScale, ox = offX, oy = offY;
    ctx.setTransform(sc * dpr, 0, 0, sc * dpr, (ox + shx) * dpr, (oy + shy) * dpr);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // 背景
    if (backdrop) ctx.drawImage(backdrop, 0, 0, W, H);
    // 后层雪
    drawSnow(ctx, false);
    // 烟花（在天空层，位于建筑之后绘制会挡住？这里画在天空上方，视觉上仍在屋顶前，位置取 y<560 所以遮不住主体）
    ctx.globalCompositeOperation = 'lighter';
    drawPartsPass(ctx, 'glow');
    ctx.globalCompositeOperation = 'source-over';
    // 灯笼
    for (var i = 0; i < lanterns.length; i++) drawLantern(ctx, lanterns[i], animT);
    // 年兽
    drawBeastFrame(ctx, now);
    // 爆竹
    for (var j = 0; j < crackers.length; j++) {
      var ent = crackers[j];
      if (!ent || ent.state === 'gone' || ent.state === 'free') continue;
      drawCrackerEntity(ctx, ent, now);
    }
    // 烟雾
    drawPartsPass(ctx, 'smoke');
    // 纸屑/铜钱
    drawPartsPass(ctx, 'confetti');
    // 发光粒子
    ctx.globalCompositeOperation = 'lighter';
    drawPartsPass(ctx, 'glow');
    ctx.globalCompositeOperation = 'source-over';
    // 前层雪
    drawSnow(ctx, true);
    // 浮动文字
    drawFloats(ctx);
    // 过场大字
    drawFinaleTitle(ctx);
    // 闪白
    if (flashA > 0.005) {
      ctx.fillStyle = 'rgba(' + flashRGB + ',' + flashA.toFixed(3) + ')';
      ctx.fillRect(-60, -60, W + 120, H + 120);
      flashA *= Math.pow(0.002, dt);
    } else flashA = 0;
    // 暗角
    ctx.fillStyle = rgrad(ctx, 375, 650, 320, 900, [[0, 'rgba(2,6,18,0)'], [0.7, 'rgba(2,6,18,0.06)'], [1, 'rgba(2,6,18,0.44)']]);
    ctx.fillRect(-60, -60, W + 120, H + 120);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------- 公开 API ----------------
  var Art = {
    view: view,
    init: function (cv) {
      canvas = cv;
      ctx = canvas.getContext('2d');
      reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      buildSprites();
      return Art;
    },
    resize: function (w, h) {
      cssW = w; cssH = h;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      baseScale = Math.max(w / W, h / H) * 1.018;
      offX = (w - W * baseScale) / 2;
      offY = (h - H * baseScale) / 2;
    },
    toWorld: function (clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      return { x: (clientX - rect.left - offX) / baseScale, y: (clientY - rect.top - offY) / baseScale };
    },
    toClient: function (wx, wy) {
      var rect = canvas.getBoundingClientRect();
      return { x: rect.left + offX + wx * baseScale, y: rect.top + offY + wy * baseScale };
    },
    setTheme: function (idx) {
      idx = clamp(idx, 0, THEMES.length - 1);
      if (idx === themeIdx && backdrop) return;
      themeIdx = idx; theme = THEMES[idx];
      buildBackdrop();
      setupDecor();
    },
    setCrackers: function (list) { crackers = list; },
    setBeastMode: function (mode) {
      if (mode !== beastMode) { beastMode = mode; beastModeAt = wallNow(); }
    },
    startFinale: function (sub) {
      finale.active = true; finale.t = 0; finale.next = 0.02; finale.left = 16;
      view.finaleTitle = true; view.finaleSub = sub || '';
      confettiRain(70);
      Art.shake(10);
    },
    stopFinale: function () { finale.active = false; view.finaleTitle = false; view.finaleSub = ''; },
    resetLevel: function () {
      parts.length = 0; floats.length = 0; shakeAmp = 0; flashA = 0;
      Art.stopFinale();
      beastMode = 'idle'; view.progress = 0;
    },
    shake: function (amp) { if (!reduceMotion) shakeAmp = Math.max(shakeAmp, amp); else shakeAmp = Math.max(shakeAmp, amp * 0.3); },
    flash: function (a, rgb) { flashA = Math.max(flashA, a); if (rgb) flashRGB = rgb; },
    burst: burst,
    goldenExplosion: goldenExplosion,
    fuseSpark: fuseSpark,
    addFloat: addFloat,
    addCoins: addCoins,
    fusePoint: function (ent) {
      var tip = fusePointFor(ent);
      return tip;
    },
    getBeastSprite: function (key) { return sprites[key || 'idle']; },
    // 海报复用：在 (x,y) 处绘制一个灯笼（无挂绳），scale = 灯笼大小
    paintLantern: function (g, x, y, size, colors, char, angle) {
      g.save(); g.translate(x, y); g.rotate(angle || 0);
      var L = { x: 0, topY: -size * 1.12, cord: 0, size: size, colors: colors, char: char, phase: 0, amp: 0 };
      g.save(); g.translate(0, 0);
      // 直接复刻灯身（避免挂绳位移）
      var S = size, rx = S * 0.84, ry = S * 1.0;
      g.fillStyle = lgrad(g, -S * 0.5, 0, S * 0.5, 0, [[0, '#b67a24'], [0.45, '#ffe9a8'], [1, '#c98a2a']]);
      rrect(g, -S * 0.46, -S * 1.12 - 6, S * 0.92, S * 0.22, S * 0.08); g.fill();
      g.fillStyle = rgrad(g, -rx * 0.32, -ry * 0.36, rx * 0.1, rx * 1.75, [[0, colors[0]], [0.5, colors[1]], [1, colors[2]]]);
      ell(g, 0, 0, rx, ry); g.fill();
      g.strokeStyle = 'rgba(80,10,10,0.3)'; g.lineWidth = Math.max(1.4, S * 0.045);
      for (var k = -1; k <= 1; k++) {
        g.beginPath(); g.moveTo(0, -ry * 0.94);
        g.bezierCurveTo(k * rx * 1.3, -ry * 0.4, k * rx * 1.3, ry * 0.4, 0, ry * 0.94); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.22)'; ell(g, -rx * 0.38, -ry * 0.38, rx * 0.24, ry * 0.4, -0.35); g.fill();
      g.font = '700 ' + Math.round(S * 0.96) + 'px ' + FONT_TITLE;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(70,8,8,0.55)'; g.lineWidth = Math.max(2, S * 0.1);
      g.strokeText(char, 0, S * 0.03); g.fillStyle = '#ffe9a8'; g.fillText(char, 0, S * 0.03);
      g.fillStyle = lgrad(g, -S * 0.5, 0, S * 0.5, 0, [[0, '#b67a24'], [0.45, '#ffe9a8'], [1, '#c98a2a']]);
      rrect(g, -S * 0.4, ry * 0.9, S * 0.8, S * 0.2, S * 0.07); g.fill();
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(0, ry * 0.9 + S * 0.34, S * 0.1, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d7262b'; g.lineWidth = Math.max(1.6, S * 0.055);
      for (var j = -2; j <= 2; j++) {
        g.beginPath(); g.moveTo(j * S * 0.09, ry * 0.9 + S * 0.4); g.quadraticCurveTo(j * S * 0.16, ry * 0.9 + S * 0.72, j * S * 0.12, ry * 0.9 + S * 1.04); g.stroke();
      }
      g.restore();
      g.restore(); // 成对恢复调用方 translate/rotate，避免污染海报等复用画布
    },
    // 海报复用：绘制万响炮/爆竹图形（中心坐标）
    paintCracker: function (g, x, y, kind, scale, rot) {
      g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(scale || 1, scale || 1);
      paintCrackerBody(g, kind || 'normal', false, 0, 1);
      g.restore();
    },
    paintBeast: function (g, key, x, y, scale) {
      var spr = sprites[key || 'idle']; if (!spr) return;
      g.drawImage(spr, x - SPR_FEET_X * scale, y - SPR_FEET_Y * scale, 600 * scale, 600 * scale);
    },
    paintFirework: function (g, x, y, r, rgb) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(g, x, y, r * 1.25, [[0, 'rgba(' + rgb + ',0.5)'], [0.5, 'rgba(' + rgb + ',0.16)'], [1, 'rgba(' + rgb + ',0)']]);
      for (var i = 0; i < 46; i++) {
        var a = (i / 46) * Math.PI * 2 + (i % 3) * 0.07;
        var rr = r * (0.36 + 0.64 * ((i * 37) % 11) / 10);
        var x2 = x + Math.cos(a) * rr, y2 = y + Math.sin(a) * rr;
        g.strokeStyle = 'rgba(' + rgb + ',0.85)'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + Math.cos(a) * rr * 0.42, y + Math.sin(a) * rr * 0.42); g.lineTo(x2, y2); g.stroke();
        g.fillStyle = 'rgba(255,250,232,0.95)'; g.beginPath(); g.arc(x2, y2, 2.6, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    },
    render: render,
    getTheme: function () { return theme; },
    getPartsCount: function () { return parts.length; },
    debugInfo: function () { return { themeIdx: themeIdx, parts: parts.length, floats: floats.length, finaleActive: finale.active, beastMode: beastMode, animT: animT }; }
  };

  window.NSP = window.NSP || {};
  window.NSP.Art = Art;
})();
