import { ARENA } from './entities.js';

/**
 * High-contrast 2D vector renderer for Solar Lance: Graze Protocol.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(engine, input) {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake offset
    if (engine.shakeTimer > 0 && engine.shakePower > 0) {
      const mag = engine.shakePower * (engine.shakeTimer / 0.35);
      const sx = Math.sin(engine.time * 73) * mag;
      const sy = Math.cos(engine.time * 91) * mag;
      ctx.translate(sx, sy);
    }

    this.drawBackdrop(ctx, engine);
    this.drawArenaFrame(ctx);
    this.drawShards(ctx, engine);
    this.drawLasers(ctx, engine);
    this.drawPlayerBolts(ctx, engine);
    this.drawSolarLanceBeam(ctx, engine);
    this.drawEnemies(ctx, engine);
    this.drawPlayer(ctx, engine, input);
    this.drawBullets(ctx, engine);
    this.drawGrazeArcs(ctx, engine);
    this.drawShockwaves(ctx, engine);
    this.drawParticles(ctx, engine);
    this.drawPopups(ctx, engine);
    this.drawWaveBanner(ctx, engine);

    if (engine.phase === 'playing' && input.hasMouse) {
      this.drawReticle(ctx, input.mouseX, input.mouseY, engine.player.lanceCharge >= 100);
    }

    if (engine.phase === 'gameover' && engine.fatalHit) {
      this.drawFatalCallout(ctx, engine.fatalHit);
    }

    if (engine.flashAlpha > 0) {
      ctx.fillStyle = engine.flashColor;
      ctx.globalAlpha = engine.flashAlpha * 0.45;
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  drawBackdrop(ctx, engine) {
    const bg = ctx.createRadialGradient(ARENA.width * 0.5, ARENA.height * 0.46, 40, ARENA.width * 0.5, ARENA.height * 0.48, 760);
    bg.addColorStop(0, '#101c42');
    bg.addColorStop(0.55, '#090f26');
    bg.addColorStop(1, '#040611');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // Subtle astronomical astrolabe circles
    const cx = ARENA.width * 0.5;
    const cy = ARENA.height * 0.54;
    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = 'rgba(110, 175, 255, 0.08)';
    ctx.lineWidth = 1.2;
    for (const r of [140, 255, 370]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(engine.time * 0.045);
    ctx.strokeStyle = 'rgba(255, 195, 75, 0.085)';
    ctx.setLineDash([8, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, 312, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 298, Math.sin(a) * 298);
      ctx.lineTo(Math.cos(a) * 326, Math.sin(a) * 326);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(110, 175, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(-540, 0);
    ctx.lineTo(540, 0);
    ctx.moveTo(0, -300);
    ctx.lineTo(0, 300);
    ctx.stroke();
    ctx.restore();

    // Crisp parallax star dust
    for (const s of engine.stars) {
      ctx.fillStyle = `rgba(195, 224, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawArenaFrame(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 243, 255, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    const b = 18;
    ctx.strokeStyle = 'rgba(255, 195, 70, 0.65)';
    ctx.lineWidth = 2.5;
    const corners = [
      [ARENA.left, ARENA.top, 1, 1],
      [ARENA.right, ARENA.top, -1, 1],
      [ARENA.left, ARENA.bottom, 1, -1],
      [ARENA.right, ARENA.bottom, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * b, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * b);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayer(ctx, engine, input) {
    const p = engine.player;

    // Aim sightline during active play
    if (engine.phase === 'playing' && p.lanceActiveTimer <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 243, 255, 0.16)';
      ctx.setLineDash([6, 10]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.aimAngle) * 380, p.y + Math.sin(p.aimAngle) * 380);
      ctx.stroke();
      ctx.restore();
    }

    // Phase Dash afterimages
    for (const ghost of p.afterimages) {
      ctx.save();
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle + Math.PI / 2);
      ctx.globalAlpha = ghost.alpha * 0.55;
      ctx.fillStyle = '#5ceeff';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(15, 13);
      ctx.lineTo(0, 6);
      ctx.lineTo(-15, 13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Signature Amber Graze Ring
    ctx.save();
    ctx.translate(p.x, p.y);
    const hot = engine.riskMult >= 4 || engine.grazeArcs.length > 0;
    ctx.strokeStyle = hot ? 'rgba(255, 224, 102, 0.78)' : 'rgba(255, 190, 48, 0.44)';
    ctx.lineWidth = hot ? 2.4 : 1.7;
    if (hot) {
      ctx.shadowColor = '#ffbe30';
      ctx.shadowBlur = 14;
    }
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -engine.time * 42;
    ctx.beginPath();
    ctx.arc(0, 0, p.grazeRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Soft inner graze aura fill
    const aura = ctx.createRadialGradient(0, 0, p.coreRadius, 0, 0, p.grazeRadius);
    aura.addColorStop(0, 'rgba(110, 243, 255, 0.12)');
    aura.addColorStop(0.75, 'rgba(255, 190, 48, 0.04)');
    aura.addColorStop(1, hot ? 'rgba(255, 210, 75, 0.16)' : 'rgba(255, 190, 48, 0.06)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, p.grazeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ship hull (blink slightly if invulnerable)
    const blink = p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(engine.time * 18) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.aimAngle + Math.PI / 2);
    ctx.globalAlpha = blink ? 0.45 : 1;

    // Thruster flame
    const flameLen = 11 + Math.sin(p.thrusterPulse) * 4 + (p.dashTimer > 0 ? 14 : 0);
    ctx.fillStyle = '#52e8ff';
    ctx.beginPath();
    ctx.moveTo(-6, 9);
    ctx.lineTo(0, 9 + flameLen);
    ctx.lineTo(6, 9);
    ctx.closePath();
    ctx.fill();

    // Delta interceptor silhouette
    ctx.shadowColor = '#6ef3ff';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#6ef3ff';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(17, 13);
    ctx.lineTo(6, 9);
    ctx.lineTo(0, 14);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-17, 13);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0c1f3d';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fill();

    // Crisp wingtip accents
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, 11);
    ctx.lineTo(0, -19);
    ctx.lineTo(14, 11);
    ctx.stroke();
    ctx.restore();

    // Exact hitbox core indicator
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00f6ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.coreRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Lance Ready prompt badge below ship so it never overlaps upward graze popups
    if (engine.phase === 'playing' && p.lanceCharge >= 100 && p.lanceActiveTimer <= 0) {
      const msg = '[E] SOLAR LANCE READY!';
      ctx.save();
      ctx.font = '900 12px "Cascadia Mono", Consolas, monospace';
      const bw = ctx.measureText(msg).width + 18;
      const bx = p.x - bw / 2;
      const by = p.y + p.grazeRadius + 10;
      ctx.fillStyle = 'rgba(18, 13, 6, 0.88)';
      ctx.fillRect(bx, by, bw, 22);
      ctx.strokeStyle = '#ffbe30';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, 22);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe580';
      ctx.fillText(msg, p.x, by + 11);
      ctx.restore();
    }

    if (input.hasMouse && engine.phase === 'playing' && p.dashCooldown > 0) {
      const frac = 1 - p.dashCooldown / p.dashCooldownMax;
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 243, 255, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSolarLanceBeam(ctx, engine) {
    const p = engine.player;
    if (p.lanceActiveTimer <= 0) return;

    const fade = Math.min(1, p.lanceActiveTimer / 0.25);
    const beamLen = 1520;
    const pulse = 1 + Math.sin(engine.time * 48) * 0.12;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.lanceAngle);
    ctx.globalAlpha = fade;

    // Outer solar corona bloom
    ctx.fillStyle = 'rgba(255, 160, 28, 0.28)';
    ctx.fillRect(10, -38 * pulse, beamLen, 76 * pulse);

    // Mid golden shaft
    ctx.shadowColor = '#ffbe30';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ffcb42';
    ctx.fillRect(10, -17 * pulse, beamLen, 34 * pulse);

    // Inner incandescent white-gold core
    ctx.fillStyle = '#fffdf0';
    ctx.fillRect(10, -6.5 * pulse, beamLen, 13 * pulse);

    // Travelling lance energy chevrons along the shaft
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2.5;
    const offset = (engine.time * 720) % 120;
    for (let x = 40 + offset; x < 1200; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x - 16, -24);
      ctx.lineTo(x + 12, 0);
      ctx.lineTo(x - 16, 24);
      ctx.stroke();
    }

    // Muzzle star burst
    ctx.fillStyle = '#fff8cf';
    ctx.beginPath();
    ctx.arc(16, 0, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlayerBolts(ctx, engine) {
    ctx.save();
    ctx.shadowColor = '#5ceeff';
    ctx.shadowBlur = 10;
    for (const b of engine.playerBolts) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#7bf6ff';
      ctx.fillRect(-10, -2.5, 20, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -1.2, 14, 2.4);
      ctx.restore();
    }
    ctx.restore();
  }

  drawEnemies(ctx, engine) {
    for (const e of engine.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flash = e.hitFlash > 0;

      if (e.kind === 'warden') {
        this.drawWardenBoss(ctx, e, flash);
      } else if (e.kind === 'spinner') {
        ctx.rotate(e.spin);
        ctx.shadowColor = '#ff2e7e';
        ctx.shadowBlur = 16;
        ctx.fillStyle = flash ? '#ffffff' : '#ff2e7e';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const r = i % 2 === 0 ? e.radius + 5 : e.radius * 0.48;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffd6e6';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.rotate(-e.spin * 2);
        ctx.fillStyle = '#ffe580';
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          const px = Math.cos(a) * 8;
          const py = Math.sin(a) * 8;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'lancer') {
        ctx.rotate(e.angle + Math.PI / 2);
        ctx.shadowColor = '#ff284c';
        ctx.shadowBlur = 14;
        ctx.fillStyle = flash ? '#ffffff' : '#ff2a50';
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(15, 14);
        ctx.lineTo(6, 8);
        ctx.lineTo(6, -4);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-6, 8);
        ctx.lineTo(-15, 14);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffb8c6';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#ffe580';
        ctx.beginPath();
        ctx.arc(0, -8, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Ember Drone
        ctx.rotate(e.angle + Math.PI / 2);
        ctx.shadowColor = '#ff5238';
        ctx.shadowBlur = 12;
        ctx.fillStyle = flash ? '#ffffff' : '#ff4b36';
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(16, 4);
        ctx.lineTo(0, 15);
        ctx.lineTo(-16, 4);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffbe9e';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = e.telegraphTimer > 0 && e.telegraphTimer < 0.35 ? '#fff8c2' : '#ffaa44';
        ctx.beginPath();
        ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small crisp HP bar for damaged non-boss enemies
      if (e.kind !== 'warden' && e.hp < e.maxHp) {
        ctx.rotate(-(e.kind === 'spinner' ? e.spin : e.angle + Math.PI / 2));
        const w = 30;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(-w / 2, e.radius + 8, w, 4);
        ctx.fillStyle = '#ff6b4a';
        ctx.fillRect(-w / 2, e.radius + 8, w * Math.max(0, e.hp / e.maxHp), 4);
      }

      ctx.restore();
    }
  }

  drawWardenBoss(ctx, boss, flash) {
    // Outer rotating 6-blade solar corona crown
    ctx.save();
    ctx.rotate(boss.spin);
    ctx.strokeStyle = flash ? '#ffffff' : '#ffb84d';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a1 = (i * Math.PI) / 3 - 0.25;
      const a2 = a1 + 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, boss.radius + 17, a1, a2);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.fillStyle = flash ? '#ffffff' : '#ff6b4a';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.14) * (boss.radius + 6), Math.sin(a - 0.14) * (boss.radius + 6));
      ctx.lineTo(Math.cos(a) * (boss.radius + 26), Math.sin(a) * (boss.radius + 26));
      ctx.lineTo(Math.cos(a + 0.14) * (boss.radius + 6), Math.sin(a + 0.14) * (boss.radius + 6));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Hexagonal armored prism hull
    ctx.save();
    ctx.rotate(-boss.spin * 0.45);
    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 28;
    ctx.fillStyle = flash ? '#ffffff' : '#b81442';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * boss.radius;
      const py = Math.sin(a) * boss.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffc4d2';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner energy conduit web & emitter vertices
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const vx = Math.cos(a) * (boss.radius - 4);
      const vy = Math.sin(a) * (boss.radius - 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(vx, vy);
      ctx.stroke();
      ctx.fillStyle = '#ffe580';
      ctx.beginPath();
      ctx.arc(vx, vy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner concentric ring + solar crystal eye
    ctx.fillStyle = '#1f0b24';
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff6b8b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#ffe580';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const px = Math.cos(a) * 16;
      const py = Math.sin(a) * 16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawLasers(ctx, engine) {
    for (const l of engine.lasers) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);

      if (l.timer < l.telegraphTime) {
        const prog = l.timer / l.telegraphTime;
        const spread = (1 - prog) * 16;
        ctx.strokeStyle = `rgba(255, 85, 65, ${0.38 + prog * 0.52})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(l.length, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        // Closing warning rails
        ctx.strokeStyle = `rgba(255, 200, 90, ${0.28 + prog * 0.5})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -spread);
        ctx.lineTo(l.length, -spread);
        ctx.moveTo(0, spread);
        ctx.lineTo(l.length, spread);
        ctx.stroke();
      } else {
        const activeProg = (l.timer - l.telegraphTime) / l.activeTime;
        const fade = activeProg > 0.8 ? (1 - activeProg) / 0.2 : 1;
        ctx.globalAlpha = Math.max(0, fade);

        ctx.fillStyle = 'rgba(255, 36, 82, 0.28)';
        ctx.fillRect(0, -l.width * 1.1, l.length, l.width * 2.2);

        ctx.shadowColor = l.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = l.color;
        ctx.fillRect(0, -l.width * 0.5, l.length, l.width);

        ctx.fillStyle = '#fff5f8';
        ctx.fillRect(0, -l.width * 0.22, l.length, l.width * 0.44);
      }

      ctx.restore();
    }
  }

  drawBullets(ctx, engine) {
    for (const b of engine.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = b.core;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();

      if (b.grazed) {
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawShards(ctx, engine) {
    ctx.save();
    ctx.shadowColor = '#ffbe30';
    ctx.shadowBlur = 10;
    for (const sh of engine.shards) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.spin);
      ctx.fillStyle = '#ffe580';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawGrazeArcs(ctx, engine) {
    ctx.save();
    for (const arc of engine.grazeArcs) {
      const alpha = arc.life / arc.maxLife;
      ctx.strokeStyle = `rgba(255, 232, 128, ${alpha})`;
      ctx.shadowColor = '#ffbe30';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.4;
      const mx = (arc.x1 + arc.x2) * 0.5 + (Math.sin(arc.x1 + engine.time * 40) * 9);
      const my = (arc.y1 + arc.y2) * 0.5 + (Math.cos(arc.y2 + engine.time * 40) * 9);
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShockwaves(ctx, engine) {
    for (const sw of engine.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, engine) {
    for (const pt of engine.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPopups(ctx, engine) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const pop of engine.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(14 * pop.scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(4, 7, 18, 0.9)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  drawWaveBanner(ctx, engine) {
    if (engine.phase !== 'playing' || engine.waveBannerTimer <= 0) return;
    const alpha = Math.min(1, engine.waveBannerTimer / 0.55);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe580';
    ctx.shadowColor = '#ff9900';
    ctx.shadowBlur = 14;
    ctx.fillText(engine.waveBannerText, ARENA.width * 0.5, 114);
    ctx.restore();
  }

  drawReticle(ctx, x, y, lanceReady) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = lanceReady ? '#ffe580' : '#6ef3ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(dx * 6, dy * 6);
      ctx.lineTo(dx * 16, dy * 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFatalCallout(ctx, fatal) {
    ctx.save();

    // Spotlight crimson halo around lethal projectile/impact
    const grad = ctx.createRadialGradient(fatal.sourceX, fatal.sourceY, 8, fatal.sourceX, fatal.sourceY, 96);
    grad.addColorStop(0, 'rgba(255, 56, 92, 0.42)');
    grad.addColorStop(1, 'rgba(255, 56, 92, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fatal.sourceX, fatal.sourceY, 96, 0, Math.PI * 2);
    ctx.fill();

    // High-contrast crimson reticle ring around the killing shot
    ctx.strokeStyle = '#ff385c';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ff385c';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(fatal.sourceX, fatal.sourceY, 28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fatal.sourceX, fatal.sourceY, 37, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair ticks pointing into lethal core
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(fatal.sourceX + dx * 12, fatal.sourceY + dy * 12);
      ctx.lineTo(fatal.sourceX + dx * 44, fatal.sourceY + dy * 44);
      ctx.stroke();
    }

    // Callout connector & crisp high-contrast badge
    const labelX = Math.max(120, Math.min(480, fatal.sourceX + 46));
    const labelY = Math.max(125, fatal.sourceY - 78);
    ctx.strokeStyle = '#ff7b93';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(fatal.sourceX + 20, fatal.sourceY - 20);
    ctx.lineTo(labelX, labelY + 18);
    ctx.stroke();
    ctx.setLineDash([]);

    const text = `FATAL HIT · ${fatal.label}`;
    ctx.font = '900 16px "Cascadia Mono", Consolas, monospace';
    const w = ctx.measureText(text).width + 26;
    const bx = labelX - 10;
    const by = labelY - 18;

    ctx.shadowBlur = 12;
    ctx.shadowColor = 'rgba(255, 56, 92, 0.5)';
    ctx.fillStyle = '#240915';
    ctx.fillRect(bx, by, w, 36);
    ctx.strokeStyle = '#ff385c';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, w, 36);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 13, by + 18);
    ctx.restore();
  }
}
