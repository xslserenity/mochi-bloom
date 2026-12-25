(function () {
  const NS = (window.MochiGame = window.MochiGame || {});

  function drawStar(ctx, x, y, spikes, outerR, innerR, rot = -Math.PI / 2) {
    let angle = rot;
    const step = Math.PI / spikes;
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(x + Math.cos(angle) * outerR, y + Math.sin(angle) * outerR);
      angle += step;
      ctx.lineTo(x + Math.cos(angle) * innerR, y + Math.sin(angle) * innerR);
      angle += step;
    }
    ctx.closePath();
  }

  function drawHeart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.35);
    ctx.bezierCurveTo(x - size, y - size * 0.35, x - size * 0.55, y - size * 1.05, x, y - size * 0.42);
    ctx.bezierCurveTo(x + size * 0.55, y - size * 1.05, x + size, y - size * 0.35, x, y + size * 0.35);
    ctx.closePath();
  }

  class PastelRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.bokeh = Array.from({ length: 22 }, (_, i) => ({
        x: Math.random() * 2000,
        y: Math.random() * 1400,
        r: 26 + (i % 5) * 18,
        color: [
          "rgba(255, 198, 217, 0.22)",
          "rgba(255, 224, 178, 0.22)",
          "rgba(182, 240, 224, 0.20)",
          "rgba(210, 194, 255, 0.20)",
        ][i % 4],
        parallax: 0.22 + (i % 4) * 0.08,
      }));
      this.resize();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Generous tactical FOV on narrow mobile screens
      this.worldScale = Math.max(0.7, Math.min(1, Math.min(this.width, this.height) / 520));
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
    }

    render(state) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Creamy warm gradient backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      if (state.feverTimer > 0) {
        bg.addColorStop(0, "#fff6fb");
        bg.addColorStop(0.55, "#fff4ea");
        bg.addColorStop(1, "#f6ebff");
      } else {
        bg.addColorStop(0, "#fffbf7");
        bg.addColorStop(0.65, "#fdf3eb");
        bg.addColorStop(1, "#f6e7df");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const camX = state.camera.x + state.shake.x;
      const camY = state.camera.y + state.shake.y;

      // 2. Parallax bokeh blobs
      for (const b of this.bokeh) {
        const sx = (((b.x - camX * b.parallax) % (w + 240)) + (w + 240)) % (w + 240) - 120;
        const sy = (((b.y - camY * b.parallax) % (h + 240)) + (h + 240)) % (h + 240) - 120;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // World transform (with mobile-friendly tactical zoom)
      const ws = this.worldScale || 1;
      const viewW = w / ws;
      const viewH = h / ws;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(ws, ws);
      ctx.translate(-camX, -camY);

      // 3. Tiled pastel bakery dot-grid & subtle petals
      this.drawFloor(ctx, camX, camY, viewW, viewH);

      // 4. Ground shockwaves / nova rings / boss telegraphs
      this.drawGroundEffects(ctx, state);

      // 5. Pickups (Konpeito star candies & special bubbles)
      this.drawPickups(ctx, state);

      // 6. Dash afterimages
      this.drawAfterimages(ctx, state);

      // 7. Enemies
      for (const e of state.enemies) {
        if (Math.abs(e.x - camX) > viewW * 0.65 + 80 || Math.abs(e.y - camY) > viewH * 0.65 + 80) continue;
        this.drawEnemy(ctx, e, state);
      }

      // 8. Player Mochi Spirit
      this.drawPlayer(ctx, state);

      // 9. Ribbon Orbiters
      this.drawOrbiters(ctx, state);

      // 10. Prism Lasers
      this.drawLasers(ctx, state);

      // 11. Mint Lightning Bolts
      this.drawLightnings(ctx, state);

      // 12. Player & Enemy Projectiles
      this.drawProjectiles(ctx, state);

      // 13. Particles
      this.drawParticles(ctx, state);

      // 14. Floating Damage Numbers
      this.drawFloatingTexts(ctx, state);

      ctx.restore();

      // 15. Off-screen Boss / Chest indicator arrows
      this.drawEdgeIndicators(ctx, state, camX, camY, w, h);

      // 16. Soft Fever / Perfect Dodge screen flash
      if (state.perfectFlash > 0) {
        const a = Math.min(0.28, state.perfectFlash * 0.85);
        ctx.fillStyle = `rgba(182, 248, 232, ${a.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      if (state.feverTimer > 0) {
        const pulse = 0.14 + Math.sin(state.time * 9) * 0.05;
        ctx.strokeStyle = `rgba(255, 148, 192, ${pulse})`;
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, w - 14, h - 14);
      }

      // 16b. Manual Aim Reticle (when manual aiming or holding left click)
      if (state.manualAim || state.mouse.down) {
        this.drawReticle(ctx, state.mouse.x, state.mouse.y, state.time, state.manualAim);
      }

      // 17. Virtual Drag Joystick
      if (state.pointer.active) {
        this.drawJoystick(ctx, state.pointer);
      }

      ctx.restore();
    }

    drawFloor(ctx, camX, camY, w, h) {
      const step = 68;
      const startX = Math.floor((camX - w * 0.55) / step) * step;
      const endX = camX + w * 0.55;
      const startY = Math.floor((camY - h * 0.55) / step) * step;
      const endY = camY + h * 0.55;

      for (let x = startX; x <= endX; x += step) {
        for (let y = startY; y <= endY; y += step) {
          const ix = Math.round(x / step);
          const iy = Math.round(y / step);
          const hash = ((ix * 73856093) ^ (iy * 19349663)) & 15;

          if ((ix + iy) % 2 === 0) {
            ctx.fillStyle = "rgba(232, 189, 178, 0.24)";
            ctx.beginPath();
            ctx.arc(x, y, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(202, 186, 232, 0.20)";
            ctx.beginPath();
            ctx.arc(x, y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }

          if (hash === 3) {
            // Tiny decorative pastel blossom on floor
            ctx.fillStyle = "rgba(255, 178, 202, 0.25)";
            drawStar(ctx, x + 22, y + 18, 5, 5, 2.4, 0.2);
            ctx.fill();
          } else if (hash === 11) {
            ctx.fillStyle = "rgba(148, 224, 202, 0.26)";
            ctx.beginPath();
            ctx.arc(x - 16, y + 24, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    drawGroundEffects(ctx, state) {
      // Expanding Nova rings
      for (const ring of state.rings) {
        const progress = 1 - ring.life / ring.maxLife;
        const r = ring.maxR * (0.15 + 0.85 * Math.pow(progress, 0.65));
        const alpha = Math.max(0, ring.life / ring.maxLife);

        ctx.save();
        const grad = ctx.createRadialGradient(ring.x, ring.y, Math.max(2, r * 0.68), ring.x, ring.y, r);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(0.78, ring.fillColor.replace("ALPHA", (alpha * 0.24).toFixed(3)));
        grad.addColorStop(1, ring.strokeColor.replace("ALPHA", (alpha * 0.72).toFixed(3)));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = ring.strokeColor.replace("ALPHA", (alpha * 0.9).toFixed(3));
        ctx.lineWidth = ring.lineWidth || 4;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Boss telegraphs
      for (const t of state.telegraphs) {
        const p = 1 - t.timer / t.duration;
        ctx.save();
        ctx.fillStyle = `rgba(255, 118, 162, ${(0.08 + p * 0.14).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(240, 101, 149, 0.7)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255, 118, 162, 0.22)";
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * p, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPickups(ctx, state) {
      const t = state.time;
      for (const p of state.pickups) {
        const bob = Math.sin(t * 5 + p.phase) * 2.6;
        const y = p.y + bob;

        if (p.kind === "xp") {
          ctx.save();
          // Soft shadow
          ctx.fillStyle = "rgba(154, 112, 128, 0.14)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 7, p.r * 0.85, p.r * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();

          // Konpeito candy star
          ctx.fillStyle = p.color;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
          ctx.lineWidth = 1.6;
          drawStar(ctx, p.x, y, 5, p.r * 1.25, p.r * 0.58, t * 1.4 + p.phase);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.24, y - p.r * 0.24, p.r * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Special glass bubble pickup (magnet, heal, nova, chest)
          ctx.save();
          const pulse = 1 + Math.sin(t * 6 + p.phase) * 0.08;
          const R = p.r * pulse;

          const halo = ctx.createRadialGradient(p.x, y, R * 0.2, p.x, y, R * 1.7);
          halo.addColorStop(0, p.glow);
          halo.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, y, R * 1.7, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(p.x, y, R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = `${Math.round(R * 1.15)}px "Noto Sans SC", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.emoji, p.x, y + 1);
          ctx.restore();
        }
      }
    }

    drawAfterimages(ctx, state) {
      for (const a of state.afterimages) {
        const alpha = (a.life / a.maxLife) * 0.42;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.scale(a.sx, a.sy);
        ctx.fillStyle = `rgba(255, 166, 200, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, a.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPlayer(ctx, state) {
      const p = state.player;
      const t = state.time;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Fever or Shield aura
      if (state.feverTimer > 0) {
        const auraR = p.r + 14 + Math.sin(t * 14) * 3;
        const grad = ctx.createRadialGradient(0, 0, p.r * 0.4, 0, 0, auraR + 10);
        grad.addColorStop(0, "rgba(255, 224, 130, 0.35)");
        grad.addColorStop(0.6, "rgba(255, 148, 198, 0.28)");
        grad.addColorStop(1, "rgba(183, 158, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR + 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft warm shadow
      ctx.fillStyle = "rgba(146, 102, 118, 0.2)";
      ctx.beginPath();
      ctx.ellipse(0, p.r * 0.85, p.r * 0.92, p.r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle Grazing / Perfect-Dodge sensing ring
      const grazeGlow = p.grazeGlow > 0 ? p.grazeGlow : 0;
      ctx.save();
      ctx.strokeStyle =
        grazeGlow > 0
          ? `rgba(79, 216, 184, ${(0.35 + grazeGlow * 0.55).toFixed(3)})`
          : "rgba(255, 166, 198, 0.22)";
      ctx.lineWidth = grazeGlow > 0 ? 2.4 : 1.4;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Dash cooldown ring subtly beneath feet
      if (p.dashCd > 0) {
        const frac = 1 - p.dashCd / p.dashMaxCd;
        ctx.strokeStyle = "rgba(110, 226, 197, 0.65)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
      }

      // Blink if invulnerable from hurt
      if (p.invuln > 0 && Math.floor(t * 18) % 2 === 0 && p.dashTimer <= 0) {
        ctx.globalAlpha = 0.55;
      }

      // Squishy mochi transform with tactile movement tilt
      const moving = Math.hypot(p.vx, p.vy) > 12;
      const hop = moving ? Math.abs(Math.sin(t * 13)) * 3.4 : Math.sin(t * 3.5) * 1.4;
      const tilt = Math.max(-0.14, Math.min(0.14, p.vx / 1400));
      const sx = p.squishX * (moving ? 1 + Math.sin(t * 13) * 0.05 : 1 + Math.sin(t * 3.5) * 0.03);
      const sy = p.squishY * (moving ? 1 - Math.sin(t * 13) * 0.05 : 1 - Math.sin(t * 3.5) * 0.03);

      ctx.translate(0, -hop);
      ctx.rotate(tilt);
      ctx.scale(sx, sy);

      // Mochi body (pillowy cream daifuku)
      const bodyGrad = ctx.createRadialGradient(-p.r * 0.32, -p.r * 0.35, 3, 0, 2, p.r * 1.15);
      bodyGrad.addColorStop(0, "#ffffff");
      bodyGrad.addColorStop(0.68, "#fff6f4");
      bodyGrad.addColorStop(1, "#ffd9e4");

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = "#f2b8cb";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 1, p.r * 1.06, p.r * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy top highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.beginPath();
      ctx.ellipse(-p.r * 0.36, -p.r * 0.36, p.r * 0.32, p.r * 0.16, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Cute strawberry topping on head
      ctx.save();
      ctx.translate(0, -p.r * 0.92);
      ctx.fillStyle = "#ff6f9b";
      ctx.beginPath();
      ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6ee2c5";
      ctx.beginPath();
      ctx.ellipse(-4, -5, 4.2, 2.2, -0.5, 0, Math.PI * 2);
      ctx.ellipse(4, -5, 4.2, 2.2, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.arc(-2, -1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Expressive face looking toward lookAngle
      const lx = Math.cos(p.lookAngle) * 3.2;
      const ly = Math.sin(p.lookAngle) * 2.2;
      const isBlinking = Math.sin(t * 1.7) > 0.975;

      // Rosy cheeks
      ctx.fillStyle = "rgba(255, 138, 177, 0.45)";
      ctx.beginPath();
      ctx.ellipse(-9 + lx * 0.6, 3.5 + ly * 0.5, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(9 + lx * 0.6, 3.5 + ly * 0.5, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = "#4b3642";
      if (isBlinking) {
        ctx.strokeStyle = "#4b3642";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-7.5 + lx, -1 + ly);
        ctx.lineTo(-3.5 + lx, -1 + ly);
        ctx.moveTo(3.5 + lx, -1 + ly);
        ctx.lineTo(7.5 + lx, -1 + ly);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-5.5 + lx, -1 + ly, 2.7, 0, Math.PI * 2);
        ctx.arc(5.5 + lx, -1 + ly, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-6.3 + lx, -2 + ly, 1.0, 0, Math.PI * 2);
        ctx.arc(4.7 + lx, -2 + ly, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tiny happy w-mouth
      ctx.strokeStyle = "#6c4b5b";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-1.8 + lx * 0.8, 3.2 + ly * 0.6, 2.1, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1.8 + lx * 0.8, 3.2 + ly * 0.6, 2.1, 0.15, Math.PI - 0.15);
      ctx.stroke();

      ctx.restore();
    }

    drawEnemy(ctx, e, state) {
      const t = state.time;
      const wobble = Math.sin(t * 7 + e.phase);
      const sx = 1 + wobble * 0.08 + (e.hitFlash > 0 ? 0.12 : 0);
      const sy = 1 - wobble * 0.08 - (e.hitFlash > 0 ? 0.1 : 0);

      ctx.save();
      ctx.translate(e.x, e.y);

      // Soft shadow
      ctx.fillStyle = "rgba(138, 100, 118, 0.16)";
      ctx.beginPath();
      ctx.ellipse(0, e.r * 0.84, e.r * 0.88, e.r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(sx, sy);

      // Gummy body
      const fillColor =
        e.hitFlash > 0 ? "#ffffff" : e.slowTimer > 0 ? "#9be6e3" : e.color;
      const grad = ctx.createRadialGradient(-e.r * 0.3, -e.r * 0.35, 2, 0, 2, e.r * 1.15);
      grad.addColorStop(0, e.hitFlash > 0 ? "#ffffff" : e.highlight);
      grad.addColorStop(0.55, fillColor);
      grad.addColorStop(1, fillColor);

      ctx.fillStyle = grad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
      ctx.lineWidth = e.boss ? 4 : 2.2;

      // Pudding / Slime silhouette (slightly wider at bottom)
      ctx.beginPath();
      ctx.moveTo(-e.r * 0.96, e.r * 0.32);
      ctx.bezierCurveTo(-e.r * 1.04, -e.r * 0.95, e.r * 1.04, -e.r * 0.95, e.r * 0.96, e.r * 0.32);
      ctx.bezierCurveTo(e.r * 0.9, e.r * 0.92, -e.r * 0.9, e.r * 0.92, -e.r * 0.96, e.r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glossy crescent specular highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.beginPath();
      ctx.ellipse(-e.r * 0.34, -e.r * 0.34, e.r * 0.28, e.r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Boss golden crown or elite bow
      if (e.boss) {
        ctx.save();
        ctx.translate(0, -e.r * 0.95);
        ctx.fillStyle = "#ffd66b";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 6);
        ctx.lineTo(-19, -10);
        ctx.lineTo(-7, -2);
        ctx.lineTo(0, -16);
        ctx.lineTo(7, -2);
        ctx.lineTo(19, -10);
        ctx.lineTo(16, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (e.elite) {
        ctx.fillStyle = "#ffe066";
        drawStar(ctx, 0, -e.r * 0.88, 5, 8, 3.6);
        ctx.fill();
      }

      // Face looking toward player
      const ang = Math.atan2(state.player.y - e.y, state.player.x - e.x);
      const ex = Math.cos(ang) * Math.min(3.5, e.r * 0.16);
      const ey = Math.sin(ang) * Math.min(2.5, e.r * 0.12);
      const eyeOffset = e.r * 0.32;
      const eyeR = Math.max(2, e.r * 0.12);

      // Cheeks
      ctx.fillStyle = e.cheek;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(-eyeOffset * 1.45 + ex * 0.5, e.r * 0.18 + ey * 0.5, e.r * 0.16, e.r * 0.1, 0, 0, Math.PI * 2);
      ctx.ellipse(eyeOffset * 1.45 + ex * 0.5, e.r * 0.18 + ey * 0.5, e.r * 0.16, e.r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Eyes
      ctx.fillStyle = "#4b3642";
      ctx.beginPath();
      ctx.arc(-eyeOffset + ex, -e.r * 0.04 + ey, eyeR, 0, Math.PI * 2);
      ctx.arc(eyeOffset + ex, -e.r * 0.04 + ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      // Mischievous tiny eyebrows for elites/boss
      if (e.boss || e.elite || e.shooter) {
        ctx.strokeStyle = "#4b3642";
        ctx.lineWidth = e.boss ? 2.6 : 1.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-eyeOffset * 1.35 + ex, -e.r * 0.24 + ey);
        ctx.lineTo(-eyeOffset * 0.55 + ex, -e.r * 0.14 + ey);
        ctx.moveTo(eyeOffset * 1.35 + ex, -e.r * 0.24 + ey);
        ctx.lineTo(eyeOffset * 0.55 + ex, -e.r * 0.14 + ey);
        ctx.stroke();
      }

      ctx.restore();

      // Mini HP bar when damaged (non-boss)
      if (!e.boss && e.hp < e.maxHp) {
        const bw = e.r * 1.7;
        const bh = 4.5;
        const bx = -bw * 0.5;
        const by = -e.r - 11;
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 3);
        ctx.fill();
        ctx.fillStyle = "#ff7aa8";
        ctx.beginPath();
        ctx.roundRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh, 3);
        ctx.fill();
      }

      ctx.restore();
    }

    drawOrbiters(ctx, state) {
      for (const orb of state.orbiters) {
        // Silky curved pastel trail
        if (orb.trail && orb.trail.length > 1) {
          ctx.save();
          for (let i = 1; i < orb.trail.length; i++) {
            const frac = i / orb.trail.length;
            ctx.strokeStyle = orb.evolved
              ? `rgba(255, 198, 128, ${(frac * 0.55).toFixed(3)})`
              : `rgba(183, 158, 255, ${(frac * 0.5).toFixed(3)})`;
            ctx.lineWidth = orb.r * frac * 1.15;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(orb.trail[i - 1].x, orb.trail[i - 1].y);
            ctx.lineTo(orb.trail[i].x, orb.trail[i].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.translate(orb.x, orb.y);
        ctx.rotate(state.time * 6 + orb.idx);
        ctx.fillStyle = orb.evolved ? "#ffd66b" : "#c5adff";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        drawStar(ctx, 0, 0, 4, orb.r * 1.32, orb.r * 0.58, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(0, 0, orb.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawLasers(ctx, state) {
      for (const l of state.lasers) {
        const alpha = Math.min(1, l.life / 0.14, (l.maxLife - l.life) / 0.08 + 0.3);
        const ex = l.x + Math.cos(l.angle) * l.length;
        const ey = l.y + Math.sin(l.angle) * l.length;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.lineCap = "round";

        const grad = ctx.createLinearGradient(l.x, l.y, ex, ey);
        grad.addColorStop(0, "#ff8fb1");
        grad.addColorStop(0.35, "#ffd66b");
        grad.addColorStop(0.7, "#6ee2c5");
        grad.addColorStop(1, "#b79eff");

        // Outer soft glow
        ctx.strokeStyle = grad;
        ctx.lineWidth = l.width * 1.65;
        ctx.globalAlpha = Math.max(0, alpha * 0.28);
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Main rainbow beam
        ctx.globalAlpha = Math.max(0, alpha * 0.92);
        ctx.lineWidth = l.width;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // White sparkling core
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = l.width * 0.36;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawLightnings(ctx, state) {
      for (const bolt of state.lightnings) {
        const alpha = Math.max(0, bolt.life / bolt.maxLife);
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Outer mint glow
        ctx.strokeStyle = bolt.evolved
          ? `rgba(124, 212, 255, ${(alpha * 0.55).toFixed(3)})`
          : `rgba(79, 216, 184, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = bolt.evolved ? 11 : 8;
        ctx.beginPath();
        bolt.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        // Crisp white inner lightning
        ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.96).toFixed(3)})`;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawProjectiles(ctx, state) {
      // Player projectiles
      for (const b of state.projectiles) {
        ctx.save();
        if (b.kind === "sakura") {
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.atan2(b.vy, b.vx));
          ctx.fillStyle = b.evolved ? "#ff6fa5" : "#ffa3c8";
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, b.r * 1.45, b.r * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Boba / Caramel pearl
          const grad = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 1, b.x, b.y, b.r);
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.45, b.color);
          grad.addColorStop(1, b.border || "#ff7da8");
          ctx.fillStyle = grad;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Enemy projectiles (vivid coral-magenta so easy to read & dodge)
      for (const eb of state.enemyProjectiles) {
        ctx.save();
        ctx.fillStyle = "#ff6392";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.beginPath();
        ctx.arc(eb.x - eb.r * 0.28, eb.y - eb.r * 0.28, eb.r * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawParticles(ctx, state) {
      for (const pt of state.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.shape === "spark") {
          const ang = Math.atan2(pt.vy, pt.vx);
          const len = Math.max(6, Math.hypot(pt.vx, pt.vy) * 0.055);
          ctx.translate(pt.x, pt.y);
          ctx.rotate(ang);
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1.8, pt.r * 0.55);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.lineTo(len * 0.5, 0);
          ctx.stroke();
        } else if (pt.shape === "star") {
          drawStar(ctx, pt.x, pt.y, 5, pt.r * 1.3, pt.r * 0.55, pt.rot || 0);
          ctx.fill();
        } else if (pt.shape === "heart") {
          drawHeart(ctx, pt.x, pt.y, pt.r * 1.4);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawReticle(ctx, x, y, t, locked) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 1.6);
      ctx.strokeStyle = locked ? "rgba(240, 101, 149, 0.85)" : "rgba(79, 216, 184, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17);
        ctx.stroke();
      }
      ctx.fillStyle = "#ff6b9d";
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawFloatingTexts(ctx, state) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const ft of state.texts) {
        const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
        const scale = ft.crit ? 1.15 + Math.max(0, (ft.life / ft.maxLife) - 0.65) * 0.8 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(ft.x, ft.y);
        ctx.scale(scale, scale);
        ctx.font = `800 ${ft.size}px "Fredoka", "Noto Sans SC", sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    drawEdgeIndicators(ctx, state, camX, camY, w, h) {
      const targets = [];
      for (const e of state.enemies) {
        if (e.boss) targets.push({ x: e.x, y: e.y, emoji: "👑", color: "#ff729f" });
      }
      for (const p of state.pickups) {
        if (p.kind === "chest") targets.push({ x: p.x, y: p.y, emoji: "🎁", color: "#ffd369" });
      }
      const ws = this.worldScale || 1;
      for (const tgt of targets) {
        const sx = (tgt.x - camX) * ws + w * 0.5;
        const sy = (tgt.y - camY) * ws + h * 0.5;
        if (sx >= 30 && sx <= w - 30 && sy >= 30 && sy <= h - 30) continue;
        const ang = Math.atan2(sy - h * 0.5, sx - w * 0.5);
        const pad = 46;
        const ix = Math.max(pad, Math.min(w - pad, w * 0.5 + Math.cos(ang) * (w * 0.44)));
        const iy = Math.max(108, Math.min(h - pad, h * 0.5 + Math.sin(ang) * (h * 0.42)));

        ctx.save();
        ctx.translate(ix, iy);
        ctx.fillStyle = "rgba(255, 252, 249, 0.9)";
        ctx.strokeStyle = tgt.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "16px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tgt.emoji, 0, 1);
        ctx.restore();
      }
    }

    drawJoystick(ctx, pointer) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
      ctx.strokeStyle = "rgba(255, 143, 177, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pointer.startX, pointer.startY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 143, 177, 0.78)";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pointer.knobX, pointer.knobY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  NS.PastelRenderer = PastelRenderer;
})();
