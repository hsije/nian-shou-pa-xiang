/* 年兽怕响 · 3:4 战绩海报（750×1000，Canvas 纯矢量绘制，不依赖任何位图） */
(function () {
  'use strict';

  var CFG = window.NSP_CONFIG;
  var DATA = window.NSP_DATA;
  var PW = DATA.TUNING.POSTER.w, PH = DATA.TUNING.POSTER.h;
  var FT = '"Kaiti SC","STKaiti","KaiTi","Noto Serif CJK SC","Songti SC","STSong",serif';
  var FB = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  var FN = '"DIN Alternate","Avenir Next Condensed","Arial Narrow","PingFang SC",sans-serif';
  var RED = ['#ff7a52', '#e12a25', '#9c1018'];
  var GOLD = ['#ffe79b', '#f5b23c', '#b47a1c'];
  var PINK = ['#ffa0b8', '#f0587a', '#a82c50'];
  var GOLD_TEXT = ['#fffbe8', '#ffe08a', '#f0a035'];

  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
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
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function fmt(n) {
    n = Math.round(Number(n) || 0);
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + s;
  }
  function spaced(g, text, cx, y, gap, font, fill, opts) {
    opts = opts || {};
    g.save();
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    var chars = String(text).split(''), widths = [], total = 0, i;
    for (i = 0; i < chars.length; i++) { var w = g.measureText(chars[i]).width; widths.push(w); total += w; }
    total += gap * Math.max(0, chars.length - 1);
    var x = cx - total / 2;
    for (i = 0; i < chars.length; i++) {
      var chx = x + widths[i] / 2;
      if (opts.shadow) { g.fillStyle = opts.shadow; g.fillText(chars[i], chx + (opts.sx || 0), y + (opts.sy || 2)); }
      if (opts.stroke) { g.strokeStyle = opts.stroke; g.lineWidth = opts.strokeW || 5; g.strokeText(chars[i], chx, y); }
      if (opts.gradient) {
        var gr = g.createLinearGradient(0, y - (opts.size || 30) * 0.7, 0, y + (opts.size || 30) * 0.7);
        gr.addColorStop(0, GOLD_TEXT[0]); gr.addColorStop(0.5, GOLD_TEXT[1]); gr.addColorStop(1, GOLD_TEXT[2]);
        g.fillStyle = gr;
      } else g.fillStyle = fill;
      g.fillText(chars[i], chx, y);
      x += widths[i] + gap;
    }
    g.restore();
    return total;
  }

  function drawBg(g, result) {
    g.fillStyle = lgrad(g, 0, 0, 0, PH, [[0, '#07122e'], [0.34, '#132657'], [0.55, '#33204c'], [0.74, '#7a1d26'], [1, '#320a10']]);
    g.fillRect(0, 0, PW, PH);
    // 暗纹：斜向金线
    g.save();
    g.globalAlpha = 0.05;
    g.strokeStyle = '#ffd98a'; g.lineWidth = 2;
    for (var k = -PH; k < PW + PH; k += 42) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + PH * 0.55, PH); g.stroke(); }
    g.restore();
    // 中心暖光
    glow(g, 375, 560, 430, [[0, 'rgba(255,150,80,0.22)'], [0.55, 'rgba(255,140,70,0.08)'], [1, 'rgba(255,140,70,0)']], 'lighter', 1.2, 0.9);

    // 星星
    var rnd = mulberry32(20270206);
    for (var i = 0; i < 74; i++) {
      var x = rnd() * PW, y = rnd() * 590, r = 0.9 + rnd() * 1.8, a = 0.3 + rnd() * 0.6;
      g.fillStyle = 'rgba(255,244,220,' + a.toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      if (r > 2.2) {
        g.strokeStyle = 'rgba(255,246,220,' + (a * 0.6).toFixed(2) + ')'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke();
      }
    }
    // 烟花（位于标题下方、场景后方）
    if (window.NSP && NSP.Art && NSP.Art.paintFirework) {
      NSP.Art.paintFirework(g, 128, 342, 70, '255,206,96');
      NSP.Art.paintFirework(g, 626, 330, 62, '255,120,170');
      NSP.Art.paintFirework(g, 86, 478, 40, '120,220,255');
      NSP.Art.paintFirework(g, 676, 468, 40, '255,170,80');
    }
  }

  function drawScene(g, result) {
    // 远山
    g.fillStyle = 'rgba(9,20,48,0.92)';
    g.beginPath();
    g.moveTo(-10, 610); g.quadraticCurveTo(60, 528, 150, 562); g.quadraticCurveTo(240, 540, 330, 580);
    g.quadraticCurveTo(430, 548, 520, 576); g.quadraticCurveTo(620, 540, 700, 570); g.quadraticCurveTo(740, 560, 770, 590);
    g.lineTo(770, 640); g.lineTo(-10, 640); g.closePath(); g.fill();
    // 雪坡
    g.fillStyle = lgrad(g, 0, 580, 0, 760, [[0, '#eef4ff'], [0.4, '#cfdcf4'], [1, '#9db1d8']]);
    g.beginPath();
    g.moveTo(-20, 610); g.quadraticCurveTo(60, 566, 140, 592); g.quadraticCurveTo(210, 612, 280, 596);
    g.quadraticCurveTo(360, 576, 430, 604); g.quadraticCurveTo(500, 626, 570, 600);
    g.quadraticCurveTo(650, 572, 720, 596); g.quadraticCurveTo(750, 604, 770, 590);
    g.lineTo(770, 760); g.lineTo(-20, 760); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120,145,198,0.25)';
    g.beginPath(); g.ellipse(180, 660, 130, 22, -0.04, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(590, 676, 150, 24, 0.05, 0, Math.PI * 2); g.fill();

    // 福字菱形
    g.save();
    g.translate(238, 446); g.rotate(Math.PI / 4);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 22; g.shadowOffsetY = 8;
    g.fillStyle = lgrad(g, -60, -60, 60, 60, [[0, '#ff5a40'], [0.5, '#e22c2c'], [1, '#b01822']]);
    rrect(g, -62, -62, 124, 124, 8); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = '#ffdf9a'; g.lineWidth = 5; rrect(g, -62, -62, 124, 124, 8); g.stroke();
    g.strokeStyle = 'rgba(255,223,154,0.5)'; g.lineWidth = 1.6; rrect(g, -52, -52, 104, 104, 5); g.stroke();
    g.restore();
    g.save();
    g.translate(238, 446);
    g.font = '700 92px ' + FT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.shadowColor = 'rgba(60,8,8,0.55)'; g.shadowBlur = 6; g.shadowOffsetY = 4;
    g.strokeStyle = '#7c1a12'; g.lineWidth = 7; g.strokeText('福', 0, 4);
    g.shadowColor = 'transparent';
    var fg = g.createLinearGradient(0, -50, 0, 54);
    fg.addColorStop(0, '#fffbe6'); fg.addColorStop(0.45, '#ffe39a'); fg.addColorStop(1, '#ffb63c');
    g.fillStyle = fg; g.fillText('福', 0, 4);
    g.restore();

    // 逃跑的年兽
    g.fillStyle = 'rgba(10,22,50,0.32)';
    g.beginPath(); g.ellipse(548, 622, 76, 13, 0, 0, Math.PI * 2); g.fill();
    // 速度线
    g.save();
    g.strokeStyle = 'rgba(255,240,210,0.62)'; g.lineWidth = 5; g.lineCap = 'round';
    [[370, 470, 110], [350, 512, 130], [392, 548, 100], [352, 588, 140], [404, 430, 80]].forEach(function (l, i) {
      g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[0] - l[2], l[1] + 8); g.stroke();
    });
    g.strokeStyle = 'rgba(255,240,210,0.34)'; g.lineWidth = 3;
    [[380, 452, 84], [372, 570, 108], [386, 500, 76]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[0] - l[2], l[1] + 6); g.stroke(); });
    g.restore();
    // 烟尘
    [[442, 606, 16, 0.36], [472, 596, 11, 0.28], [420, 590, 9, 0.22]].forEach(function (d) {
      glow(g, d[0], d[1], d[2] * 2.2, [[0, 'rgba(225,235,255,' + d[3] + ')'], [1, 'rgba(225,235,255,0)']]);
    });
    if (window.NSP && NSP.Art && NSP.Art.paintBeast) NSP.Art.paintBeast(g, 'scared', 552, 612, 0.58);
    // 年兽头顶小汗滴与惊叹
    g.save();
    g.font = '700 34px ' + FT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,14,38,0.85)'; g.lineWidth = 7; g.strokeText('嗷呜——', 610, 320);
    g.fillStyle = '#ffe9b8'; g.fillText('嗷呜——', 610, 320);
    g.restore();

    // 爆竹（雪地左侧）
    g.fillStyle = 'rgba(10,22,50,0.28)';
    [[104, 644, 30], [152, 664, 28], [214, 690, 40]].forEach(function (s) { g.beginPath(); g.ellipse(s[0], s[1], s[2], 8, 0, 0, Math.PI * 2); g.fill(); });
    glow(g, 214, 660, 100, [[0, 'rgba(255,200,90,0.55)'], [0.5, 'rgba(255,170,70,0.2)'], [1, 'rgba(255,170,70,0)']], 'lighter');
    if (window.NSP && NSP.Art && NSP.Art.paintCracker) {
      NSP.Art.paintCracker(g, 92, 598, 'normal', 0.96, -0.26);
      NSP.Art.paintCracker(g, 140, 620, 'normal', 0.92, 0.14);
      NSP.Art.paintCracker(g, 204, 646, 'golden', 0.86, 0.03);
      NSP.Art.paintCracker(g, 268, 632, 'normal', 0.82, 0.22);
    }
    // 金色小星
    [[158, 578, 9], [252, 592, 7], [66, 562, 6], [300, 604, 5]].forEach(function (s, i) {
      g.fillStyle = 'rgba(255,238,170,' + (0.6 + 0.3 * Math.sin(i * 1.7)) + ')';
      starPath(g, s[0], s[1], s[2], s[2] * 0.32, 4, 0.3); g.fill();
    });

    // 前景雪堆
    g.fillStyle = lgrad(g, 0, 690, 0, 760, [[0, '#b9c9e8'], [1, '#8ea3cc']]);
    g.beginPath();
    g.moveTo(-20, 720); g.quadraticCurveTo(90, 660, 210, 696); g.quadraticCurveTo(330, 726, 440, 696);
    g.quadraticCurveTo(560, 664, 670, 700); g.quadraticCurveTo(730, 716, 770, 690);
    g.lineTo(770, 780); g.lineTo(-20, 780); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(238,246,255,0.8)'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-10, 718); g.quadraticCurveTo(90, 662, 210, 698); g.quadraticCurveTo(330, 728, 440, 698); g.quadraticCurveTo(560, 666, 670, 702); g.quadraticCurveTo(730, 718, 768, 692); g.stroke();

    // 飘雪
    var rnd = mulberry32(5527);
    for (var i = 0; i < 54; i++) {
      var x = rnd() * PW, y = rnd() * 700, r = 1 + rnd() * 2.6, a = 0.25 + rnd() * 0.5;
      g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }

  function drawHeader(g, result) {
    // 顶部小字
    spaced(g, '2027 丁未羊年 · 春节放炮轻游戏', 375, 58, 3, '700 22px ' + FB, '#ffe4b0', { shadow: 'rgba(0,0,0,0.55)', sy: 2 });
    // 主标题
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 16; g.shadowOffsetY = 7;
    g.font = '700 122px ' + FT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = '#6e1514'; g.lineWidth = 15; g.strokeText('年兽怕响', 375, 148);
    g.shadowColor = 'rgba(255,160,70,0.55)'; g.shadowBlur = 28; g.shadowOffsetY = 0;
    var gr = g.createLinearGradient(0, 78, 0, 214);
    gr.addColorStop(0, '#fffce9'); gr.addColorStop(0.35, '#ffe9a8'); gr.addColorStop(0.68, '#ffc65a'); gr.addColorStop(1, '#ee8a2a');
    g.fillStyle = gr; g.fillText('年兽怕响', 375, 150);
    g.restore();
    // 标题左侧小印章
    g.save();
    g.translate(86, 118); g.rotate(-7 * Math.PI / 180);
    rrect(g, -26, -36, 52, 72, 9);
    g.fillStyle = lgrad(g, 0, -36, 0, 36, [[0, '#ef4b39'], [1, '#a8151d']]); g.fill();
    g.strokeStyle = '#ffe2a0'; g.lineWidth = 2.5; rrect(g, -26, -36, 52, 72, 9); g.stroke();
    g.font = '700 22px ' + FT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b8';
    g.fillText('丁', 0, -20); g.fillText('未', 0, 2); g.fillText('羊', 0, 24);
    g.restore();
    // 右侧年份
    g.save();
    g.font = '800 40px ' + FN; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(8,14,38,0.85)'; g.lineWidth = 6; g.strokeText('2027', 662, 118);
    g.fillStyle = '#ffd77a'; g.fillText('2027', 662, 118);
    g.restore();
    // 副标题
    spaced(g, '除夕放炮 · 吓跑年兽', 375, 228, 8, '700 33px ' + FT, '#ffe4b0', { shadow: 'rgba(0,0,0,0.6)', sy: 2 });
  }

  function drawLanterns(g) {
    g.save();
    g.strokeStyle = '#2a160c'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(72, 28); g.lineTo(72, 206); g.moveTo(678, 28); g.lineTo(678, 206); g.stroke();
    g.restore();
    if (window.NSP && NSP.Art && NSP.Art.paintLantern) {
      glow(g, 72, 262, 130, [[0, 'rgba(255,150,70,0.35)'], [1, 'rgba(255,150,70,0)']], 'lighter');
      glow(g, 678, 262, 130, [[0, 'rgba(255,150,70,0.35)'], [1, 'rgba(255,150,70,0)']], 'lighter');
      NSP.Art.paintLantern(g, 72, 262, 42, RED, '福', -0.07);
      NSP.Art.paintLantern(g, 678, 262, 42, RED, '年', 0.07);
    }
  }

  function drawStats(g, result) {
    resetCtx(g);
    // 卡片
    var x = 52, y = 622, w = 646, h = 264, r = 26;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
    g.fillStyle = lgrad(g, 0, y, 0, y + h, [[0, 'rgba(16,30,68,0.96)'], [1, 'rgba(7,14,36,0.97)']]);
    rrect(g, x, y, w, h, r); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,210,122,0.85)'; g.lineWidth = 3; rrect(g, x, y, w, h, r); g.stroke();
    g.strokeStyle = 'rgba(255,210,122,0.3)'; g.lineWidth = 1.4; rrect(g, x + 9, y + 9, w - 18, h - 18, r - 8); g.stroke();
    // 四角装饰
    g.fillStyle = 'rgba(255,214,130,0.9)';
    [[x + 22, y + 22], [x + w - 22, y + 22], [x + 22, y + h - 22], [x + w - 22, y + h - 22]].forEach(function (p) { starPath(g, p[0], p[1], 5, 2.2, 4, Math.PI / 4); g.fill(); });

    // 顶部绶带：称号
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
    g.fillStyle = lgrad(g, 0, 600, 0, 648, [[0, '#f04a38'], [0.55, '#cf2426'], [1, '#96131b']]);
    rrect(g, 196, 598, 358, 48, 12); g.fill();
    g.restore();
    g.strokeStyle = '#ffdf9a'; g.lineWidth = 2.5; rrect(g, 196, 598, 358, 48, 12); g.stroke();
    spaced(g, CFG.title, 375, 623, 2.5, '700 30px ' + FT, '#ffeab8', { shadow: 'rgba(70,10,10,0.6)', sy: 2 });
    g.fillStyle = '#ffe08a';
    starPath(g, 216, 622, 7, 3, 4, Math.PI / 4); g.fill();
    starPath(g, 534, 622, 7, 3, 4, Math.PI / 4); g.fill();

    // 行 1：关卡 + 用时
    g.textBaseline = 'middle';
    g.font = '700 23px ' + FB; g.textAlign = 'left';
    g.fillStyle = '#ffd98a';
    g.fillText('第 ' + result.levelId + ' 关 · ' + result.levelName, 82, 662);
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,236,206,0.72)';
    g.font = '600 21px ' + FB;
    g.fillText('用时 ' + (Math.round((result.elapsed || 0) * 10) / 10).toFixed(1) + ' 秒', 668, 662);

    // 行 2：响力大数字
    g.save();
    g.textBaseline = 'middle';
    var numStr = fmt(result.score), targetStr = '/ 目标 ' + fmt(result.target);
    g.font = '800 100px ' + FN;
    var nw = g.measureText(numStr).width;
    g.font = '800 27px ' + FB; var lw = g.measureText('响力').width;
    g.font = '600 22px ' + FB; var tw = g.measureText(targetStr).width;
    var gap = 16, total = lw + gap + nw + gap + tw;
    var sx = 375 - total / 2;
    g.font = '800 27px ' + FB; g.textAlign = 'left'; g.fillStyle = '#ffd98a';
    g.fillText('响力', sx, 742);
    g.font = '800 100px ' + FN; g.textAlign = 'left';
    g.shadowColor = 'rgba(255,170,70,0.65)'; g.shadowBlur = 26;
    var sg = g.createLinearGradient(0, 700, 0, 790);
    sg.addColorStop(0, '#fffce9'); sg.addColorStop(0.5, '#ffe6a0'); sg.addColorStop(1, '#ffbb4a');
    g.fillStyle = sg; g.fillText(numStr, sx + lw + gap, 740);
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    g.font = '600 22px ' + FB; g.fillStyle = 'rgba(255,236,206,0.72)';
    g.fillText(targetStr, sx + lw + gap + nw + gap, 752);
    g.restore();

    // 行 3：三个统计盒
    var stats = [
      { label: '最高连击', value: '×' + (result.maxTier || 1) + (result.maxCombo ? '  ' + result.maxCombo + ' 连' : '') },
      { label: '累计击退年兽', value: (result.beasts != null ? result.beasts : 1) + ' 只' },
      { label: '万响炮', value: (result.goldens || 0) + ' 发' }
    ];
    for (var i = 0; i < 3; i++) {
      var bx = 78 + i * 202, by = 796, bw = 190, bh = 56;
      g.fillStyle = 'rgba(255,240,215,0.07)'; rrect(g, bx, by, bw, bh, 13); g.fill();
      g.strokeStyle = 'rgba(255,210,122,0.3)'; g.lineWidth = 1.6; rrect(g, bx, by, bw, bh, 13); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 17px ' + FB; g.fillStyle = 'rgba(255,232,200,0.64)';
      g.fillText(stats[i].label, bx + bw / 2, by + 17);
      g.font = '800 25px ' + FB; g.fillStyle = '#ffe2a0';
      g.fillText(stats[i].value, bx + bw / 2, by + 39);
    }

    // 行 4：金币
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var tripleTxt = result.triple ? '（已 ×3）' : '';
    var coinTxt = '本关金币 +' + fmt(result.coins) + tripleTxt;
    g.font = '700 22px ' + FB;
    var cw = g.measureText(coinTxt).width;
    var cx0 = 375 - (cw + 30) / 2;
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(cx0 + 11, 874, 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a4b12'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#8a4b12'; g.fillRect(cx0 + 7, 870, 8, 8);
    g.fillStyle = '#ffd77a'; g.fillText(coinTxt, cx0 + 30 + cw / 2, 874);
    g.restore();
  }

  function drawFooter(g, result, dateStr) {
    resetCtx(g);
    // 重玩钩子
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 30px ' + FT;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8,14,38,0.8)'; g.lineWidth = 6;
    var hook = CFG.replayHook;
    g.strokeText(hook, 375, 906);
    var hg = g.createLinearGradient(0, 900, 0, 938);
    hg.addColorStop(0, '#fff6da'); hg.addColorStop(1, '#ffcf7a');
    g.fillStyle = hg; g.fillText(hook, 375, 906);
    g.restore();
    // 长按保存提示
    spaced(g, '长按保存 · 晒出你的守岁战绩', 375, 941, 1.5, '600 20px ' + FB, 'rgba(255,236,206,0.78)', { shadow: 'rgba(0,0,0,0.5)', sy: 1.5 });
    // 战绩编号 / 日期
    var id = 'NSP-2027-' + (((result.score || 0) * 31 + (result.levelId || 1) * 977 + (result.goldens || 0) * 131) % 9000 + 1000);
    var modeTxt = CFG.build.mode === 'demo' ? ' · 试玩版' : CFG.build.mode === 'xhs_paid' ? ' · 小红书买断版' : CFG.build.mode === 'tap_clean' ? ' · TapTap 首包' : CFG.build.mode === 'tap_iaa' ? ' · TapTap IAA 版' : '';
    g.save();
    g.font = '600 15px ' + FB; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,232,200,0.44)';
    g.fillText('战绩编号 ' + id + ' · 生成于 ' + dateStr + modeTxt, 375, 968);
    g.restore();
  }

  function drawFrame(g) {
    resetCtx(g);
    // 金色双线画框与角饰
    g.save();
    g.strokeStyle = 'rgba(255,214,130,0.92)'; g.lineWidth = 3.5;
    rrect(g, 15, 15, PW - 30, PH - 30, 20); g.stroke();
    g.strokeStyle = 'rgba(255,214,130,0.42)'; g.lineWidth = 1.4;
    rrect(g, 25, 25, PW - 50, PH - 50, 13); g.stroke();
    // 四角云纹
    g.strokeStyle = 'rgba(255,214,130,0.85)'; g.lineWidth = 2.4; g.lineCap = 'round';
    function corner(cx, cy, sx, sy) {
      g.save(); g.translate(cx, cy); g.scale(sx, sy);
      g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.arc(12, 12, 9, Math.PI, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.moveTo(-4, 34); g.quadraticCurveTo(6, 22, 26, 22); g.stroke();
      g.restore();
    }
    corner(46, 46, 1, 1); corner(PW - 46, 46, -1, 1); corner(46, PH - 46, 1, -1); corner(PW - 46, PH - 46, -1, -1);
    g.restore();
  }

  function generate(result, extra) {
    extra = extra || {};
    result = result || {};
    var dateStr = extra.dateStr || (function () {
      var d = new Date();
      function p(n) { return n < 10 ? '0' + n : '' + n; }
      return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
    })();
    var canvas = document.createElement('canvas');
    canvas.width = PW; canvas.height = PH;
    var g = canvas.getContext('2d');
    var out = { canvas: canvas, w: PW, h: PH, dateStr: dateStr };
    try {
      drawBg(g, result);
      drawScene(g, result);
      drawHeader(g, result);
      drawLanterns(g);
      resetCtx(g); // 兜底：防止任何绘制函数泄漏 transform / 混合模式
      drawStats(g, result);
      drawFooter(g, result, dateStr);
      drawFrame(g);
      resetCtx(g);
      // 再撒一层前景雪
      var rnd = mulberry32(9981);
      for (var i = 0; i < 22; i++) {
        var x = rnd() * PW, y = 40 + rnd() * 920, r = 0.9 + rnd() * 2.2;
        g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.4).toFixed(2) + ')';
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    } catch (e) {
      out.error = String(e && e.message || e);
    }
    try {
      out.dataUrl = canvas.toDataURL('image/png');
    } catch (e2) {
      try { out.dataUrl = canvas.toDataURL('image/jpeg', 0.92); } catch (e3) { out.dataUrl = ''; out.error = String(e3 && e3.message || e3); }
    }
    out.filename = '年兽怕响_第' + (result.levelId || 1) + '关_' + (result.levelName || '守岁') + '_' + (Math.round(result.score) || 0) + '响力.png';
    return out;
  }

  window.NSP = window.NSP || {};
  window.NSP.Poster = { generate: generate, W: PW, H: PH };

  function resetCtx(g) {
    try {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 0;
    } catch (e) { /* ignore */ }
  }
})();
