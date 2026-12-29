/* 年兽怕响 · 启动、舞台适配与主循环 */
(function () {
  'use strict';

  function start() {
    var stage = document.getElementById('stage');
    var canvas = document.getElementById('scene');
    var Art = window.NSP.Art, Game = window.NSP.Game, UI = window.NSP.UI;
    Art.init(canvas);

    function fit() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      // 1rem = 10 个逻辑像素（逻辑宽 750）
      document.documentElement.style.fontSize = (w / 75) + 'px';
      Art.resize(w, h);
    }
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () {
      window.setTimeout(fit, 160);
      window.setTimeout(fit, 520);
    });
    if (window.ResizeObserver) {
      try { new ResizeObserver(fit).observe(stage); } catch (e) { /* ignore */ }
    }
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

    Game.init();
    UI.init(Game);
    Game.boot();

    // 首次手势解锁 WebAudio（浏览器自动播放策略）
    function unlockAudio() {
      try {
        window.NSP.Audio.unlock();
        window.NSP.Audio.setMusicWanted(true);
      } catch (e) { /* ignore */ }
    }
    window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { capture: true });
    window.addEventListener('touchstart', unlockAudio, { capture: true, passive: true });

    // 切后台自动暂停
    document.addEventListener('visibilitychange', function () {
      try { Game.onHidden(); } catch (e) { /* ignore */ }
      if (!document.hidden) fit();
    });
    window.addEventListener('pagehide', function () {
      try { if (Game.state === 'playing') Game.onHidden(); } catch (e) { /* ignore */ }
    });

    // 主循环
    var last = performance.now();
    var reported = false;
    function frame(now) {
      var dt = Math.min(Math.max((now - last) / 1000, 0), 0.06);
      last = now;
      try {
        Game.tick(now, dt);
        Art.render(now, dt);
      } catch (e) {
        if (!reported) {
          reported = true;
          if (window.console && console.error) console.error('[年兽怕响] 主循环异常', e);
        }
      }
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
