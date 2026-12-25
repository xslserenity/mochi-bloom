(function () {
  const NS = (window.MochiGame = window.MochiGame || {});

  const BLITZ_DURATION = 180; // 3-minute competitive Blitz mode

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return distSq(px, py, x1, y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return distSq(px, py, x1 + t * dx, y1 + t * dy);
  }

  class MochiGameEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.callbacks = callbacks;
      this.renderer = new NS.PastelRenderer(canvas);
      this.mode = "title"; // title | playing | levelup | paused | gameover
      this.gameMode = "blitz"; // blitz | endless
      this.meta = NS.loadMeta();
      this.keys = new Set();
      this.rafId = null;
      this.lastFrame = performance.now();
      this.state = this.createIdleState();
      this.bindInputs();
      this.startLoop();
    }

    createIdleState() {
      return {
        time: 0,
        gameMode: this.gameMode,
        victory: false,
        hitStop: 0,
        perfectFlash: 0,
        dangerNear: false,
        manualAim: false,
        camera: { x: 0, y: 0 },
        shake: { x: 0, y: 0, mag: 0 },
        player: {
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: 20,
          hp: 100,
          maxHp: 100,
          speed: 228,
          lookAngle: 0,
          squishX: 1,
          squishY: 1,
          invuln: 0,
          dashTimer: 0,
          dashCd: 0,
          dashMaxCd: 2.1,
          dashBuffer: 0,
          dashDirX: 1,
          dashDirY: 0,
          grazeGlow: 0,
          regenAcc: 0,
        },
        level: 1,
        xp: 0,
        xpNext: 11,
        kills: 0,
        coins: 0,
        score: 0,
        grazeCount: 0,
        perfectDodges: 0,
        stylePoints: 0,
        styleRankIdx: 0,
        peakStyleRankIdx: 0,
        combo: 0,
        maxCombo: 0,
        comboTimer: 0,
        fever: 0,
        feverTimer: 0,
        rerolls: 2,
        bounty: null,
        bountyCooldown: 14,
        weapons: { boba: 1 },
        passives: {},
        weaponTimers: { boba: 0.2, mint: 0.85, sakura: 0.95, nova: 1.3, laser: 1.6 },
        weaponDamage: { boba: 0 },
        orbitAngle: 0,
        orbiters: [],
        enemies: [],
        projectiles: [],
        enemyProjectiles: [],
        pickups: [],
        particles: [],
        rings: [],
        lightnings: [],
        lasers: [],
        telegraphs: [],
        afterimages: [],
        texts: [],
        spawnTimer: 0.4,
        nextBossTime: 65,
        bossCount: 0,
        waveIndex: 0,
        mouse: { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, down: false },
        pointer: { active: false, id: null, startX: 0, startY: 0, knobX: 0, knobY: 0, dx: 0, dy: 0 },
        hudTick: 0,
      };
    }

    setGameMode(gm) {
      this.gameMode = gm === "endless" ? "endless" : "blitz";
      this.state.gameMode = this.gameMode;
    }

    toggleAimMode() {
      this.state.manualAim = !this.state.manualAim;
      NS.sound.playClick();
      this.callbacks.onToast(
        this.state.manualAim ? "🎯 已切换：鼠标精准瞄准（主炮与光束跟随准星）" : "🤖 已切换：智能自动索敌"
      );
      this.callbacks.onHudUpdate(this.state);
      return this.state.manualAim;
    }

    startNewRun(modeOverride) {
      if (modeOverride) this.setGameMode(modeOverride);
      this.meta = NS.loadMeta();
      const s = this.createIdleState();
      s.gameMode = this.gameMode;
      const up = this.meta.upgrades;
      s.player.maxHp = 100 + up.vitality * 20;
      s.player.hp = s.player.maxHp;
      s.rerolls = 2 + up.reroll;
      s.nextBossTime = this.gameMode === "blitz" ? 60 : 75;
      this.state = s;
      this.mode = "playing";
      this.rebuildOrbiters();

      for (let i = 0; i < 7; i++) {
        this.spawnEnemy(i < 5 ? "blueberry" : "lemon", 265 + i * 22);
      }
      this.callbacks.onStateChange(this.mode);
      this.callbacks.onHudUpdate(this.state);
      this.callbacks.onToast(
        this.gameMode === "blitz"
          ? "🏆 3分钟极速冲分赛开始！极限擦弹与完美闪避冲刺 SSS！"
          : "♾️ 无尽甜点风暴开始！Space 完美闪避反击，Tab 切换瞄准！"
      );
    }

    bindInputs() {
      window.addEventListener("resize", () => this.renderer.resize());

      window.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(key)) {
          e.preventDefault();
        }
        this.keys.add(key);

        if (this.mode === "playing") {
          if (key === " " || key === "shift") {
            this.requestDash();
          } else if (key === "tab") {
            this.toggleAimMode();
          } else if (key === "escape") {
            this.togglePause();
          }
        } else if (this.mode === "paused") {
          if (key === "escape") this.togglePause();
        } else if (this.mode === "levelup") {
          if (key === "1" || key === "2" || key === "3") {
            this.callbacks.onChoiceHotkey(Number(key) - 1);
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.key.toLowerCase());
      });

      window.addEventListener("blur", () => {
        this.keys.clear();
        this.state.pointer.active = false;
        this.state.mouse.down = false;
      });

      // Right click = crisp Dash
      this.canvas.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        if (this.mode === "playing") this.requestDash();
      });

      // Track mouse coordinates for precision manual aiming
      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        this.state.mouse.x = x;
        this.state.mouse.y = y;

        const ptr = this.state.pointer;
        if (!ptr.active || ptr.id !== e.pointerId) return;
        const dx = x - ptr.startX;
        const dy = y - ptr.startY;
        const maxR = 44;
        const d = Math.hypot(dx, dy);
        if (d > 4) {
          const clamped = Math.min(d, maxR);
          ptr.knobX = ptr.startX + (dx / d) * clamped;
          ptr.knobY = ptr.startY + (dy / d) * clamped;
          ptr.dx = (dx / d) * (clamped / maxR);
          ptr.dy = (dy / d) * (clamped / maxR);
        } else {
          ptr.knobX = ptr.startX;
          ptr.knobY = ptr.startY;
          ptr.dx = 0;
          ptr.dy = 0;
        }
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        NS.sound.ensure();
        if (this.mode !== "playing") return;
        if (e.button === 2) return;
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        this.state.mouse.x = x;
        this.state.mouse.y = y;

        if (e.pointerType === "touch") {
          this.state.pointer = {
            active: true,
            id: e.pointerId,
            startX: x,
            startY: y,
            knobX: x,
            knobY: y,
            dx: 0,
            dy: 0,
          };
          this.canvas.setPointerCapture(e.pointerId);
        } else {
          // On desktop: holding left mouse lets you precision-aim smoothly, OR drag to move if not pressing WASD
          this.state.mouse.down = true;
          if (!this.isMovingByKeys() && !this.state.manualAim) {
            this.state.pointer = {
              active: true,
              id: e.pointerId,
              startX: x,
              startY: y,
              knobX: x,
              knobY: y,
              dx: 0,
              dy: 0,
            };
            this.canvas.setPointerCapture(e.pointerId);
          }
        }
      });

      const endPointer = (e) => {
        this.state.mouse.down = false;
        const ptr = this.state.pointer;
        if (ptr.active && ptr.id === e.pointerId) {
          ptr.active = false;
          ptr.dx = 0;
          ptr.dy = 0;
        }
      };
      this.canvas.addEventListener("pointerup", endPointer);
      this.canvas.addEventListener("pointercancel", endPointer);
    }

    isMovingByKeys() {
      return (
        this.keys.has("w") ||
        this.keys.has("s") ||
        this.keys.has("a") ||
        this.keys.has("d") ||
        this.keys.has("arrowup") ||
        this.keys.has("arrowdown") ||
        this.keys.has("arrowleft") ||
        this.keys.has("arrowright")
      );
    }

    togglePause() {
      if (this.mode === "playing") {
        this.mode = "paused";
        this.keys.clear();
        this.state.pointer.active = false;
        this.state.mouse.down = false;
        this.callbacks.onStateChange(this.mode);
      } else if (this.mode === "paused") {
        this.mode = "playing";
        this.lastFrame = performance.now();
        this.callbacks.onStateChange(this.mode);
      }
    }

    // ================= STATS & STYLE RANK =================
    getStyleRank() {
      return NS.STYLE_RANKS[this.state.styleRankIdx] || NS.STYLE_RANKS[0];
    }

    addStylePoints(pts) {
      const s = this.state;
      const prevIdx = s.styleRankIdx;
      s.stylePoints = clamp(s.stylePoints + pts, 0, 1000);
      let nextIdx = 0;
      for (let i = NS.STYLE_RANKS.length - 1; i >= 0; i--) {
        if (s.stylePoints >= NS.STYLE_RANKS[i].minPts) {
          nextIdx = i;
          break;
        }
      }
      s.styleRankIdx = nextIdx;
      if (nextIdx > s.peakStyleRankIdx) s.peakStyleRankIdx = nextIdx;
      if (nextIdx > prevIdx) {
        NS.sound.playRankUp(nextIdx);
        this.callbacks.onStylePop();
      }
    }

    getDamageMult() {
      const s = this.state;
      const powerShop = 1 + this.meta.upgrades.power * 0.1;
      const fluffy = 1 + (s.passives.fluffy || 0) * 0.08;
      const fever = s.feverTimer > 0 ? 1.18 : 1;
      return powerShop * fluffy * fever;
    }

    getCooldownMult() {
      const s = this.state;
      const whisk = Math.pow(0.9, s.passives.whisk || 0);
      const shopHaste = 1 / (1 + this.meta.upgrades.haste * 0.06);
      const styleHaste = this.getStyleRank().hasteBonus;
      const fever = s.feverTimer > 0 ? 0.72 : 1;
      return Math.max(0.28, whisk * shopHaste * styleHaste * fever);
    }

    getAreaMult() {
      return 1 + (this.state.passives.fluffy || 0) * 0.14;
    }

    getCritStats() {
      const lv = this.state.passives.macaron || 0;
      return {
        chance: 0.1 + lv * 0.09,
        mult: 1.7 + lv * 0.22,
      };
    }

    getMagnetRadius() {
      const base = 116;
      const shop = 1 + this.meta.upgrades.magnet * 0.18;
      const passive = 1 + (this.state.passives.magnet || 0) * 0.34;
      return base * shop * passive;
    }

    getMoveSpeed() {
      const boots = 1 + (this.state.passives.boots || 0) * 0.11;
      const fever = this.state.feverTimer > 0 ? 1.15 : 1;
      return 234 * boots * fever;
    }

    getDashMaxCd() {
      return Math.max(0.85, 2.05 * Math.pow(0.88, this.state.passives.boots || 0));
    }

    getAimAngle() {
      const s = this.state;
      if (s.manualAim || (s.mouse.down && !s.pointer.active)) {
        const ws = this.renderer.worldScale || 1;
        const worldMouseX = (s.mouse.x - this.renderer.width * 0.5) / ws + s.camera.x;
        const worldMouseY = (s.mouse.y - this.renderer.height * 0.5) / ws + s.camera.y;
        return Math.atan2(worldMouseY - s.player.y, worldMouseX - s.player.x);
      }
      const target = this.findNearestEnemy(s.player.x, s.player.y, 660);
      return target ? Math.atan2(target.y - s.player.y, target.x - s.player.x) : s.player.lookAngle;
    }

    haptic(pattern) {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(pattern);
        } catch {
          // ignore on unsupported browsers
        }
      }
    }

    checkDangerNear() {
      const s = this.state;
      const p = s.player;
      const dangerPad = 48;
      for (const eb of s.enemyProjectiles) {
        if (Math.hypot(eb.x - p.x, eb.y - p.y) <= p.r + eb.r + dangerPad) return true;
      }
      for (const e of s.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= p.r + e.r + 36) return true;
      }
      for (const t of s.telegraphs) {
        if (t.timer < 0.45 && Math.hypot(t.x - p.x, t.y - p.y) <= t.r + p.r + 12) return true;
      }
      return false;
    }

    // ================= MAIN LOOP =================
    startLoop() {
      const step = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
        this.lastFrame = now;

        if (this.mode === "playing") {
          this.update(dt);
        } else if (this.mode === "title") {
          this.updateTitleAmbient(dt);
        }

        this.renderer.render(this.state);
        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    }

    updateTitleAmbient(dt) {
      const s = this.state;
      s.time += dt;
      s.player.x = Math.cos(s.time * 0.55) * 45;
      s.player.y = Math.sin(s.time * 0.9) * 24;
      s.player.lookAngle = Math.sin(s.time * 0.7) * 0.4;
      s.camera.x += (s.player.x - s.camera.x) * 3 * dt;
      s.camera.y += (s.player.y - s.camera.y) * 3 * dt;
    }

    update(dt) {
      const s = this.state;

      // Micro Hit-Stop (tactile impact freeze frame — keeps camera shake alive!)
      if (s.hitStop > 0) {
        s.hitStop = Math.max(0, s.hitStop - dt);
        if (s.shake.mag > 0.1) {
          s.shake.x = rand(-s.shake.mag, s.shake.mag);
          s.shake.y = rand(-s.shake.mag, s.shake.mag);
        }
        return;
      }

      if (s.perfectFlash > 0) s.perfectFlash = Math.max(0, s.perfectFlash - dt);

      s.time += dt;

      // 3-Minute Blitz Victory Check
      if (s.gameMode === "blitz" && s.time >= BLITZ_DURATION) {
        s.time = BLITZ_DURATION;
        s.victory = true;
        s.score += 1800 + Math.round(s.player.hp * 8);
        this.finishRun();
        return;
      }

      // Shake decay
      if (s.shake.mag > 0.1) {
        s.shake.x = rand(-s.shake.mag, s.shake.mag);
        s.shake.y = rand(-s.shake.mag, s.shake.mag);
        s.shake.mag *= Math.pow(0.0009, dt);
      } else {
        s.shake.x = 0;
        s.shake.y = 0;
        s.shake.mag = 0;
      }

      // Style decay (keeps players actively weaving & fighting!)
      if (s.stylePoints > 0) {
        const decayRate = 12 + s.styleRankIdx * 8.5;
        this.addStylePoints(-decayRate * dt);
      }

      // Combo & Fever timers
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) s.combo = 0;
      }
      if (s.feverTimer > 0) {
        s.feverTimer -= dt;
        s.fever = Math.max(0, (s.feverTimer / 6.5) * 100);
        if (Math.random() < 0.4) {
          this.spawnParticle(
            s.player.x + rand(-24, 24),
            s.player.y + rand(-24, 24),
            rand(-30, 30),
            rand(-55, -15),
            rand(3, 5.5),
            ["#ff8fb1", "#ffd66b", "#6ee2c5", "#b79eff"][Math.floor(Math.random() * 4)],
            0.45,
            "star"
          );
        }
      }

      this.updateBounty(dt);
      this.updatePlayer(dt);
      this.updateCamera(dt);
      this.updateSpawner(dt);
      this.updateWeapons(dt);
      this.updateProjectiles(dt);
      this.updateEnemies(dt);
      this.updateGraze(dt);
      s.dangerNear = this.checkDangerNear();
      this.updateTelegraphs(dt);
      this.updatePickups(dt);
      this.updateEffects(dt);

      s.hudTick += dt;
      if (s.hudTick >= 0.05) {
        s.hudTick = 0;
        this.callbacks.onHudUpdate(s);
      }
    }

    // ================= COMPETITIVE BOUNTIES =================
    updateBounty(dt) {
      const s = this.state;
      if (s.bounty) {
        s.bounty.timer -= dt;
        if (s.bounty.progress >= s.bounty.target) {
          const b = s.bounty;
          const mult = this.getStyleRank().mult;
          const bonusScore = Math.round(b.scoreReward * mult);
          s.score += bonusScore;
          s.coins += b.coinReward;
          s.fever = Math.min(100, s.fever + 25);
          this.addStylePoints(140);
          NS.sound.playBountyWin();
          this.callbacks.onToast(`🎯 悬赏达成！+${bonusScore}分 · 🪙+${b.coinReward}`);
          s.bounty = null;
          s.bountyCooldown = 22;
        } else if (s.bounty.timer <= 0) {
          s.bounty = null;
          s.bountyCooldown = 18;
        }
      } else {
        s.bountyCooldown -= dt;
        if (s.bountyCooldown <= 0 && (s.gameMode !== "blitz" || BLITZ_DURATION - s.time > 20)) {
          const tpl = NS.BOUNTY_TEMPLATES[Math.floor(Math.random() * NS.BOUNTY_TEMPLATES.length)];
          s.bounty = {
            ...tpl,
            progress: 0,
            timer: tpl.duration,
          };
          this.callbacks.onToast(`🎯 新竞技悬赏：${tpl.desc}`);
        }
      }
    }

    progressBounty(type, amount = 1) {
      const b = this.state.bounty;
      if (!b) return;
      if (b.type === type) {
        b.progress = Math.min(b.target, b.progress + amount);
      } else if (type === "kills" && b.type === "nohit_kills") {
        b.progress = Math.min(b.target, b.progress + amount);
      }
    }

    // ================= PLAYER MOVEMENT & PERFECT DASH =================
    updatePlayer(dt) {
      const s = this.state;
      const p = s.player;
      p.dashMaxCd = this.getDashMaxCd();
      if (p.invuln > 0) p.invuln -= dt;
      if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
      if (p.grazeGlow > 0) p.grazeGlow = Math.max(0, p.grazeGlow - dt * 2.8);
      if (p.dashBuffer > 0) {
        p.dashBuffer -= dt;
        if (p.dashCd <= 0 && p.dashTimer <= 0) {
          p.dashBuffer = 0;
          this.executeDash();
        }
      }

      const creamLv = s.passives.cream || 0;
      if (creamLv > 0 && p.hp < p.maxHp) {
        p.regenAcc += creamLv * 1.15 * dt;
        if (p.regenAcc >= 1) {
          const heal = Math.floor(p.regenAcc);
          p.regenAcc -= heal;
          p.hp = Math.min(p.maxHp, p.hp + heal);
        }
      }

      let ix = 0;
      let iy = 0;
      if (this.keys.has("w") || this.keys.has("arrowup")) iy -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) iy += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) ix -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) ix += 1;

      if (ix === 0 && iy === 0 && s.pointer.active) {
        ix = s.pointer.dx;
        iy = s.pointer.dy;
      }

      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
      if (len > 0.1) {
        p.dashDirX = ix / (len || 1);
        p.dashDirY = iy / (len || 1);
      }

      const moveSpeed = this.getMoveSpeed();
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        const dashSpeed = moveSpeed * 3.05;
        p.vx = p.dashDirX * dashSpeed;
        p.vy = p.dashDirY * dashSpeed;
        p.squishX = 1.28;
        p.squishY = 0.76;
        s.afterimages.push({ x: p.x, y: p.y, r: p.r, sx: p.squishX, sy: p.squishY, life: 0.22, maxLife: 0.22 });
        if (p.dashTimer <= 0) {
          // Elastic landing squash bounce
          p.squishX = 0.86;
          p.squishY = 1.18;
        }
      } else {
        // Crisp arcade responsiveness: snappy turn & clean stop
        const targetVx = ix * moveSpeed;
        const targetVy = iy * moveSpeed;
        const accel = Math.min(1, dt * (len > 0.05 ? 24 : 20));
        p.vx += (targetVx - p.vx) * accel;
        p.vy += (targetVy - p.vy) * accel;
        p.squishX += (1 - p.squishX) * Math.min(1, dt * 15);
        p.squishY += (1 - p.squishY) * Math.min(1, dt * 15);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Eyes follow aim direction
      p.lookAngle = this.getAimAngle();
    }

    requestDash() {
      const p = this.state.player;
      if (p.dashCd <= 0 && p.dashTimer <= 0) {
        this.executeDash();
      } else {
        // 150ms Input Buffer so rapid dashes feel buttery & zero-drop!
        p.dashBuffer = 0.15;
      }
    }

    executeDash() {
      const s = this.state;
      const p = s.player;
      p.dashTimer = 0.19;
      p.invuln = Math.max(p.invuln, 0.3);
      p.dashCd = this.getDashMaxCd();

      const dangerNear = this.checkDangerNear();

      if (dangerNear) {
        this.triggerPerfectDodge();
      } else {
        NS.sound.playDash();
        s.rings.push({
          x: p.x,
          y: p.y,
          maxR: 78 * this.getAreaMult(),
          life: 0.26,
          maxLife: 0.26,
          fillColor: "rgba(255, 198, 218, ALPHA)",
          strokeColor: "rgba(255, 148, 186, ALPHA)",
          lineWidth: 3,
        });
        for (let i = 0; i < 9; i++) {
          const ang = rand(0, Math.PI * 2);
          this.spawnParticle(
            p.x,
            p.y,
            Math.cos(ang) * rand(60, 155),
            Math.sin(ang) * rand(60, 155),
            rand(3.5, 6),
            i % 2 === 0 ? "#ffd0e0" : "#ffffff",
            0.32,
            "spark"
          );
        }
      }
    }

    triggerPerfectDodge() {
      const s = this.state;
      const p = s.player;
      s.perfectDodges += 1;
      p.dashCd *= 0.35; // 65% instant cooldown refund!
      p.invuln = Math.max(p.invuln, 0.55);
      p.grazeGlow = 1.4;
      s.hitStop = 0.055; // Crisp 55ms impact freeze!
      s.perfectFlash = 0.26;
      this.addShake(9);
      this.haptic([18, 22, 28]);
      NS.sound.playPerfectDodge();

      const bonusScore = Math.round(180 * this.getStyleRank().mult);
      s.score += bonusScore;
      s.fever = Math.min(100, s.fever + 16);
      this.addStylePoints(115);
      this.progressBounty("pdodge", 1);

      // Clear nearby enemy projectiles into star sparks
      const clearR = 175 * this.getAreaMult();
      for (let i = s.enemyProjectiles.length - 1; i >= 0; i--) {
        const eb = s.enemyProjectiles[i];
        if (Math.hypot(eb.x - p.x, eb.y - p.y) <= clearR) {
          for (let k = 0; k < 5; k++) {
            const a = rand(0, Math.PI * 2);
            this.spawnParticle(eb.x, eb.y, Math.cos(a) * 140, Math.sin(a) * 140, 4, "#6ee2c5", 0.35, "star");
          }
          s.enemyProjectiles.splice(i, 1);
        }
      }

      // Counter Frosting Burst damages & pushes nearby enemies!
      const counterDmg = 34 * this.getDamageMult() * (1 + s.level * 0.08);
      for (const e of [...s.enemies]) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= clearR + e.r) {
          this.damageEnemy(e, counterDmg, "boba", p.x, p.y, 75, true);
          e.slowTimer = Math.max(e.slowTimer, 1.4);
        }
      }

      s.rings.push({
        x: p.x,
        y: p.y,
        maxR: clearR,
        life: 0.38,
        maxLife: 0.38,
        fillColor: "rgba(110, 226, 197, ALPHA)",
        strokeColor: "rgba(79, 216, 184, ALPHA)",
        lineWidth: 6,
      });

      s.texts.push({
        x: p.x,
        y: p.y - 34,
        vy: -55,
        text: `⚡ 完美闪避 +${bonusScore}`,
        color: "#0fa982",
        size: 18,
        crit: true,
        life: 0.9,
        maxLife: 0.9,
      });

      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18;
        this.spawnParticle(
          p.x,
          p.y,
          Math.cos(a) * rand(140, 260),
          Math.sin(a) * rand(140, 260),
          5,
          i % 2 === 0 ? "#6ee2c5" : "#ffd66b",
          0.42,
          "spark"
        );
      }
    }

    // ================= BULLET-HELL GRAZE SYSTEM =================
    updateGraze(dt) {
      const s = this.state;
      const p = s.player;
      const grazeR = p.r + 32;

      // Graze enemy projectiles
      for (const eb of s.enemyProjectiles) {
        if (eb.grazed) continue;
        const d = Math.hypot(eb.x - p.x, eb.y - p.y);
        if (d <= grazeR + eb.r && d > p.r * 0.8 + eb.r) {
          eb.grazed = true;
          this.onGraze(eb.x, eb.y, true);
        }
      }

      // Graze close enemies (per-enemy cooldown)
      for (const e of s.enemies) {
        if (e.grazeCd > 0) {
          e.grazeCd -= dt;
          continue;
        }
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= grazeR + e.r && d > p.r * 0.88 + e.r) {
          e.grazeCd = 1.6;
          this.onGraze((e.x + p.x) * 0.5, (e.y + p.y) * 0.5, false);
        }
      }
    }

    onGraze(x, y, isBullet) {
      const s = this.state;
      const p = s.player;
      s.grazeCount += 1;
      p.grazeGlow = 1.0;
      p.dashCd = Math.max(0, p.dashCd - (isBullet ? 0.32 : 0.16));
      s.fever = Math.min(100, s.fever + (isBullet ? 4.5 : 2.2));
      const pts = Math.round((isBullet ? 45 : 20) * this.getStyleRank().mult);
      s.score += pts;
      this.addStylePoints(isBullet ? 38 : 18);
      this.progressBounty("graze", 1);
      NS.sound.playGraze();

      for (let i = 0; i < 4; i++) {
        const a = rand(0, Math.PI * 2);
        this.spawnParticle(x, y, Math.cos(a) * rand(80, 160), Math.sin(a) * rand(80, 160), 3.6, "#5ae0be", 0.24, "spark");
      }

      if (s.texts.length < 44) {
        s.texts.push({
          x: x + rand(-8, 8),
          y: y - 14,
          vy: -48,
          text: isBullet ? `⚡擦弹 +${pts}` : `⚡+${pts}`,
          color: "#15a984",
          size: isBullet ? 13 : 11,
          crit: false,
          life: 0.5,
          maxLife: 0.5,
        });
      }
    }

    updateCamera(dt) {
      const s = this.state;
      // Slight look-ahead in velocity direction makes movement feel extra dynamic!
      const leadX = s.player.x + s.player.vx * 0.11;
      const leadY = s.player.y + s.player.vy * 0.11;
      const smooth = Math.min(1, dt * 9.5);
      s.camera.x += (leadX - s.camera.x) * smooth;
      s.camera.y += (leadY - s.camera.y) * smooth;
    }

    // ================= WAVE & ENEMY SPAWNER =================
    updateSpawner(dt) {
      const s = this.state;
      const isBlitz = s.gameMode === "blitz";

      let wIdx = 0;
      for (let i = 0; i < NS.WAVES.length; i++) {
        const threshold = isBlitz ? NS.WAVES[i].time * 0.72 : NS.WAVES[i].time;
        if (s.time >= threshold) wIdx = i;
      }
      if (wIdx !== s.waveIndex) {
        s.waveIndex = wIdx;
        this.callbacks.onToast(`✨ ${NS.WAVES[wIdx].label}`);
      }

      // Boss spawn
      if (s.time >= s.nextBossTime) {
        s.nextBossTime += isBlitz ? 75 : 90;
        s.bossCount += 1;
        this.spawnEnemy("bossPudding", Math.max(this.renderer.width, this.renderer.height) * 0.55);
        this.addShake(10);
        NS.sound.playNova();
        this.callbacks.onToast("👑 草莓布丁大王驾到！击败掉落彩虹盲盒！");
      }

      s.spawnTimer -= dt;
      if (s.spawnTimer > 0) return;

      const t = s.time * (isBlitz ? 1.28 : 1.0);
      const interval = Math.max(0.22, 1.06 - t * 0.0038);
      s.spawnTimer = interval;

      if (s.enemies.length >= 160) return;

      const batch = 1 + Math.floor(t / 38) + (Math.random() < 0.38 ? 1 : 0);
      for (let i = 0; i < batch; i++) {
        this.spawnEnemy(this.pickEnemyType(t));
      }
    }

    pickEnemyType(t) {
      const r = Math.random();
      if (t < 24) return r < 0.72 ? "blueberry" : "lemon";
      if (t < 58) {
        if (r < 0.36) return "blueberry";
        if (r < 0.66) return "lemon";
        if (r < 0.86) return "matcha";
        if (r < 0.95) return "peach";
        return "grape";
      }
      if (t < 115) {
        if (r < 0.22) return "blueberry";
        if (r < 0.44) return "lemon";
        if (r < 0.68) return "matcha";
        if (r < 0.88) return "peach";
        return "grape";
      }
      if (r < 0.14) return "blueberry";
      if (r < 0.35) return "lemon";
      if (r < 0.58) return "matcha";
      if (r < 0.82) return "peach";
      return "grape";
    }

    spawnEnemy(typeId, forcedDist = null) {
      const s = this.state;
      const def = NS.ENEMIES[typeId];
      const ang = rand(0, Math.PI * 2);
      const ws = this.renderer.worldScale || 1;
      const dist =
        forcedDist || Math.hypot((this.renderer.width / ws) * 0.5, (this.renderer.height / ws) * 0.5) + rand(55, 125);
      const x = s.player.x + Math.cos(ang) * dist;
      const y = s.player.y + Math.sin(ang) * dist;

      const timeScale = 1 + s.time * 0.0115 + (def.boss ? s.bossCount * 0.42 : 0);
      const maxHp = Math.round(def.hp * timeScale);

      s.enemies.push({
        typeId,
        name: def.name,
        color: def.color,
        highlight: def.highlight,
        cheek: def.cheek,
        x,
        y,
        r: def.radius,
        hp: maxHp,
        maxHp,
        speed: def.speed * (1 + Math.min(0.48, s.time * 0.0015)),
        damage: def.damage * (1 + s.time * 0.003),
        xp: def.xp,
        score: def.score,
        shooter: !!def.shooter,
        elite: !!def.elite,
        boss: !!def.boss,
        phase: rand(0, Math.PI * 2),
        hitFlash: 0,
        slowTimer: 0,
        shootTimer: rand(1.1, 2.2),
        bossSkillTimer: 3.0,
        orbitHitCd: 0,
        grazeCd: 0,
      });
    }

    // ================= WEAPONS =================
    rebuildOrbiters() {
      const s = this.state;
      const lv = s.weapons.ribbon || 0;
      if (lv <= 0) {
        s.orbiters = [];
        return;
      }
      const evolved = lv >= 6;
      const count = evolved ? 8 : lv + 1;
      const list = [];
      for (let i = 0; i < count; i++) {
        const ring = evolved && i >= 4 ? 1 : 0;
        list.push({
          idx: i,
          ring,
          angleOffset: (Math.PI * 2 * (evolved ? i % 4 : i)) / (evolved ? 4 : count),
          x: s.player.x,
          y: s.player.y,
          r: evolved ? 13 : 10 + lv * 0.8,
          evolved,
          trail: [],
        });
      }
      s.orbiters = list;
    }

    updateWeapons(dt) {
      const s = this.state;
      const cdMult = this.getCooldownMult();
      const areaMult = this.getAreaMult();

      if (s.weapons.boba) {
        s.weaponTimers.boba -= dt;
        if (s.weaponTimers.boba <= 0) {
          const lv = s.weapons.boba;
          const evolved = lv >= 6;
          const baseCd = evolved ? 0.24 : [0, 0.48, 0.43, 0.36, 0.34, 0.29][lv];
          s.weaponTimers.boba = baseCd * cdMult;
          this.fireBoba(lv, evolved, areaMult);
        }
      }

      if (s.weapons.ribbon && s.orbiters.length > 0) {
        const lv = s.weapons.ribbon;
        const evolved = lv >= 6;
        const spinSpeed = (evolved ? 4.5 : 2.4 + lv * 0.35) / Math.sqrt(cdMult);
        s.orbitAngle += spinSpeed * dt;
        const baseRadius = (evolved ? 94 : 68 + lv * 8) * areaMult;
        const dmg = (evolved ? 38 : 13 + lv * 5) * this.getDamageMult();

        for (const orb of s.orbiters) {
          const rDist = orb.ring === 1 ? baseRadius * 1.48 : baseRadius;
          const dir = orb.ring === 1 ? -0.82 : 1;
          const ang = s.orbitAngle * dir + orb.angleOffset;
          orb.x = s.player.x + Math.cos(ang) * rDist;
          orb.y = s.player.y + Math.sin(ang) * rDist;
          orb.trail.push({ x: orb.x, y: orb.y });
          if (orb.trail.length > 8) orb.trail.shift();

          const hitR = orb.r * areaMult;
          for (const e of s.enemies) {
            if (e.orbitHitCd > 0) continue;
            const rr = hitR + e.r;
            if (distSq(orb.x, orb.y, e.x, e.y) <= rr * rr) {
              e.orbitHitCd = evolved ? 0.16 : 0.24;
              this.damageEnemy(e, dmg, "ribbon", orb.x, orb.y, 18);
            }
          }
        }
      }

      if (s.weapons.mint) {
        s.weaponTimers.mint -= dt;
        if (s.weaponTimers.mint <= 0) {
          const lv = s.weapons.mint;
          const evolved = lv >= 6;
          const baseCd = evolved ? 0.92 : [0, 1.65, 1.5, 1.22, 1.14, 1.02][lv];
          s.weaponTimers.mint = baseCd * cdMult;
          this.fireMintChain(lv, evolved, areaMult);
        }
      }

      if (s.weapons.sakura) {
        s.weaponTimers.sakura -= dt;
        if (s.weaponTimers.sakura <= 0) {
          const lv = s.weapons.sakura;
          const evolved = lv >= 6;
          const baseCd = evolved ? 0.7 : [0, 1.35, 1.24, 1.12, 1.02, 0.9][lv];
          s.weaponTimers.sakura = baseCd * cdMult;
          this.fireSakura(lv, evolved, areaMult);
        }
      }

      if (s.weapons.nova) {
        s.weaponTimers.nova -= dt;
        if (s.weaponTimers.nova <= 0) {
          const lv = s.weapons.nova;
          const evolved = lv >= 6;
          const baseCd = evolved ? 1.8 : [0, 3.2, 2.9, 2.4, 2.25, 2.05][lv];
          s.weaponTimers.nova = baseCd * cdMult;
          this.fireNova(lv, evolved, areaMult);
        }
      }

      if (s.weapons.laser) {
        s.weaponTimers.laser -= dt;
        if (s.weaponTimers.laser <= 0) {
          const lv = s.weapons.laser;
          const evolved = lv >= 6;
          const baseCd = evolved ? 2.1 : [0, 3.4, 3.1, 2.6, 2.45, 2.3][lv];
          s.weaponTimers.laser = baseCd * cdMult;
          this.fireLaser(lv, evolved, areaMult);
        }
      }

      for (let i = s.lasers.length - 1; i >= 0; i--) {
        const l = s.lasers[i];
        l.life -= dt;
        l.x = s.player.x;
        l.y = s.player.y;
        l.angle += l.sweepSpeed * dt;
        l.tickTimer -= dt;
        if (l.tickTimer <= 0) {
          l.tickTimer = 0.085;
          const ex = l.x + Math.cos(l.angle) * l.length;
          const ey = l.y + Math.sin(l.angle) * l.length;
          const hitHalfW = l.width * 0.55;
          for (const e of s.enemies) {
            const thresh = hitHalfW + e.r;
            if (pointToSegmentDistSq(e.x, e.y, l.x, l.y, ex, ey) <= thresh * thresh) {
              this.damageEnemy(e, l.tickDmg, "laser", e.x, e.y, 4);
              if (Math.random() < 0.35) {
                this.spawnParticle(e.x, e.y, rand(-110, 110), rand(-110, 110), rand(3, 5), "#fff4b8", 0.25, "spark");
              }
            }
          }
        }
        if (l.life <= 0) s.lasers.splice(i, 1);
      }
    }

    fireBoba(lv, evolved, areaMult) {
      const s = this.state;
      const baseAngle = this.getAimAngle();
      const count = evolved ? 5 : [0, 1, 2, 2, 3, 4][lv];
      const pierce = evolved ? 4 : lv >= 3 ? (lv >= 5 ? 3 : 2) : 1;
      const speed = evolved ? 600 : 490 + lv * 24;
      const dmg = (evolved ? 38 : [0, 17, 21, 24, 28, 33][lv]) * this.getDamageMult();
      const spread = 0.135;
      const colors = evolved ? ["#ffd66b", "#ffb36b"] : ["#ff9ec4", "#ffb598", "#c5adff", "#88e6ce"];

      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) * 0.5) * spread;
        const ang = baseAngle + offset;
        s.projectiles.push({
          kind: "boba",
          weaponId: "boba",
          x: s.player.x + Math.cos(ang) * 16,
          y: s.player.y + Math.sin(ang) * 16,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          r: (evolved ? 9.5 : 7.5) * areaMult,
          dmg,
          pierce,
          life: 1.45,
          evolved,
          color: colors[i % colors.length],
          border: evolved ? "#f59e0b" : "#f06595",
          hitSet: new Set(),
        });
      }
      // Subtle tactile squish pulse on shot
      s.player.squishX = Math.max(s.player.squishX, 1.07);
      s.player.squishY = Math.min(s.player.squishY, 0.94);
      NS.sound.playShoot();
    }

    fireMintChain(lv, evolved, areaMult) {
      const s = this.state;
      const streams = evolved ? 2 : lv >= 4 ? 2 : 1;
      const maxJumps = evolved ? 10 : [0, 3, 5, 5, 7, 8][lv];
      const range = (evolved ? 290 : 210 + lv * 22) * areaMult;
      const dmg = (evolved ? 48 : [0, 22, 28, 32, 36, 42][lv]) * this.getDamageMult();
      let firedAny = false;

      for (let st = 0; st < streams; st++) {
        const visited = new Set();
        let curX = s.player.x;
        let curY = s.player.y;
        const pts = [{ x: curX, y: curY }];

        for (let hop = 0; hop < maxJumps; hop++) {
          let best = null;
          let bestD = range * range;
          for (const e of s.enemies) {
            if (visited.has(e) || e.hp <= 0) continue;
            const d2 = distSq(curX, curY, e.x, e.y);
            if (d2 < bestD) {
              bestD = d2;
              best = e;
            }
          }
          if (!best) break;
          visited.add(best);
          firedAny = true;

          const midX = (curX + best.x) * 0.5 + rand(-18, 18);
          const midY = (curY + best.y) * 0.5 + rand(-18, 18);
          pts.push({ x: midX, y: midY }, { x: best.x, y: best.y });
          this.damageEnemy(best, dmg, "mint", curX, curY, 6);
          best.slowTimer = Math.max(best.slowTimer, evolved ? 1.5 : 0.7);
          curX = best.x;
          curY = best.y;
        }

        if (pts.length > 1) {
          s.lightnings.push({ points: pts, life: 0.22, maxLife: 0.22, evolved });
          if (evolved) {
            const tail = pts[pts.length - 1];
            s.rings.push({
              x: tail.x,
              y: tail.y,
              maxR: 92 * areaMult,
              life: 0.3,
              maxLife: 0.3,
              fillColor: "rgba(124, 224, 255, ALPHA)",
              strokeColor: "rgba(79, 216, 184, ALPHA)",
              lineWidth: 3.5,
            });
            for (const e of s.enemies) {
              if (distSq(tail.x, tail.y, e.x, e.y) <= Math.pow(92 * areaMult + e.r, 2)) {
                this.damageEnemy(e, dmg * 0.65, "mint", tail.x, tail.y, 12);
              }
            }
          }
        }
      }
      if (firedAny) NS.sound.playZap();
    }

    fireSakura(lv, evolved, areaMult) {
      const s = this.state;
      const count = evolved ? 8 : [0, 2, 3, 4, 5, 6][lv];
      const dmg = (evolved ? 36 : [0, 15, 19, 24, 27, 32][lv]) * this.getDamageMult();
      const speed = evolved ? 440 : 330 + lv * 20;
      const splashR = (evolved ? 72 : lv >= 2 ? 36 + lv * 6 : 0) * areaMult;

      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + rand(-0.2, 0.2);
        s.projectiles.push({
          kind: "sakura",
          weaponId: "sakura",
          x: s.player.x,
          y: s.player.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          speed,
          r: (evolved ? 9 : 7.5) * areaMult,
          dmg,
          pierce: 1,
          splashR,
          homing: true,
          evolved,
          life: 2.3,
          hitSet: new Set(),
        });
      }
      NS.sound.playShoot();
    }

    fireNova(lv, evolved, areaMult) {
      const s = this.state;
      const radius = (evolved ? 235 : [0, 125, 152, 165, 195, 215][lv]) * areaMult;
      const dmg = (evolved ? 52 : [0, 20, 26, 31, 38, 45][lv]) * this.getDamageMult();

      const triggerRing = (r, d) => {
        s.rings.push({
          x: s.player.x,
          y: s.player.y,
          maxR: r,
          life: 0.42,
          maxLife: 0.42,
          fillColor: evolved ? "rgba(130, 224, 255, ALPHA)" : "rgba(182, 232, 255, ALPHA)",
          strokeColor: evolved ? "rgba(183, 158, 255, ALPHA)" : "rgba(124, 200, 255, ALPHA)",
          lineWidth: evolved ? 6 : 4.5,
        });
        for (const e of s.enemies) {
          const dist = Math.hypot(e.x - s.player.x, e.y - s.player.y);
          if (dist <= r + e.r) {
            this.damageEnemy(e, d, "nova", s.player.x, s.player.y, e.boss ? 12 : 46);
            e.slowTimer = Math.max(e.slowTimer, evolved ? 2.4 : 1.4);
          }
        }
      };

      triggerRing(radius, dmg);
      if (evolved) triggerRing(radius * 0.72, dmg * 0.6);
      NS.sound.playNova();
    }

    fireLaser(lv, evolved, areaMult) {
      const s = this.state;
      const baseAngle = this.getAimAngle();
      const beams = evolved ? 2 : 1;
      const duration = evolved ? 0.95 : 0.55 + lv * 0.08;
      const width = (evolved ? 28 : 14 + lv * 2.6) * areaMult;
      const tickDmg = (evolved ? 26 : [0, 9, 12, 14, 18, 22][lv]) * this.getDamageMult();

      for (let i = 0; i < beams; i++) {
        const offset = i === 0 ? -0.32 : Math.PI - 0.32;
        s.lasers.push({
          x: s.player.x,
          y: s.player.y,
          angle: baseAngle + offset,
          sweepSpeed: evolved ? 1.25 : 0.9 + lv * 0.08,
          length: 620 * areaMult,
          width,
          tickDmg,
          tickTimer: 0,
          life: duration,
          maxLife: duration,
        });
      }
      NS.sound.playLaser();
    }

    // ================= PROJECTILES & ENEMIES =================
    updateProjectiles(dt) {
      const s = this.state;

      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const b = s.projectiles[i];
        b.life -= dt;
        if (b.life <= 0) {
          s.projectiles.splice(i, 1);
          continue;
        }

        if (b.homing) {
          const tgt = this.findNearestEnemy(b.x, b.y, 460);
          if (tgt) {
            const desired = Math.atan2(tgt.y - b.y, tgt.x - b.x);
            const cur = Math.atan2(b.vy, b.vx);
            let diff = desired - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const nextAng = cur + clamp(diff, -5.8 * dt, 5.8 * dt);
            b.vx = Math.cos(nextAng) * b.speed;
            b.vy = Math.sin(nextAng) * b.speed;
          }
          if (Math.random() < 0.3) {
            this.spawnParticle(b.x, b.y, rand(-20, 20), rand(-20, 20), 2.8, "#ffc4dc", 0.24);
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let remove = false;
        for (const e of s.enemies) {
          if (e.hp <= 0 || b.hitSet.has(e)) continue;
          const rr = b.r + e.r;
          if (distSq(b.x, b.y, e.x, e.y) <= rr * rr) {
            b.hitSet.add(e);
            this.damageEnemy(e, b.dmg, b.weaponId, b.x, b.y, 16);

            if (b.kind === "boba" && b.evolved && !b.isMini) {
              for (let k = 0; k < 3; k++) {
                const a = rand(0, Math.PI * 2);
                s.projectiles.push({
                  kind: "boba",
                  weaponId: "boba",
                  isMini: true,
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(a) * 340,
                  vy: Math.sin(a) * 340,
                  r: 5.5,
                  dmg: b.dmg * 0.45,
                  pierce: 1,
                  life: 0.42,
                  color: "#ffe08a",
                  border: "#ff9d76",
                  hitSet: new Set([e]),
                });
              }
            }

            if (b.splashR > 0) {
              s.rings.push({
                x: b.x,
                y: b.y,
                maxR: b.splashR,
                life: 0.24,
                maxLife: 0.24,
                fillColor: "rgba(255, 172, 208, ALPHA)",
                strokeColor: "rgba(255, 128, 176, ALPHA)",
                lineWidth: 2.5,
              });
              for (const other of s.enemies) {
                if (other === e || other.hp <= 0) continue;
                if (distSq(b.x, b.y, other.x, other.y) <= Math.pow(b.splashR + other.r, 2)) {
                  this.damageEnemy(other, b.dmg * 0.62, b.weaponId, b.x, b.y, 6);
                }
              }
            }

            b.pierce -= 1;
            if (b.pierce <= 0) {
              remove = true;
              break;
            }
          }
        }
        if (remove) s.projectiles.splice(i, 1);
      }

      // Enemy projectiles
      const p = s.player;
      for (let i = s.enemyProjectiles.length - 1; i >= 0; i--) {
        const eb = s.enemyProjectiles[i];
        eb.life -= dt;
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (eb.life <= 0) {
          s.enemyProjectiles.splice(i, 1);
          continue;
        }
        const rr = eb.r + p.r * 0.72;
        if (distSq(eb.x, eb.y, p.x, p.y) <= rr * rr) {
          this.damagePlayer(eb.damage);
          s.enemyProjectiles.splice(i, 1);
        }
      }
    }

    updateEnemies(dt) {
      const s = this.state;
      const p = s.player;
      const enemies = s.enemies;

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
          enemies.splice(i, 1);
          continue;
        }
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.slowTimer > 0) e.slowTimer -= dt;
        if (e.orbitHitCd > 0) e.orbitHitCd -= dt;

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (!e.boss && dist > 1450) {
          enemies.splice(i, 1);
          continue;
        }

        const spd = e.speed * (e.slowTimer > 0 ? 0.48 : 1);
        if (e.shooter && dist < 245) {
          e.x += (-dy / dist) * spd * 0.58 * dt;
          e.y += (dx / dist) * spd * 0.58 * dt;
        } else {
          e.x += (dx / dist) * spd * dt;
          e.y += (dy / dist) * spd * dt;
        }

        if (e.shooter && dist < 460) {
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = 2.4;
            const ang = Math.atan2(dy, dx);
            s.enemyProjectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 195,
              vy: Math.sin(ang) * 195,
              r: 7.5,
              damage: e.damage,
              life: 3.2,
              grazed: false,
            });
          }
        }

        if (e.boss) {
          e.bossSkillTimer -= dt;
          if (e.bossSkillTimer <= 0) {
            e.bossSkillTimer = 3.2;
            if (Math.random() < 0.58) {
              const count = 14;
              const offset = rand(0, Math.PI);
              for (let k = 0; k < count; k++) {
                const a = offset + (Math.PI * 2 * k) / count;
                s.enemyProjectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(a) * 185,
                  vy: Math.sin(a) * 185,
                  r: 8.5,
                  damage: 14,
                  life: 3.4,
                  grazed: false,
                });
              }
            } else {
              s.telegraphs.push({
                x: p.x + p.vx * 0.22,
                y: p.y + p.vy * 0.22,
                r: 95,
                timer: 1.0,
                duration: 1.0,
                damage: 20,
              });
            }
          }
        }

        const touchR = e.r + p.r * 0.78;
        if (dist < touchR) {
          this.damagePlayer(e.damage);
          e.x -= (dx / dist) * 18;
          e.y -= (dy / dist) * 18;
        }
      }

      const n = enemies.length;
      for (let i = 0; i < n; i++) {
        const a = enemies[i];
        for (let j = i + 1; j < n; j++) {
          const b = enemies[j];
          const minD = (a.r + b.r) * 0.86;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.01 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            const push = (minD - d) * 0.25;
            const nx = dx / d;
            const ny = dy / d;
            if (!a.boss) {
              a.x -= nx * push;
              a.y -= ny * push;
            }
            if (!b.boss) {
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }
      }
    }

    updateTelegraphs(dt) {
      const s = this.state;
      for (let i = s.telegraphs.length - 1; i >= 0; i--) {
        const t = s.telegraphs[i];
        t.timer -= dt;
        if (t.timer <= 0) {
          s.rings.push({
            x: t.x,
            y: t.y,
            maxR: t.r,
            life: 0.35,
            maxLife: 0.35,
            fillColor: "rgba(255, 130, 174, ALPHA)",
            strokeColor: "rgba(240, 101, 149, ALPHA)",
            lineWidth: 4,
          });
          this.addShake(6);
          NS.sound.playNova();
          if (Math.hypot(s.player.x - t.x, s.player.y - t.y) <= t.r + s.player.r * 0.6) {
            this.damagePlayer(t.damage);
          }
          s.telegraphs.splice(i, 1);
        }
      }
    }

    damageEnemy(enemy, rawDmg, weaponId, srcX, srcY, knockback = 0, forceCrit = false) {
      if (enemy.hp <= 0) return;
      const s = this.state;
      const critInfo = this.getCritStats();
      const isCrit = forceCrit || Math.random() < critInfo.chance;
      const finalDmg = Math.max(1, Math.round(rawDmg * (isCrit ? critInfo.mult : 1)));

      enemy.hp -= finalDmg;
      enemy.hitFlash = 0.085;
      s.weaponDamage[weaponId] = (s.weaponDamage[weaponId] || 0) + finalDmg;

      const dx = enemy.x - srcX;
      const dy = enemy.y - srcY;
      const d = Math.hypot(dx, dy) || 1;
      if (knockback > 0 && !enemy.boss) {
        enemy.x += (dx / d) * knockback * 0.38;
        enemy.y += (dy / d) * knockback * 0.38;
      }

      // Crisp directional impact sparks
      if (isCrit || Math.random() < 0.45) {
        const baseAng = Math.atan2(dy, dx);
        for (let k = 0; k < (isCrit ? 3 : 1); k++) {
          const a = baseAng + rand(-0.6, 0.6);
          this.spawnParticle(
            enemy.x,
            enemy.y,
            Math.cos(a) * rand(120, 240),
            Math.sin(a) * rand(120, 240),
            isCrit ? 4.5 : 3.2,
            isCrit ? "#ffd66b" : "#ffffff",
            0.22,
            "spark"
          );
        }
      }

      if (s.texts.length < 48 || isCrit) {
        s.texts.push({
          x: enemy.x + rand(-10, 10),
          y: enemy.y - enemy.r * 0.6,
          vy: isCrit ? -72 : -48,
          text: isCrit ? `✦${finalDmg}` : `${finalDmg}`,
          color: isCrit ? "#f59e0b" : "#e85c8c",
          size: isCrit ? 18 : 13,
          crit: isCrit,
          life: isCrit ? 0.62 : 0.45,
          maxLife: isCrit ? 0.62 : 0.45,
        });
      }

      if (enemy.hp <= 0) {
        this.onEnemyKilled(enemy, isCrit);
      } else if (isCrit) {
        NS.sound.playPop(true);
      }
    }

    onEnemyKilled(enemy, isCrit) {
      const s = this.state;
      s.kills += 1;
      s.combo += 1;
      s.comboTimer = 2.7;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;

      const styleRank = this.getStyleRank();
      const wealthMult = 1 + this.meta.upgrades.wealth * 0.18;
      const feverMult = s.feverTimer > 0 ? 1.5 : 1;
      s.score += Math.round(enemy.score * styleRank.mult * feverMult);

      this.addStylePoints(enemy.boss ? 260 : enemy.elite ? 55 : isCrit ? 22 : 14);
      this.progressBounty("kills", 1);

      // Micro Hit-Stop & punchy shake on Elites & Bosses!
      if (enemy.boss) {
        s.hitStop = 0.08;
        this.addShake(14);
        this.haptic([24, 24, 42]);
      } else if (enemy.elite) {
        s.hitStop = 0.032;
        this.addShake(5);
      } else if (isCrit) {
        this.addShake(2.2);
      }

      if (s.feverTimer <= 0) {
        s.fever = Math.min(100, s.fever + (enemy.boss ? 40 : enemy.elite ? 10 : 2.6));
        if (s.fever >= 100) {
          s.feverTimer = 6.5;
          NS.sound.playFever();
          this.addShake(6);
          this.callbacks.onToast("🌈 糖霜狂热 SUGAR RUSH！攻速与积分暴涨！");
        }
      }

      const coinRoll = enemy.boss ? 26 : enemy.elite ? 5 : Math.random() < 0.25 ? 1 : 0;
      if (coinRoll > 0) {
        s.coins += Math.max(1, Math.round(coinRoll * wealthMult * feverMult));
      }

      NS.sound.playPop(isCrit || enemy.elite || enemy.boss);
      const count = enemy.boss ? 36 : enemy.elite ? 16 : 8;
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(50, enemy.boss ? 300 : 180);
        this.spawnParticle(
          enemy.x,
          enemy.y,
          Math.cos(a) * sp,
          Math.sin(a) * sp,
          rand(3.5, enemy.boss ? 9 : 6),
          i % 3 === 0 ? "#ffffff" : enemy.color,
          rand(0.3, 0.55),
          i % 3 === 0 ? "spark" : i % 4 === 0 ? "star" : "dot"
        );
      }

      if (enemy.boss) {
        s.pickups.push({
          kind: "chest",
          x: enemy.x,
          y: enemy.y,
          r: 22,
          emoji: "🎁",
          color: "#ffd369",
          glow: "rgba(255, 211, 105, 0.65)",
          phase: rand(0, 6),
        });
        for (let k = 0; k < 10; k++) {
          const a = rand(0, Math.PI * 2);
          this.spawnXpCandy(enemy.x + Math.cos(a) * rand(14, 52), enemy.y + Math.sin(a) * rand(14, 52), 8);
        }
      } else {
        this.spawnXpCandy(enemy.x, enemy.y, enemy.xp);
        const r = Math.random();
        if (r < 0.011) {
          s.pickups.push({
            kind: "magnet",
            x: enemy.x,
            y: enemy.y,
            r: 17,
            emoji: "🧲",
            color: "#7cc8ff",
            glow: "rgba(124, 200, 255, 0.55)",
            phase: rand(0, 6),
          });
        } else if (r < 0.024) {
          s.pickups.push({
            kind: "heal",
            x: enemy.x,
            y: enemy.y,
            r: 17,
            emoji: "🍓",
            color: "#ff85ad",
            glow: "rgba(255, 133, 173, 0.55)",
            phase: rand(0, 6),
          });
        } else if (r < 0.032) {
          s.pickups.push({
            kind: "bomb",
            x: enemy.x,
            y: enemy.y,
            r: 17,
            emoji: "🌈",
            color: "#ffd369",
            glow: "rgba(255, 211, 105, 0.55)",
            phase: rand(0, 6),
          });
        }
      }
    }

    spawnXpCandy(x, y, value) {
      const s = this.state;
      if (s.pickups.length > 170) {
        const existing = s.pickups.find((p) => p.kind === "xp" && !p.magnetized);
        if (existing) {
          existing.value += value;
          existing.r = Math.min(11, existing.r + 0.5);
          existing.color = "#ffd66b";
          return;
        }
      }
      const palette =
        value >= 10
          ? "#ffd66b"
          : value >= 5
            ? "#b79eff"
            : ["#6ee2c5", "#ff9ec4", "#8fd3ff", "#ffc288"][Math.floor(Math.random() * 4)];
      s.pickups.push({
        kind: "xp",
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        r: value >= 10 ? 9 : value >= 5 ? 7.5 : 6.2,
        value,
        color: palette,
        phase: rand(0, Math.PI * 2),
        magnetized: false,
      });
    }

    updatePickups(dt) {
      const s = this.state;
      const p = s.player;
      const magR = this.getMagnetRadius();

      for (let i = s.pickups.length - 1; i >= 0; i--) {
        const item = s.pickups[i];
        const dx = p.x - item.x;
        const dy = p.y - item.y;
        const d = Math.hypot(dx, dy) || 1;

        if (item.kind === "xp" && (item.magnetized || d < magR)) {
          item.magnetized = true;
          const pullSpeed = Math.max(380, 650 - d * 0.4);
          item.x += (dx / d) * pullSpeed * dt;
          item.y += (dy / d) * pullSpeed * dt;
        }

        if (d < p.r + item.r + 8) {
          s.pickups.splice(i, 1);
          this.collectPickup(item);
        }
      }
    }

    collectPickup(item) {
      const s = this.state;
      const p = s.player;
      if (item.kind === "xp") {
        s.xp += item.value;
        NS.sound.playXp();
        if (s.xp >= s.xpNext && this.mode === "playing") {
          s.xp -= s.xpNext;
          s.level += 1;
          s.xpNext = Math.round(11 + Math.pow(s.level, 1.46) * 6.2);
          this.openLevelUp(false);
        }
      } else if (item.kind === "magnet") {
        NS.sound.playPickupSpecial();
        for (const it of s.pickups) {
          if (it.kind === "xp") it.magnetized = true;
        }
        this.callbacks.onToast("🧲 奶油大磁铁！全图星星糖飞奔而来！");
      } else if (item.kind === "heal") {
        const healAmt = Math.round(p.maxHp * 0.3);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        NS.sound.playPickupSpecial();
        s.texts.push({
          x: p.x,
          y: p.y - 28,
          vy: -42,
          text: `+${healAmt} 💗`,
          color: "#ff5c93",
          size: 17,
          crit: true,
          life: 0.85,
          maxLife: 0.85,
        });
        for (let k = 0; k < 8; k++) {
          this.spawnParticle(p.x + rand(-18, 18), p.y, rand(-40, 40), rand(-95, -35), 5, "#ff85ad", 0.65, "heart");
        }
      } else if (item.kind === "bomb") {
        NS.sound.playNova();
        s.hitStop = 0.05;
        this.addShake(12);
        s.rings.push({
          x: p.x,
          y: p.y,
          maxR: 480,
          life: 0.55,
          maxLife: 0.55,
          fillColor: "rgba(255, 224, 130, ALPHA)",
          strokeColor: "rgba(255, 143, 177, ALPHA)",
          lineWidth: 8,
        });
        for (const e of [...s.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) < 480) {
            this.damageEnemy(e, e.boss ? 240 : e.maxHp + 10, "boba", p.x, p.y, 40, true);
          }
        }
        this.callbacks.onToast("🌈 彩虹糖核爆！全屏果冻统统啵唧！");
      } else if (item.kind === "chest") {
        NS.sound.playEvolution();
        s.coins += 25;
        this.openLevelUp(true);
      }
    }

    damagePlayer(amount) {
      const s = this.state;
      const p = s.player;
      if (p.invuln > 0 || this.mode !== "playing") return;
      const dmg = Math.max(1, Math.round(amount));
      p.hp = Math.max(0, p.hp - dmg);
      p.invuln = 0.72;
      p.squishX = 1.3;
      p.squishY = 0.72;
      s.hitStop = 0.045;
      this.addShake(8);
      this.haptic(34);
      NS.sound.playHurt();

      // Taking damage drops Style points & resets no-hit bounty!
      this.addStylePoints(-140);
      if (s.bounty && s.bounty.type === "nohit_kills") {
        s.bounty.progress = 0;
      }

      s.texts.push({
        x: p.x,
        y: p.y - 26,
        vy: -45,
        text: `-${dmg}`,
        color: "#e11d48",
        size: 16,
        crit: false,
        life: 0.65,
        maxLife: 0.65,
      });

      if (p.hp <= 0) {
        this.finishRun();
      }
    }

    // ================= LEVEL UP & CHOICES =================
    openLevelUp(isChest) {
      this.mode = "levelup";
      this.keys.clear();
      this.state.pointer.active = false;
      this.state.mouse.down = false;
      if (!isChest) NS.sound.playLevelUp();
      const choices = this.rollUpgradeChoices();
      this.callbacks.onStateChange(this.mode);
      this.callbacks.onShowChoices(choices, isChest);
    }

    rollUpgradeChoices() {
      const s = this.state;
      const pool = [];

      for (const w of Object.values(NS.WEAPONS)) {
        const curLv = s.weapons[w.id] || 0;
        if (curLv === 5) {
          pool.push({
            kind: "weapon",
            id: w.id,
            nextLevel: 6,
            isEvo: true,
            isNew: false,
            icon: w.evoIcon,
            name: w.evoName,
            tag: "✨ 梦幻觉醒",
            desc: w.evoDesc,
            weight: 6,
          });
        } else if (curLv < 5) {
          pool.push({
            kind: "weapon",
            id: w.id,
            nextLevel: curLv + 1,
            isEvo: false,
            isNew: curLv === 0,
            icon: w.icon,
            name: w.name,
            tag: curLv === 0 ? "NEW 武器" : `Lv.${curLv} → Lv.${curLv + 1}`,
            desc: w.levels[curLv],
            weight: curLv > 0 ? 3.2 : 2.3,
          });
        }
      }

      for (const pa of Object.values(NS.PASSIVES)) {
        const curLv = s.passives[pa.id] || 0;
        if (curLv < pa.maxLevel) {
          pool.push({
            kind: "passive",
            id: pa.id,
            nextLevel: curLv + 1,
            isEvo: false,
            isNew: curLv === 0,
            icon: pa.icon,
            name: pa.name,
            tag: curLv === 0 ? "NEW 护符" : `Lv.${curLv} → Lv.${curLv + 1}`,
            desc: pa.desc,
            weight: curLv > 0 ? 2.4 : 2.0,
          });
        }
      }

      while (pool.length < 3) {
        pool.push({
          kind: "bonus",
          id: "feast",
          nextLevel: 1,
          isEvo: false,
          isNew: false,
          icon: "🍰",
          name: "皇家草莓千层",
          tag: "满级奖励",
          desc: "回复 50% 生命值，并额外获得 30 枚星糖币！",
          weight: 1,
        });
      }

      const picked = [];
      const candidates = [...pool];
      for (let i = 0; i < 3 && candidates.length > 0; i++) {
        const totalW = candidates.reduce((acc, c) => acc + c.weight, 0);
        let r = Math.random() * totalW;
        let idx = 0;
        for (let j = 0; j < candidates.length; j++) {
          r -= candidates[j].weight;
          if (r <= 0) {
            idx = j;
            break;
          }
        }
        picked.push(candidates.splice(idx, 1)[0]);
      }
      return picked;
    }

    applyChoice(choice) {
      const s = this.state;
      if (choice.kind === "weapon") {
        s.weapons[choice.id] = choice.nextLevel;
        if (choice.id === "ribbon") this.rebuildOrbiters();
        if (choice.isEvo) {
          NS.sound.playEvolution();
          this.callbacks.onToast(`✨ 梦幻觉醒！获得【${choice.name}】！`);
        } else {
          NS.sound.playClick();
        }
      } else if (choice.kind === "passive") {
        s.passives[choice.id] = choice.nextLevel;
        if (choice.id === "cream") {
          s.player.maxHp += 25;
          s.player.hp = Math.min(s.player.maxHp, s.player.hp + 25);
        }
        NS.sound.playClick();
      } else if (choice.kind === "bonus") {
        s.player.hp = Math.min(s.player.maxHp, s.player.hp + Math.round(s.player.maxHp * 0.5));
        s.coins += 30;
        NS.sound.playPickupSpecial();
      }

      this.mode = "playing";
      this.lastFrame = performance.now();
      this.callbacks.onStateChange(this.mode);
      this.callbacks.onHudUpdate(s);
    }

    useReroll() {
      if (this.state.rerolls <= 0) return null;
      this.state.rerolls -= 1;
      NS.sound.playClick();
      return this.rollUpgradeChoices();
    }

    // ================= EFFECTS & SUMMARY =================
    spawnParticle(x, y, vx, vy, r, color, life, shape = "dot") {
      const s = this.state;
      if (s.particles.length >= 280) return;
      s.particles.push({ x, y, vx, vy, r, color, life, maxLife: life, shape, rot: rand(0, 6) });
    }

    addShake(mag) {
      this.state.shake.mag = Math.max(this.state.shake.mag, mag);
    }

    updateEffects(dt) {
      const s = this.state;
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.14, dt);
        pt.vy *= Math.pow(0.14, dt);
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.rings.length - 1; i >= 0; i--) {
        s.rings[i].life -= dt;
        if (s.rings[i].life <= 0) s.rings.splice(i, 1);
      }
      for (let i = s.lightnings.length - 1; i >= 0; i--) {
        s.lightnings[i].life -= dt;
        if (s.lightnings[i].life <= 0) s.lightnings.splice(i, 1);
      }
      for (let i = s.afterimages.length - 1; i >= 0; i--) {
        s.afterimages[i].life -= dt;
        if (s.afterimages[i].life <= 0) s.afterimages.splice(i, 1);
      }
      for (let i = s.texts.length - 1; i >= 0; i--) {
        const ft = s.texts[i];
        ft.life -= dt;
        ft.y += ft.vy * dt;
        ft.vy *= Math.pow(0.25, dt);
        if (ft.life <= 0) s.texts.splice(i, 1);
      }
    }

    findNearestEnemy(x, y, maxDist) {
      let best = null;
      let bestD2 = maxDist * maxDist;
      for (const e of this.state.enemies) {
        if (e.hp <= 0) continue;
        const d2 = distSq(x, y, e.x, e.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          best = e;
        }
      }
      return best;
    }

    computeRunGrade(s) {
      if (s.score >= 18000 || (s.victory && s.peakStyleRankIdx >= 4)) return "SSS";
      if (s.score >= 12000 || s.victory) return "SS";
      if (s.score >= 7000) return "S";
      if (s.score >= 3500) return "A";
      if (s.score >= 1500) return "B";
      return "C";
    }

    finishRun() {
      const s = this.state;
      this.mode = "gameover";
      this.keys.clear();
      this.state.pointer.active = false;
      this.state.mouse.down = false;

      const timeBonus = Math.floor(s.time / 7) + Math.floor(s.kills / 10) + s.perfectDodges * 3 + (s.victory ? 35 : 0);
      const totalEarned = s.coins + timeBonus;
      s.coins = totalEarned;
      const grade = this.computeRunGrade(s);
      const peakRankLabel = NS.STYLE_RANKS[s.peakStyleRankIdx].label;

      this.meta.coins += totalEarned;
      this.meta.bestTime = Math.max(this.meta.bestTime, Math.floor(s.time));
      this.meta.bestKills = Math.max(this.meta.bestKills, s.kills);
      this.meta.bestScore = Math.max(this.meta.bestScore, s.score);

      // Push into Top-6 local leaderboard
      if (s.score > 0) {
        const entry = {
          score: s.score,
          grade,
          peakRank: peakRankLabel,
          mode: s.gameMode,
          victory: s.victory,
          kills: s.kills,
          perfectDodges: s.perfectDodges,
          graze: s.grazeCount,
          time: Math.floor(s.time),
          at: Date.now(),
        };
        const board = [...(this.meta.leaderboard || []), entry]
          .sort((a, b) => b.score - a.score)
          .slice(0, 6);
        this.meta.leaderboard = board;
      }

      NS.saveMeta(this.meta);

      if (s.victory) NS.sound.playEvolution();
      this.callbacks.onStateChange(this.mode);
      this.callbacks.onGameOver(s, this.meta, grade);
    }
  }

  NS.BLITZ_DURATION = BLITZ_DURATION;
  NS.MochiGameEngine = MochiGameEngine;
})();
