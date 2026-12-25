(function () {
  const NS = (window.MochiGame = window.MochiGame || {});

  NS.WEAPONS = {
    boba: {
      id: "boba",
      name: "珍珠泡泡枪",
      evoName: "焦糖满杯暴风",
      icon: "🧋",
      evoIcon: "👑",
      color: "#ff8fb1",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：每次连发巨型穿透焦糖珍珠，命中还会炸开小珍珠！",
      levels: [
        "向最近果冻发射 Q 弹珍珠泡泡，轻快精准。",
        "泡泡数量 +1，伤害 +25%，连射更顺手。",
        "泡泡穿透 +1，射速大幅提升。",
        "一次发射 3 颗扇形珍珠，暴击手感极佳。",
        "一次发射 4 颗高速穿透珍珠，伤害再升级。",
      ],
    },
    ribbon: {
      id: "ribbon",
      name: "缎带回旋刃",
      evoName: "樱花丝带星环",
      icon: "🎀",
      evoIcon: "💫",
      color: "#b79eff",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：展开内外双层极速马卡龙星环，近身果冻瞬间蒸发！",
      levels: [
        "召唤 2 颗马卡龙飞刃环绕团子旋转切割敌人。",
        "飞刃数量 +1，旋转速度更快。",
        "飞刃数量 +1，环绕半径更大，伤害 +25%。",
        "飞刃数量 +1，附带柔光拖尾与击退效果。",
        "6 颗高速发光飞刃护体，清怪超解压。",
      ],
    },
    mint: {
      id: "mint",
      name: "薄荷闪电链",
      evoName: "极光薄荷雷暴",
      icon: "⚡",
      evoIcon: "❄️",
      color: "#4fd8b8",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：极光雷电连锁弹跳 10 次，并在末端绽放薄荷冰霜爆裂！",
      levels: [
        "放出清爽薄荷电弧，在 3 只果冻间连锁弹跳。",
        "连锁目标 +2，伤害 +25%。",
        "冷却缩短 20%，连锁距离更远。",
        "连锁目标 +2，每次放电释放双道电弧。",
        "连锁 8 只果冻，高频麻痹减速清屏利器。",
      ],
    },
    sakura: {
      id: "sakura",
      name: "花瓣追踪弹",
      evoName: "绯樱蝶舞群袭",
      icon: "🌸",
      evoIcon: "🦋",
      color: "#ff9cc4",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：成群绯樱蝴蝶自动追猎敌人并引发范围花瓣轰炸！",
      levels: [
        "放飞 2 片追踪樱花瓣，自动拐弯寻找敌人。",
        "花瓣数量 +1，命中触发小范围花雨溅射。",
        "花瓣伤害 +30%，飞行速度提升。",
        "一次放出 5 片樱花瓣，溅射范围扩大。",
        "6 片高爆花瓣齐发，走位零压力也能全图收割。",
      ],
    },
    nova: {
      id: "nova",
      name: "果冻冲击环",
      evoName: "冰霜舒芙蕾脉冲",
      icon: "🍮",
      evoIcon: "🫧",
      color: "#7cc8ff",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：高频释放双重冰霜奶泡冲击波，大范围冻结并震碎果冻！",
      levels: [
        "每隔数秒绽放柔光冲击环，击退并减速周围果冻。",
        "冲击环半径 +25%，伤害 +30%。",
        "冷却缩短 22%，减速效果更明显。",
        "冲击环半径大幅扩张，附带糖霜爆裂伤害。",
        "超大范围高频冲击波，轻松撕开重重包围。",
      ],
    },
    laser: {
      id: "laser",
      name: "彩虹糖光束",
      evoName: "棱镜糖霜圣光",
      icon: "🌈",
      evoIcon: "✨",
      color: "#ffb36b",
      maxLevel: 5,
      evoDesc: "梦幻觉醒：同步扫射两道炫彩彩虹圣光，所过之处果冻灰飞烟灭！",
      levels: [
        "朝敌人最密集的方向发射一道扫射彩虹糖光束。",
        "光束更宽、持续时间更长，伤害 +25%。",
        "冷却缩短 20%，扫射角度更大。",
        "伤害大幅提高，穿透全屏成排收割。",
        "超宽炫彩主炮光束，极速融化精英与 Boss。",
      ],
    },
  };

  NS.PASSIVES = {
    magnet: {
      id: "magnet",
      name: "甜蜜引力",
      icon: "🧲",
      maxLevel: 5,
      desc: "大幅扩大星星糖吸附范围与吸取速度，升级节奏起飞。",
    },
    boots: {
      id: "boots",
      name: "轻盈舒芙蕾",
      icon: "👟",
      maxLevel: 5,
      desc: "移动速度 +11%，糖霜冲刺冷却缩短 12%。",
    },
    macaron: {
      id: "macaron",
      name: "幸运马卡龙",
      icon: "🍀",
      maxLevel: 5,
      desc: "暴击率 +9%，暴击伤害 +22%，满屏金色暴击数字！",
    },
    whisk: {
      id: "whisk",
      name: "打发节拍器",
      icon: "⏱️",
      maxLevel: 5,
      desc: "所有武器攻击冷却缩短 10%，弹幕密度拉满。",
    },
    cream: {
      id: "cream",
      name: "厚切奶油层",
      icon: "🍰",
      maxLevel: 5,
      desc: "最大生命 +25 并立即回复 25 HP，每秒额外缓回生命。",
    },
    fluffy: {
      id: "fluffy",
      name: "膨松发酵粉",
      icon: "🎈",
      maxLevel: 5,
      desc: "所有武器子弹体积、光环半径与范围 +14%，伤害 +8%。",
    },
  };

  NS.SHOP_UPGRADES = [
    {
      id: "power",
      name: "特浓香草精",
      icon: "🍨",
      desc: "每级永久提升基础伤害 +10%",
      maxLevel: 5,
      baseCost: 35,
      stepCost: 30,
    },
    {
      id: "vitality",
      name: "双倍鲜奶油",
      icon: "🎂",
      desc: "每级永久提升初始最大生命 +20",
      maxLevel: 5,
      baseCost: 30,
      stepCost: 25,
    },
    {
      id: "haste",
      name: "电动打蛋器",
      icon: "⚡",
      desc: "每级永久加快所有武器攻速 +6%",
      maxLevel: 5,
      baseCost: 40,
      stepCost: 35,
    },
    {
      id: "magnet",
      name: "蜂蜜磁力罐",
      icon: "🍯",
      desc: "每级永久扩大初始吸糖范围 +18%",
      maxLevel: 5,
      baseCost: 25,
      stepCost: 25,
    },
    {
      id: "wealth",
      name: "金箔糖霜",
      icon: "🪙",
      desc: "每级永久提升星糖币获取 +18%",
      maxLevel: 5,
      baseCost: 35,
      stepCost: 35,
    },
    {
      id: "reroll",
      name: "幸运扭蛋券",
      icon: "🎲",
      desc: "每级开局额外增加 +1 次升级换牌机会",
      maxLevel: 4,
      baseCost: 45,
      stepCost: 45,
    },
  ];

  NS.ENEMIES = {
    blueberry: {
      name: "蓝莓果冻",
      color: "#8ea8ff",
      highlight: "#d8e2ff",
      cheek: "#ff9ec4",
      radius: 15,
      hp: 24,
      speed: 78,
      damage: 9,
      xp: 3,
      score: 10,
    },
    lemon: {
      name: "柠檬泡泡",
      color: "#ffe066",
      highlight: "#fff7cc",
      cheek: "#ff9b85",
      radius: 13,
      hp: 16,
      speed: 122,
      damage: 8,
      xp: 3,
      score: 12,
    },
    matcha: {
      name: "抹茶小团",
      color: "#8ce0b3",
      highlight: "#dcfbeb",
      cheek: "#ff9eb8",
      radius: 17,
      hp: 42,
      speed: 86,
      damage: 11,
      xp: 5,
      score: 16,
    },
    peach: {
      name: "水蜜桃射手",
      color: "#ffad99",
      highlight: "#ffe4dc",
      cheek: "#ff729f",
      radius: 17,
      hp: 36,
      speed: 74,
      damage: 10,
      xp: 6,
      score: 22,
      shooter: true,
    },
    grape: {
      name: "葡萄软糖大王",
      color: "#be94ff",
      highlight: "#ebdcff",
      cheek: "#ff99c8",
      radius: 25,
      hp: 115,
      speed: 58,
      damage: 16,
      xp: 14,
      score: 40,
      elite: true,
    },
    bossPudding: {
      name: "👑 草莓布丁大王",
      color: "#ff88b0",
      highlight: "#ffdbe8",
      cheek: "#ff4f8b",
      radius: 46,
      hp: 1150,
      speed: 72,
      damage: 22,
      xp: 65,
      score: 300,
      boss: true,
    },
  };

  NS.WAVES = [
    { time: 0, label: "第 1 波 · 莓果草坪" },
    { time: 35, label: "第 2 波 · 柠檬汽水雨" },
    { time: 75, label: "第 3 波 · 草莓布丁降临！" },
    { time: 125, label: "第 4 波 · 蜜桃茶话会" },
    { time: 175, label: "第 5 波 · 皇家布丁狂欢！" },
    { time: 240, label: "第 6 波 · 无尽奶油风暴" },
  ];

  NS.STYLE_RANKS = [
    { key: "c", label: "C", title: "甜心起步", mult: 1.0, minPts: 0, hasteBonus: 1.0 },
    { key: "b", label: "B", title: "丝滑走位", mult: 1.25, minPts: 100, hasteBonus: 0.96 },
    { key: "a", label: "A", title: "炫彩节拍", mult: 1.55, minPts: 220, hasteBonus: 0.92 },
    { key: "s", label: "S", title: "糖霜大师", mult: 2.0, minPts: 380, hasteBonus: 0.87 },
    { key: "ss", label: "SS", title: "梦幻宗师", mult: 2.5, minPts: 580, hasteBonus: 0.82 },
    { key: "sss", label: "SSS", title: "传奇大福", mult: 3.0, minPts: 820, hasteBonus: 0.76 },
  ];

  NS.BOUNTY_TEMPLATES = [
    {
      type: "graze",
      target: 5,
      duration: 16,
      scoreReward: 650,
      coinReward: 12,
      desc: "16秒内完成 5 次极限擦弹",
    },
    {
      type: "pdodge",
      target: 1,
      duration: 15,
      scoreReward: 800,
      coinReward: 15,
      desc: "15秒内触发 1 次完美闪避反击",
    },
    {
      type: "kills",
      target: 24,
      duration: 18,
      scoreReward: 700,
      coinReward: 14,
      desc: "18秒内连续击破 24 只果冻",
    },
    {
      type: "nohit_kills",
      target: 16,
      duration: 16,
      scoreReward: 900,
      coinReward: 18,
      desc: "16秒内无伤击破 16 只果冻",
    },
  ];

  NS.STORAGE_KEY = "mochi_bloom_save_v2";

  NS.loadMeta = function () {
    const fallback = {
      coins: 0,
      bestTime: 0,
      bestKills: 0,
      bestScore: 0,
      leaderboard: [],
      upgrades: { power: 0, vitality: 0, haste: 0, magnet: 0, wealth: 0, reroll: 0 },
    };
    try {
      const raw = localStorage.getItem(NS.STORAGE_KEY) || localStorage.getItem("mochi_bloom_save_v1");
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        coins: Number(parsed.coins) || 0,
        bestTime: Number(parsed.bestTime) || 0,
        bestKills: Number(parsed.bestKills) || 0,
        bestScore: Number(parsed.bestScore) || 0,
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 6) : [],
        upgrades: Object.assign({}, fallback.upgrades, parsed.upgrades || {}),
      };
    } catch {
      return fallback;
    }
  };

  NS.saveMeta = function (meta) {
    try {
      localStorage.setItem(NS.STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // ignore storage errors
    }
  };
})();
