(function () {
  const NS = (window.MochiGame = window.MochiGame || {});

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const el = {
      canvas: document.getElementById("gameCanvas"),
      hud: document.getElementById("hud"),
      hudLevel: document.getElementById("hudLevel"),
      hudXpFill: document.getElementById("hudXpFill"),
      hudXpText: document.getElementById("hudXpText"),
      hudFeverTag: document.getElementById("hudFeverTag"),
      hudTimer: document.getElementById("hudTimer"),
      hudScore: document.getElementById("hudScore"),
      hudWave: document.getElementById("hudWave"),
      hudKills: document.getElementById("hudKills"),
      hudCoins: document.getElementById("hudCoins"),
      hudGraze: document.getElementById("hudGraze"),
      hudHpFill: document.getElementById("hudHpFill"),
      hudHpText: document.getElementById("hudHpText"),
      hudFeverFill: document.getElementById("hudFeverFill"),
      hudFeverText: document.getElementById("hudFeverText"),
      hudDashBox: document.getElementById("hudDashBox"),
      hudDashText: document.getElementById("hudDashText"),
      hudAimBox: document.getElementById("hudAimBox"),
      hudAimText: document.getElementById("hudAimText"),
      hudCombo: document.getElementById("hudCombo"),
      hudComboNum: document.getElementById("hudComboNum"),
      hudLoadout: document.getElementById("hudLoadout"),

      styleCard: document.getElementById("styleCard"),
      styleLetter: document.getElementById("styleLetter"),
      styleTitle: document.getElementById("styleTitle"),
      styleMult: document.getElementById("styleMult"),
      styleFill: document.getElementById("styleFill"),

      bountyCard: document.getElementById("bountyCard"),
      bountyTimer: document.getElementById("bountyTimer"),
      bountyDesc: document.getElementById("bountyDesc"),
      bountyFill: document.getElementById("bountyFill"),
      bountyProg: document.getElementById("bountyProg"),
      bountyReward: document.getElementById("bountyReward"),

      bossBarWrap: document.getElementById("bossBarWrap"),
      bossName: document.getElementById("bossName"),
      bossHpText: document.getElementById("bossHpText"),
      bossHpFill: document.getElementById("bossHpFill"),
      mobileDashBtn: document.getElementById("mobileDashBtn"),
      mobileDashIcon: document.getElementById("mobileDashIcon"),
      mobileDashLabel: document.getElementById("mobileDashLabel"),
      toastBanner: document.getElementById("toastBanner"),

      titleScreen: document.getElementById("titleScreen"),
      shopScreen: document.getElementById("shopScreen"),
      rankScreen: document.getElementById("rankScreen"),
      levelUpScreen: document.getElementById("levelUpScreen"),
      pauseScreen: document.getElementById("pauseScreen"),
      summaryScreen: document.getElementById("summaryScreen"),

      modeSelector: document.getElementById("modeSelector"),
      metaCoins: document.getElementById("metaCoins"),
      metaBestScore: document.getElementById("metaBestScore"),
      metaBestTime: document.getElementById("metaBestTime"),

      shopCoins: document.getElementById("shopCoins"),
      shopGrid: document.getElementById("shopGrid"),
      rankList: document.getElementById("rankList"),

      levelUpBadge: document.getElementById("levelUpBadge"),
      levelUpTitle: document.getElementById("levelUpTitle"),
      choiceGrid: document.getElementById("choiceGrid"),
      btnReroll: document.getElementById("btnReroll"),
      rerollCount: document.getElementById("rerollCount"),

      pauseBuildList: document.getElementById("pauseBuildList"),

      summaryBadge: document.getElementById("summaryBadge"),
      summaryTitle: document.getElementById("summaryTitle"),
      summaryGrade: document.getElementById("summaryGrade"),
      sumScore: document.getElementById("sumScore"),
      sumSkill: document.getElementById("sumSkill"),
      sumKills: document.getElementById("sumKills"),
      sumCoins: document.getElementById("sumCoins"),
      sumPeakRank: document.getElementById("sumPeakRank"),
      sumDpsBars: document.getElementById("sumDpsBars"),

      btnStart: document.getElementById("btnStart"),
      btnShop: document.getElementById("btnShop"),
      btnShopBack: document.getElementById("btnShopBack"),
      btnRank: document.getElementById("btnRank"),
      btnRankBack: document.getElementById("btnRankBack"),
      btnAimMode: document.getElementById("btnAimMode"),
      btnSound: document.getElementById("btnSound"),
      btnPause: document.getElementById("btnPause"),
      btnResume: document.getElementById("btnResume"),
      btnQuitRun: document.getElementById("btnQuitRun"),
      btnRetry: document.getElementById("btnRetry"),
      btnSummaryShop: document.getElementById("btnSummaryShop"),
      btnSummaryRank: document.getElementById("btnSummaryRank"),
    };

    let selectedGameMode = "blitz";
    let currentChoices = [];
    let toastTimer = null;
    let stylePopTimer = null;

    function isTouchLayout() {
      return (
        window.matchMedia("(pointer: coarse)").matches ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 900
      );
    }

    function showToast(msg) {
      el.toastBanner.textContent = msg;
      el.toastBanner.classList.remove("hidden");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.toastBanner.classList.add("hidden");
      }, 2600);
    }

    function refreshMetaDisplay() {
      const meta = NS.loadMeta();
      el.metaCoins.textContent = meta.coins;
      el.metaBestScore.textContent = meta.bestScore.toLocaleString();
      el.metaBestTime.textContent = formatTime(meta.bestTime);
      el.shopCoins.textContent = meta.coins;
    }

    function renderLeaderboard() {
      const meta = NS.loadMeta();
      const list = meta.leaderboard || [];
      el.rankList.innerHTML = "";
      if (list.length === 0) {
        el.rankList.innerHTML = `<div style="text-align:center;padding:24px;color:#856f7c;font-size:14px;">还没有战绩哦，快去冲一把 3 分钟极速冲分赛吧！</div>`;
        return;
      }
      const medals = ["🥇", "🥈", "🥉", "4", "5", "6"];
      list.forEach((row, idx) => {
        const div = document.createElement("div");
        div.className = `rank-row ${idx === 0 ? "top1" : ""}`;
        const modeTag = row.mode === "blitz" ? (row.victory ? "🏆 3分通关" : "🏆 冲分赛") : "♾️ 无尽";
        div.innerHTML = `
          <div class="rank-medal">${medals[idx] || idx + 1}</div>
          <div class="rank-main">
            <strong>${row.score.toLocaleString()} 分</strong>
            <div class="rank-meta">${modeTag} · ⏱ ${formatTime(row.time)} · 🍮 ${row.kills} · ⚡完美闪避 ${row.perfectDodges} / 擦弹 ${row.graze}</div>
          </div>
          <span class="rank-badge-mini">最高 ${row.peakRank}</span>
          <span class="rank-badge-mini" style="background:rgba(255,143,177,0.22);color:#d95788;">评级 ${row.grade}</span>
        `;
        el.rankList.appendChild(div);
      });
    }

    function renderShop() {
      const meta = NS.loadMeta();
      el.shopCoins.textContent = meta.coins;
      el.shopGrid.innerHTML = "";

      for (const up of NS.SHOP_UPGRADES) {
        const lv = meta.upgrades[up.id] || 0;
        const maxed = lv >= up.maxLevel;
        const cost = up.baseCost + lv * up.stepCost;

        const card = document.createElement("div");
        card.className = "shop-item";
        const pips = Array.from({ length: up.maxLevel }, (_, idx) =>
          `<span class="shop-pip ${idx < lv ? "filled" : ""}"></span>`
        ).join("");

        card.innerHTML = `
          <div class="shop-item-info">
            <div class="shop-icon">${up.icon}</div>
            <div>
              <h3>${up.name}</h3>
              <p>${up.desc}</p>
              <div class="shop-pips">${pips}</div>
            </div>
          </div>
          <button class="btn-primary btn-buy" ${maxed || meta.coins < cost ? "disabled" : ""}>
            ${maxed ? "已满级" : `🪙 ${cost}`}
          </button>
        `;

        const btn = card.querySelector("button");
        if (!maxed) {
          btn.addEventListener("click", () => {
            const fresh = NS.loadMeta();
            if (fresh.coins < cost) return;
            fresh.coins -= cost;
            fresh.upgrades[up.id] = (fresh.upgrades[up.id] || 0) + 1;
            NS.saveMeta(fresh);
            engine.meta = fresh;
            NS.sound.playPickupSpecial();
            renderShop();
            refreshMetaDisplay();
          });
        }
        el.shopGrid.appendChild(card);
      }
    }

    function renderLoadoutSlots(container, state) {
      container.innerHTML = "";
      for (const [id, lv] of Object.entries(state.weapons)) {
        const def = NS.WEAPONS[id];
        if (!def) continue;
        const evolved = lv >= 6;
        const div = document.createElement("div");
        div.className = `loadout-slot ${evolved ? "evolved" : ""}`;
        div.title = evolved ? def.evoName : def.name;
        div.innerHTML = `<span>${evolved ? def.evoIcon : def.icon}</span><span class="loadout-lvl">${evolved ? "MAX" : `Lv.${lv}`}</span>`;
        container.appendChild(div);
      }
      for (const [id, lv] of Object.entries(state.passives)) {
        const def = NS.PASSIVES[id];
        if (!def) continue;
        const div = document.createElement("div");
        div.className = "loadout-slot";
        div.title = def.name;
        div.innerHTML = `<span>${def.icon}</span><span class="loadout-lvl">Lv.${lv}</span>`;
        container.appendChild(div);
      }
    }

    function renderChoices(choices, isChest) {
      currentChoices = choices;
      el.levelUpBadge.textContent = isChest ? "🎁 彩虹盲盒开启！" : `✨ 升至 Lv.${engine.state.level}！`;
      el.levelUpTitle.textContent = isChest ? "挑选一份皇家限定祝福" : "选择一份甜点祝福";
      el.rerollCount.textContent = engine.state.rerolls;
      el.btnReroll.disabled = engine.state.rerolls <= 0;

      el.choiceGrid.innerHTML = "";
      choices.forEach((c, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = `choice-card ${c.isEvo ? "evolution" : ""}`;
        const tagClass = c.isEvo ? "evo" : c.isNew ? "new" : "";
        card.innerHTML = `
          <div class="choice-top">
            <div class="choice-icon">${c.icon}</div>
            <span class="choice-tag ${tagClass}">${c.tag}</span>
          </div>
          <div class="choice-name">${c.name}</div>
          <div class="choice-desc">${c.desc}</div>
          <div class="choice-key">
            <span>${c.kind === "weapon" ? "主战武器" : c.kind === "passive" ? "被动护符" : "特别奖励"}</span>
            <kbd>按 ${idx + 1}</kbd>
          </div>
        `;
        card.addEventListener("click", () => engine.applyChoice(c));
        el.choiceGrid.appendChild(card);
      });
    }

    function renderSummary(state, grade) {
      el.summaryBadge.textContent = state.victory
        ? "🏆 3分钟极速冲分赛 · 完美通关！"
        : state.gameMode === "blitz"
          ? "🍓 冲分赛结算"
          : "♾️ 无尽甜点风暴结算";
      el.summaryTitle.textContent = state.victory ? "传说中的甜点竞技冠军！" : "再来一把刷新纪录！";
      el.summaryGrade.textContent = grade;
      el.sumScore.textContent = state.score.toLocaleString();
      el.sumSkill.textContent = `${state.perfectDodges} / ${state.grazeCount}`;
      el.sumKills.textContent = `${state.kills} / ${state.maxCombo}`;
      el.sumCoins.textContent = `+${state.coins}`;
      el.sumPeakRank.textContent = NS.STYLE_RANKS[state.peakStyleRankIdx].label;

      const entries = Object.entries(state.weaponDamage)
        .filter(([, dmg]) => dmg > 0)
        .sort((a, b) => b[1] - a[1]);
      const maxDmg = entries.length > 0 ? entries[0][1] : 1;
      el.sumDpsBars.innerHTML = "";

      if (entries.length === 0) {
        el.sumDpsBars.innerHTML = `<div style="font-size:12px;color:#856f7c;">还没有来得及大显身手，再试一把吧！</div>`;
      } else {
        for (const [id, dmg] of entries) {
          const def = NS.WEAPONS[id];
          if (!def) continue;
          const evolved = (state.weapons[id] || 0) >= 6;
          const pct = Math.max(6, Math.round((dmg / maxDmg) * 100));
          const row = document.createElement("div");
          row.className = "dps-row";
          row.innerHTML = `
            <span>${evolved ? def.evoIcon : def.icon} ${evolved ? def.evoName : def.name}</span>
            <div class="dps-track"><div class="dps-fill" style="width:${pct}%"></div></div>
            <span style="text-align:right">${dmg >= 1000 ? `${(dmg / 1000).toFixed(1)}k` : dmg}</span>
          `;
          el.sumDpsBars.appendChild(row);
        }
      }
      refreshMetaDisplay();
    }

    let lastLoadoutKey = "";

    const engine = new NS.MochiGameEngine(el.canvas, {
      onStateChange(mode) {
        el.titleScreen.classList.toggle("hidden", mode !== "title");
        el.hud.classList.toggle("hidden", mode === "title");
        el.levelUpScreen.classList.toggle("hidden", mode !== "levelup");
        el.pauseScreen.classList.toggle("hidden", mode !== "paused");
        el.summaryScreen.classList.toggle("hidden", mode !== "gameover");
        el.mobileDashBtn.classList.toggle("hidden", mode !== "playing" || !isTouchLayout());
        if (mode === "paused") {
          renderLoadoutSlots(el.pauseBuildList, engine.state);
        }
      },
      onStylePop() {
        el.styleCard.classList.add("pop");
        clearTimeout(stylePopTimer);
        stylePopTimer = setTimeout(() => el.styleCard.classList.remove("pop"), 220);
      },
      onHudUpdate(s) {
        el.hudLevel.textContent = `Lv.${s.level}`;
        el.hudXpFill.style.width = `${Math.min(100, (s.xp / s.xpNext) * 100)}%`;
        el.hudXpText.textContent = `${s.xp} / ${s.xpNext} 星糖`;
        el.hudFeverTag.classList.toggle("hidden", s.feverTimer <= 0);

        const displaySec = s.gameMode === "blitz" ? Math.max(0, NS.BLITZ_DURATION - s.time) : s.time;
        el.hudTimer.textContent = formatTime(displaySec);
        el.hudScore.textContent = `${s.score.toLocaleString()} 分`;
        el.hudWave.textContent = NS.WAVES[s.waveIndex].label;
        el.hudKills.textContent = s.kills;
        el.hudCoins.textContent = s.coins;
        el.hudGraze.textContent = s.grazeCount;

        const hpPct = Math.max(0, (s.player.hp / s.player.maxHp) * 100);
        el.hudHpFill.style.width = `${hpPct}%`;
        el.hudHpText.textContent = `${Math.ceil(s.player.hp)}/${s.player.maxHp}`;

        el.hudFeverFill.style.width = `${Math.min(100, s.fever)}%`;
        el.hudFeverText.textContent = s.feverTimer > 0 ? "MAX!" : `${Math.floor(s.fever)}%`;

        if (s.player.dashCd <= 0) {
          el.hudDashBox.classList.add("ready");
          el.hudDashBox.classList.remove("cooling");
          el.hudDashText.textContent = "冲刺就绪";

          el.mobileDashBtn.classList.remove("cooling");
          if (s.dangerNear) {
            el.mobileDashBtn.classList.add("perfect-ready");
            el.mobileDashIcon.textContent = "⚡";
            el.mobileDashLabel.textContent = "闪避!";
          } else {
            el.mobileDashBtn.classList.remove("perfect-ready");
            el.mobileDashIcon.textContent = "💨";
            el.mobileDashLabel.textContent = "冲刺";
          }
        } else {
          el.hudDashBox.classList.remove("ready");
          el.hudDashBox.classList.add("cooling");
          el.hudDashText.textContent = `${s.player.dashCd.toFixed(1)}s`;

          el.mobileDashBtn.classList.remove("perfect-ready");
          el.mobileDashBtn.classList.add("cooling");
          el.mobileDashIcon.textContent = "⏳";
          el.mobileDashLabel.textContent = `${s.player.dashCd.toFixed(1)}s`;
        }

        el.hudAimBox.classList.toggle("manual", s.manualAim);
        el.btnAimMode.classList.toggle("active", s.manualAim);
        el.hudAimText.textContent = s.manualAim ? "🎯 鼠标瞄准" : "🤖 自动索敌";

        // Style Rank Card
        const rank = NS.STYLE_RANKS[s.styleRankIdx];
        const nextRank = NS.STYLE_RANKS[s.styleRankIdx + 1];
        el.styleCard.className = `style-card rank-${rank.key}${el.styleCard.classList.contains("pop") ? " pop" : ""}`;
        el.styleLetter.textContent = rank.label;
        el.styleTitle.textContent = rank.title;
        el.styleMult.textContent = `积分 ×${rank.mult.toFixed(2)}`;
        const fillPct = nextRank
          ? Math.min(100, Math.max(0, ((s.stylePoints - rank.minPts) / (nextRank.minPts - rank.minPts)) * 100))
          : 100;
        el.styleFill.style.width = `${fillPct}%`;

        if (s.combo >= 3) {
          el.hudCombo.classList.remove("hidden");
          el.hudComboNum.textContent = s.combo;
        } else {
          el.hudCombo.classList.add("hidden");
        }

        // Active Skill Bounty
        if (s.bounty) {
          el.bountyCard.classList.remove("hidden");
          el.bountyTimer.textContent = `${Math.ceil(s.bounty.timer)}s`;
          el.bountyDesc.textContent = s.bounty.desc;
          el.bountyFill.style.width = `${Math.min(100, (s.bounty.progress / s.bounty.target) * 100)}%`;
          el.bountyProg.textContent = `${s.bounty.progress}/${s.bounty.target}`;
          el.bountyReward.textContent = `奖励：+${s.bounty.scoreReward}分 · 🪙${s.bounty.coinReward}`;
        } else {
          el.bountyCard.classList.add("hidden");
        }

        // Boss bar
        const boss = s.enemies.find((e) => e.boss && e.hp > 0);
        if (boss) {
          el.bossBarWrap.classList.remove("hidden");
          el.bossName.textContent = boss.name;
          const pct = Math.max(0, Math.round((boss.hp / boss.maxHp) * 100));
          el.bossHpText.textContent = `${pct}%`;
          el.bossHpFill.style.width = `${pct}%`;
        } else {
          el.bossBarWrap.classList.add("hidden");
        }

        const loadoutKey = JSON.stringify(s.weapons) + JSON.stringify(s.passives);
        if (loadoutKey !== lastLoadoutKey) {
          lastLoadoutKey = loadoutKey;
          renderLoadoutSlots(el.hudLoadout, s);
        }
      },
      onShowChoices(choices, isChest) {
        renderChoices(choices, isChest);
      },
      onChoiceHotkey(idx) {
        if (currentChoices[idx]) engine.applyChoice(currentChoices[idx]);
      },
      onGameOver(state, _meta, grade) {
        renderSummary(state, grade);
      },
      onToast(msg) {
        showToast(msg);
      },
    });

    // Mode Selector
    el.modeSelector.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        NS.sound.playClick();
        el.modeSelector.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedGameMode = btn.dataset.mode;
        engine.setGameMode(selectedGameMode);
      });
    });

    // Buttons
    el.btnStart.addEventListener("click", () => {
      NS.sound.playClick();
      engine.startNewRun(selectedGameMode);
    });

    el.btnShop.addEventListener("click", () => {
      NS.sound.playClick();
      renderShop();
      el.titleScreen.classList.add("hidden");
      el.shopScreen.classList.remove("hidden");
    });

    el.btnShopBack.addEventListener("click", () => {
      NS.sound.playClick();
      el.shopScreen.classList.add("hidden");
      if (engine.mode === "gameover") el.summaryScreen.classList.remove("hidden");
      else el.titleScreen.classList.remove("hidden");
      refreshMetaDisplay();
    });

    el.btnRank.addEventListener("click", () => {
      NS.sound.playClick();
      renderLeaderboard();
      el.titleScreen.classList.add("hidden");
      el.rankScreen.classList.remove("hidden");
    });

    el.btnRankBack.addEventListener("click", () => {
      NS.sound.playClick();
      el.rankScreen.classList.add("hidden");
      if (engine.mode === "gameover") el.summaryScreen.classList.remove("hidden");
      else el.titleScreen.classList.remove("hidden");
    });

    el.btnReroll.addEventListener("click", () => {
      const next = engine.useReroll();
      if (next) renderChoices(next, false);
    });

    el.btnAimMode.addEventListener("click", () => {
      engine.toggleAimMode();
    });

    el.btnSound.addEventListener("click", () => {
      const muted = NS.sound.toggleMute();
      el.btnSound.textContent = muted ? "🔇" : "🔊";
    });

    el.btnPause.addEventListener("click", () => {
      NS.sound.playClick();
      engine.togglePause();
    });

    el.btnResume.addEventListener("click", () => {
      NS.sound.playClick();
      engine.togglePause();
    });

    el.btnQuitRun.addEventListener("click", () => {
      NS.sound.playClick();
      engine.finishRun();
    });

    el.btnRetry.addEventListener("click", () => {
      NS.sound.playClick();
      engine.startNewRun(selectedGameMode);
    });

    el.btnSummaryShop.addEventListener("click", () => {
      NS.sound.playClick();
      renderShop();
      el.summaryScreen.classList.add("hidden");
      el.shopScreen.classList.remove("hidden");
    });

    el.btnSummaryRank.addEventListener("click", () => {
      NS.sound.playClick();
      renderLeaderboard();
      el.summaryScreen.classList.add("hidden");
      el.rankScreen.classList.remove("hidden");
    });

    // Zero-latency mobile touch dash trigger (works simultaneously with left-thumb joystick!)
    el.mobileDashBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      NS.sound.ensure();
      if (engine.mode === "playing") {
        engine.requestDash();
      }
    });

    window.addEventListener("resize", () => {
      el.mobileDashBtn.classList.toggle("hidden", engine.mode !== "playing" || !isTouchLayout());
    });

    refreshMetaDisplay();
  });
})();
