/* 年兽怕响 · 配置与数值表（所有可调参数集中在此） */
(function () {
  'use strict';

  /* BUILD_FLAGS_START —— 构建脚本只替换本区块，勿改标记 */
  var BUILD = {
    mode: 'demo',        // 免费试玩版（前 2 关）
    adsEnabled: false,    // 4 个激励视频点开关
    levelsOpen: 2        // 开放关卡数
  };
  /* BUILD_FLAGS_END */

  var APP = {
    name: '年兽怕响',
    alias: '除夕放炮模拟器',
    year: '2027',
    zodiac: '丁未羊年',
    title: '2027 除夕守岁官',
    version: '1.0.0',
    build: BUILD,
    storageKey: 'nsp_save_v1',
    mockAdMs: 1200,
    xhsShareHint: '完整版 5 关已上线：<a href="https://www.taptap.cn/app/1231893" target="_blank" rel="noopener">TapTap 打开试玩</a>；小红书「一只小鸭」小工具《年兽怕响》¥6.6 买断。当前为前 2 关免费试玩。',
    replayHook: '2027 除夕，这挂鞭炮你敢来点吗？',
    posterSize: { w: 750, h: 1000 }
  };

  var LEVELS = [
    { id: 1, name: '灶糖小试', tag: '腊月廿三 · 糖瓜粘嘴', target: 400,  duration: 30, passBonus: 30, theme: 0,
      passLine: '年兽捂着耳朵，退到了院墙外。' },
    { id: 2, name: '扫尘迎春', tag: '腊月廿四 · 掸尘扫房', target: 900,  duration: 30, passBonus: 40, theme: 1,
      passLine: '陈尘扫尽，年兽被一串连环炮轰退了三大步。' },
    { id: 3, name: '除夕守岁', tag: '除夕夜 · 守岁团圆', target: 1500, duration: 30, passBonus: 50, theme: 2,
      passLine: '守岁炮声彻夜，年兽夹着尾巴逃进了风雪里。' },
    { id: 4, name: '初一开门', tag: '大年初一 · 开门迎春', target: 2400, duration: 30, passBonus: 60, theme: 3,
      passLine: '开门炮一响，年兽踉跄着逃向了天边。' },
    { id: 5, name: '元宵灯会', tag: '正月十五 · 花灯如昼', target: 3600, duration: 30, passBonus: 80, theme: 4,
      passLine: '万盏花灯齐明，年兽再也不敢回头。' }
  ];

  var UPGRADES = [
    { id: 'power', name: '爆竹威力', glyph: '炮', desc: '每响 +4 响力，连锁更远', costs: [60, 120, 200, 320, 480], max: 5 },
    { id: 'clock', name: '香火时长', glyph: '香', desc: '每关多烧 2 秒香火', costs: [60, 120, 200, 320, 480], max: 5 },
    { id: 'combo', name: '连击宽容', glyph: '连', desc: '连击间隔 +0.2 秒', costs: [60, 120, 200, 320, 480], max: 5 }
  ];

  var TUNING = {
    WORLD: { W: 750, H: 1334 },
    SCORE: {
      base: 20,            // 单枚基础响力
      powerStep: 4,        // 爆竹威力每级 +4
      tiers: [1, 4, 8, 12, 16], // 连击数达到 1/4/8/12/16 对应 1x/2x/3x/4x/5x
      maxTier: 5
    },
    TIME: {
      duration: 30,        // 每关基础 30 秒
      clockStep: 2         // 香火时长每级 +2 秒
    },
    COMBO: {
      window: 1.2,         // 连续爆炸间隔窗口（秒）
      windowStep: 0.2      // 连击宽容每级 +0.2 秒
    },
    FUSE: {
      min: 0.36, max: 0.46, // 普通爆竹引信 0.36–0.46 秒
      golden: 0.50,         // 万响炮引信 0.5 秒
      chain: 0.16,          // 被连锁引爆的延迟 0.16 秒
      goldenChain: 0.15
    },
    CHAIN: {
      radius: 178,          // 连锁爆炸基础半径（逻辑像素）
      radiusStep: 14,       // 每级威力 +14（升级后相邻爆竹更容易连爆）
      goldenRadius: 240     // 万响炮波及半径
    },
    CRACKER: {
      normalCount: 4,       // 场上常驻普通爆竹数（4 个 + 万响炮，节奏约 2 响/秒）
      hitRadius: 60,        // 普通爆竹点击半径
      goldenHitRadius: 76,  // 万响炮点击半径
      respawnMin: 1.15,     // 爆炸后 1.15–1.75 秒补新爆竹
      respawnMax: 1.75,
      popTime: 0.20,        // 新爆竹弹出动画
      tapReach: 190,        // 普通点击空处时最近爆竹的可点燃距离
      firstTapAnywhere: true
    },
    GOLDEN: {
      firstAt: 6.0,         // 开局 6 秒后出现第一枚万响炮
      intervalMin: 8.0,     // 之后每隔 8–10 秒
      intervalMax: 10.0,
      afterExplosions: 16,  // 或每 16 次爆炸
      life: 8.0,            // 未被点燃 8 秒后飞走
      bursts: 6,            // 炸裂 6 连发（每发单独计连击，制造爽点）
      burstGap: 0.07,       // 连发间隔
      chainRadius: 240
    },
    BOOST: { seconds: 10, mult: 2, slot: 'start_boost' },
    REVIVE: { seconds: 10, score: 300, slot: 'revive' },
    INCENSE: { seconds: 8, slot: 'extra_energy' },
    TRIPLE: { mult: 3, slot: 'triple_coins' },
    COINS: { perScore: 10 },
    SLOTS: {
      // 普通爆竹 6 个候选位（常驻 5 个，另 1 个备用），坐标基于 750×1334 逻辑画布
      normalOrder: [0, 1, 2, 4], // 常驻 4 枚：上排三枚 + 右下一枚，万响炮落在中下
      normals: [
        { x: 135, y: 945 },
        { x: 350, y: 918 },
        { x: 590, y: 952 },
        { x: 250, y: 1078 },
        { x: 492, y: 1086 },
        { x: 655, y: 1080 }
      ],
      golden: { x: 375, y: 1032 }
    },
    BEAST: {
      startX: 612, startY: 858, startScale: 0.70,
      nearX: 560, nearY: 878, nearScale: 0.93
    },
    POSTER: { w: 750, h: 1000 }
  };

  // 4 个激励视频点（文案与奖励说明；具体逻辑在 game.js / ads.js）
  var AD_SLOTS = {
    revive:       { title: '看视频，放万响鞭炮吓回年兽', desc: '失败后 +10 秒，并补 300 响力（每关一次）' },
    triple_coins: { title: '看视频，金币 ×3', desc: '本关结算金币翻三倍（每次结算一次）' },
    start_boost:  { title: '神装开局', desc: '前 10 秒响力 ×2（每关一次，可局内触发）' },
    extra_energy: { title: '续炷香 +8 秒', desc: '当前关卡倒计时 +8 秒（每关一次）' }
  };

  window.NSP_CONFIG = APP;
  window.NSP_DATA = {
    LEVELS: LEVELS,
    UPGRADES: UPGRADES,
    TUNING: TUNING,
    AD_SLOTS: AD_SLOTS
  };
})();
