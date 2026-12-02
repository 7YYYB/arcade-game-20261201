import {
  ARENA,
  createEnemyBullet,
  createLaserBeam,
  createParticle,
  createPlayer,
  createPlayerBolt,
  createPopup,
  createShard,
  createShockwave,
} from './entities.js';
import { createRng, spawnWaveEnemies, stepEnemyAI, waveTitle } from './patterns.js';

const RISK_TIERS = [
  { min: 0, mult: 1 },
  { min: 15, mult: 2 },
  { min: 35, mult: 4 },
  { min: 60, mult: 8 },
  { min: 85, mult: 12 },
  { min: 100, mult: 16 },
];

function computeRiskMultiplier(meter) {
  let mult = 1;
  for (const tier of RISK_TIERS) {
    if (meter >= tier.min) mult = tier.mult;
  }
  return mult;
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class GameEngine {
  constructor(sound) {
    this.sound = sound;
    this.highScore = this.loadHighScore();
    this.rng = createRng(20261201);
    this.nextIdCounter = 1;
    this.phase = 'title';
    this.resetState('title');
  }

  loadHighScore() {
    try {
      const raw = window.localStorage.getItem('solar_lance_high_score');
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  saveHighScore() {
    try {
      window.localStorage.setItem('solar_lance_high_score', String(this.highScore));
    } catch {
      // Ignore storage errors in sandboxed contexts.
    }
  }

  allocateEnemyId() {
    const id = this.nextIdCounter;
    this.nextIdCounter += 1;
    return id;
  }

  resetState(phase = 'playing') {
    this.phase = phase;
    this.time = 0;
    this.wave = 1;
    this.waveBannerTimer = 2.0;
    this.waveBannerText = `WAVE 01 · ${waveTitle(1)}`;
    this.waveClearDelay = 0;
    this.score = 0;
    this.lives = 3;
    this.credits = 2;
    this.riskMeter = 0;
    this.riskMult = 1;
    this.peakRisk = 1;
    this.riskHoldTimer = 0;
    this.totalGrazes = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakePower = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.fatalHit = null;

    this.player = createPlayer();
    this.enemies = [];
    this.playerBolts = [];
    this.bullets = [];
    this.lasers = [];
    this.shards = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.grazeArcs = [];
    this.stars = this.createStarfield();

    this.startWave(1);
  }

  createStarfield() {
    const rng = createRng(771199);
    const stars = [];
    for (let i = 0; i < 86; i++) {
      stars.push({
        x: rng() * ARENA.width,
        y: ARENA.top + rng() * (ARENA.height - ARENA.top),
        size: 0.8 + rng() * 1.9,
        speed: 14 + rng() * 34,
        alpha: 0.25 + rng() * 0.55,
      });
    }
    return stars;
  }

  startRun() {
    this.rng = createRng(20261201);
    this.resetState('playing');
  }

  useCredit() {
    if (this.phase !== 'gameover' || this.credits <= 0) return false;
    this.credits -= 1;
    this.lives = 3;
    this.score = 0;
    this.riskMeter = 0;
    this.riskMult = 1;
    this.fatalHit = null;
    this.phase = 'playing';
    this.player.x = ARENA.width * 0.5;
    this.player.y = ARENA.height * 0.76;
    this.player.invulnTimer = 2.4;
    this.bullets = this.bullets.filter((b) => Math.hypot(b.x - this.player.x, b.y - this.player.y) > 260);
    this.lasers = [];
    this.shockwaves.push(createShockwave(this.player.x, this.player.y, 240, '#6ef3ff', 4));
    this.popups.push(createPopup(this.player.x, this.player.y - 36, 'CREDIT ENGAGED!', '#6ef3ff', 1.2));
    return true;
  }

  startWave(waveNum) {
    this.wave = waveNum;
    this.waveBannerTimer = 2.1;
    this.waveBannerText = `WAVE ${String(waveNum).padStart(2, '0')} · ${waveTitle(waveNum)}`;
    this.enemies.push(...spawnWaveEnemies(waveNum, () => this.allocateEnemyId()));
  }

  addScore(points) {
    const amount = Math.round(points);
    this.score += amount;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore();
    }
  }

  triggerScreenShake(power, duration) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  triggerDash(input) {
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return;
    let dx = input.moveX;
    let dy = input.moveY;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
    }
    p.dashDirX = dx;
    p.dashDirY = dy;
    p.dashTimer = p.dashDuration;
    p.dashCooldown = p.dashCooldownMax;
    p.invulnTimer = Math.max(p.invulnTimer, p.dashDuration + 0.05);
    this.shockwaves.push(createShockwave(p.x, p.y, 72, '#6ef3ff', 2.5));
    this.sound.playDash();
  }

  activateSolarLance() {
    const p = this.player;
    if (p.lanceCharge < 100 || p.lanceActiveTimer > 0) return false;
    p.lanceCharge = 0;
    p.lanceActiveTimer = p.lanceDuration;
    p.lanceAngle = p.aimAngle;
    this.flashAlpha = 0.28;
    this.flashColor = '#ffe580';
    this.triggerScreenShake(9, 0.35);
    this.shockwaves.push(createShockwave(p.x, p.y, 175, '#ffbe30', 4));
    this.popups.push(createPopup(p.x - 18, p.y - 72, 'SOLAR LANCE!', '#ffe580', 1.38));
    this.sound.playLance();
    return true;
  }

  recordGraze(gx, gy, arcTargetX, arcTargetY, basePoints = 100) {
    const p = this.player;
    this.totalGrazes += 1;
    this.riskMeter = Math.min(100, this.riskMeter + 14);
    this.riskHoldTimer = 2.5;
    this.riskMult = computeRiskMultiplier(this.riskMeter);
    this.peakRisk = Math.max(this.peakRisk, this.riskMult);
    const pts = basePoints * this.riskMult;
    this.addScore(pts);
    p.lanceCharge = Math.min(100, p.lanceCharge + 10);

    this.grazeArcs.push({
      x1: p.x,
      y1: p.y,
      x2: arcTargetX,
      y2: arcTargetY,
      life: 0.16,
      maxLife: 0.16,
    });
    for (let i = 0; i < 4; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = 70 + this.rng() * 140;
      this.particles.push(createParticle(gx, gy, Math.cos(a) * spd, Math.sin(a) * spd, '#ffe066', 2.6, 0.28));
    }
    this.popups.push(createPopup(gx, gy - 12, `+${pts} GRAZE!`, '#ffe580', 0.96));
    this.sound.playGraze(this.riskMult);
  }

  handlePlayerHit(sourceX, sourceY, label, kind) {
    const p = this.player;
    this.lives -= 1;
    this.hitstopTimer = 0.14;
    this.triggerScreenShake(14, 0.36);
    this.flashAlpha = 0.45;
    this.flashColor = '#ff385c';
    this.shockwaves.push(createShockwave(p.x, p.y, 190, '#ff385c', 4));
    this.sound.playFatalHit();

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + this.rng() * 0.2;
      const spd = 95 + this.rng() * 230;
      this.particles.push(
        createParticle(p.x, p.y, Math.cos(a) * spd, Math.sin(a) * spd, i % 2 === 0 ? '#ff4d6d' : '#6ef3ff', 3.4, 0.55)
      );
    }

    this.fatalHit = {
      x: p.x,
      y: p.y,
      sourceX,
      sourceY,
      label,
      kind,
      angle: Math.atan2(sourceY - p.y, sourceX - p.x),
    };

    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'gameover';
      return;
    }

    this.riskMeter = Math.max(0, this.riskMeter - 40);
    this.riskMult = computeRiskMultiplier(this.riskMeter);
    p.invulnTimer = 2.2;
    this.bullets = this.bullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 220);
    this.popups.push(createPopup(p.x, p.y - 38, `HULL HIT · ${label}`, '#ff7b96', 1.15));
  }

  step(dt, input) {
    for (const s of this.stars) {
      s.y += s.speed * dt * (this.phase === 'title' ? 0.65 : 1);
      if (s.y > ARENA.height) {
        s.y = ARENA.top;
        s.x = this.rng() * ARENA.width;
      }
    }

    if (this.phase === 'gameover') {
      return;
    }

    this.time += dt;
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.45);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakePower = 0;
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === 'title') {
      // Gentle attract motion in background behind title card
      this.player.x = ARENA.width * 0.5 + Math.sin(this.time * 0.85) * 180;
      this.player.y = ARENA.height * 0.72 + Math.cos(this.time * 1.1) * 28;
      this.player.aimAngle = -Math.PI / 2 + Math.sin(this.time * 0.6) * 0.25;
      for (const e of this.enemies) {
        e.age += dt;
        e.x = e.anchorX + Math.sin(e.age * 1.4 + e.orbitPhase) * 44;
        e.y = e.anchorY + Math.cos(e.age * 1.7 + e.orbitPhase) * 18;
        e.angle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      }
      return;
    }

    const p = this.player;
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);

    // Input & aiming
    if (input.hasMouse) {
      p.aimAngle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
    }
    if (input.dashPressed) {
      this.triggerDash(input);
    }
    if (input.lancePressed) {
      this.activateSolarLance();
    }

    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.thrusterPulse += dt * 18;

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDirX * p.dashSpeed;
      p.vy = p.dashDirY * p.dashSpeed;
      p.afterimages.push({ x: p.x, y: p.y, angle: p.aimAngle, alpha: 0.78 });
    } else {
      const len = Math.hypot(input.moveX, input.moveY);
      const mx = len > 0 ? input.moveX / len : 0;
      const my = len > 0 ? input.moveY / len : 0;
      p.vx = mx * p.speed;
      p.vy = my * p.speed;
    }

    p.x = Math.max(ARENA.left + 16, Math.min(ARENA.right - 16, p.x + p.vx * dt));
    p.y = Math.max(ARENA.top + 18, Math.min(ARENA.bottom - 16, p.y + p.vy * dt));

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.2;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Firing pulse bolts
    if (input.firing && p.fireCooldown <= 0 && p.lanceActiveTimer <= 0) {
      const perpX = -Math.sin(p.aimAngle) * 9;
      const perpY = Math.cos(p.aimAngle) * 9;
      const noseX = p.x + Math.cos(p.aimAngle) * 16;
      const noseY = p.y + Math.sin(p.aimAngle) * 16;
      this.playerBolts.push(createPlayerBolt(noseX + perpX, noseY + perpY, p.aimAngle));
      this.playerBolts.push(createPlayerBolt(noseX - perpX, noseY - perpY, p.aimAngle));
      p.fireCooldown = 0.095;
      this.sound.playShot();
    }

    // Active Solar Lance beam
    if (p.lanceActiveTimer > 0) {
      p.lanceActiveTimer = Math.max(0, p.lanceActiveTimer - dt);
      p.lanceAngle = p.aimAngle;
      const beamLen = 1500;
      const ex = p.x + Math.cos(p.lanceAngle) * beamLen;
      const ey = p.y + Math.sin(p.lanceAngle) * beamLen;

      // Vaporize enemy bullets inside beam into golden shards!
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        if (pointToSegmentDist(b.x, b.y, p.x, p.y, ex, ey) < 40) {
          this.shards.push(createShard(b.x, b.y, 140));
          this.particles.push(createParticle(b.x, b.y, (this.rng() - 0.5) * 140, (this.rng() - 0.5) * 140, '#ffe580', 3, 0.3));
          this.bullets.splice(i, 1);
        }
      }

      // Pierce all enemies along the beam
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (pointToSegmentDist(e.x, e.y, p.x, p.y, ex, ey) <= e.radius + 32) {
          e.hp -= 240 * dt;
          e.hitFlash = 0.09;
          if (this.rng() < 0.45) {
            this.particles.push(
              createParticle(e.x, e.y, (this.rng() - 0.5) * 260, (this.rng() - 0.5) * 260, '#fff2a6', 3.2, 0.3)
            );
          }
          if (e.hp <= 0) {
            this.destroyEnemy(i);
          }
        }
      }
    }

    // Risk multiplier cooling
    if (this.riskHoldTimer > 0) {
      this.riskHoldTimer = Math.max(0, this.riskHoldTimer - dt);
    } else if (this.riskMeter > 0) {
      this.riskMeter = Math.max(0, this.riskMeter - dt * 10);
      this.riskMult = computeRiskMultiplier(this.riskMeter);
    }

    // Player bolts vs enemies
    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const bolt = this.playerBolts[i];
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (
        bolt.life <= 0 ||
        bolt.x < -20 ||
        bolt.x > ARENA.width + 20 ||
        bolt.y < ARENA.top - 20 ||
        bolt.y > ARENA.height + 20
      ) {
        this.playerBolts.splice(i, 1);
        continue;
      }

      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Math.hypot(bolt.x - e.x, bolt.y - e.y) <= e.radius + bolt.radius) {
          e.hp -= bolt.damage;
          e.hitFlash = 0.07;
          p.lanceCharge = Math.min(100, p.lanceCharge + 1.2);
          this.particles.push(createParticle(bolt.x, bolt.y, -bolt.vx * 0.14, -bolt.vy * 0.14, '#7bf6ff', 2.4, 0.2));
          if (e.hp <= 0) {
            this.destroyEnemy(j);
          }
          hit = true;
          break;
        }
      }
      if (hit) this.playerBolts.splice(i, 1);
    }

    // Step enemies
    for (const e of this.enemies) {
      stepEnemyAI(e, dt, this);
    }

    // Step lasers (telegraph -> active beam -> graze/hit)
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      const owner = this.enemies.find((e) => e.id === l.ownerId);
      if (!owner) {
        this.lasers.splice(i, 1);
        continue;
      }
      l.x = owner.x;
      l.y = owner.y;
      l.timer += dt;
      if (l.timer >= l.telegraphTime) {
        l.angle += l.rotSpeed * dt;
        l.grazeTick = Math.max(0, l.grazeTick - dt);
        const lx2 = l.x + Math.cos(l.angle) * l.length;
        const ly2 = l.y + Math.sin(l.angle) * l.length;
        const dist = pointToSegmentDist(p.x, p.y, l.x, l.y, lx2, ly2);
        const lethalDist = p.coreRadius + l.width * 0.44;
        if (dist < lethalDist && p.invulnTimer <= 0 && p.dashTimer <= 0) {
          const t = Math.max(0, Math.min(1, ((p.x - l.x) * (lx2 - l.x) + (p.y - l.y) * (ly2 - l.y)) / (l.length * l.length)));
          const hitX = l.x + Math.cos(l.angle) * (l.length * t);
          const hitY = l.y + Math.sin(l.angle) * (l.length * t);
          this.handlePlayerHit(hitX, hitY, l.label, 'laser');
          if (this.phase === 'gameover') return;
        } else if (dist < p.grazeRadius + l.width * 0.5 && l.grazeTick <= 0) {
          l.grazeTick = 0.16;
          const t = Math.max(0, Math.min(1, ((p.x - l.x) * (lx2 - l.x) + (p.y - l.y) * (ly2 - l.y)) / (l.length * l.length)));
          const gx = l.x + Math.cos(l.angle) * (l.length * t);
          const gy = l.y + Math.sin(l.angle) * (l.length * t);
          this.recordGraze((p.x + gx) * 0.5, (p.y + gy) * 0.5, gx, gy, 120);
        }
      }
      if (l.timer >= l.telegraphTime + l.activeTime) {
        this.lasers.splice(i, 1);
      }
    }

    // Step enemy bullets (graze + lethal core collision)
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.age += dt;
      if (
        b.x < -30 ||
        b.x > ARENA.width + 30 ||
        b.y < ARENA.top - 30 ||
        b.y > ARENA.height + 30
      ) {
        this.bullets.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(b.x - p.x, b.y - p.y);
      if (dist <= p.coreRadius + b.radius * 0.72 && p.invulnTimer <= 0 && p.dashTimer <= 0) {
        this.handlePlayerHit(b.x, b.y, b.label, 'bullet');
        if (this.phase === 'gameover') return;
        this.bullets.splice(i, 1);
        continue;
      }

      if (!b.grazed && dist <= p.grazeRadius + b.radius) {
        b.grazed = true;
        this.recordGraze((p.x + b.x) * 0.5, (p.y + b.y) * 0.5, b.x, b.y, 100);
      }
    }

    // Step magnetic score shards
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= dt;
      sh.spin += dt * 7;
      const dx = p.x - sh.x;
      const dy = p.y - sh.y;
      const dist = Math.hypot(dx, dy) || 1;
      const magnetRange = p.lanceActiveTimer > 0 ? 1500 : 210;
      if (dist < magnetRange) {
        const pull = p.lanceActiveTimer > 0 ? 960 : 540;
        sh.vx += (dx / dist) * pull * dt * 4.5;
        sh.vy += (dy / dist) * pull * dt * 4.5;
        const speed = Math.hypot(sh.vx, sh.vy);
        if (speed > 620) {
          sh.vx = (sh.vx / speed) * 620;
          sh.vy = (sh.vy / speed) * 620;
        }
      } else {
        sh.vx *= 0.96;
        sh.vy *= 0.96;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      if (dist < 26) {
        this.addScore(sh.value * this.riskMult);
        p.lanceCharge = Math.min(100, p.lanceCharge + 2.5);
        this.shards.splice(i, 1);
      } else if (sh.life <= 0) {
        this.shards.splice(i, 1);
      }
    }

    // Step visual effects
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.95;
      pt.vy *= 0.95;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.radius = 6 + (sw.maxRadius - 6) * (1 - Math.pow(1 - t, 2));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.grazeArcs.length - 1; i >= 0; i--) {
      this.grazeArcs[i].life -= dt;
      if (this.grazeArcs[i].life <= 0) this.grazeArcs.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    // Wave progression
    if (this.enemies.length === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 1.15;
        this.sound.playWaveClear();
        this.popups.push(
          createPopup(ARENA.width * 0.5, ARENA.height * 0.42, `WAVE ${String(this.wave).padStart(2, '0')} CLEARED!`, '#6ef3ff', 1.45)
        );
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.startWave(this.wave + 1);
        }
      }
    }
  }

  destroyEnemy(index) {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);
    this.lasers = this.lasers.filter((l) => l.ownerId !== e.id);

    const isBoss = e.kind === 'warden';
    const pts = e.score * this.riskMult;
    this.addScore(pts);
    this.sound.playDestroy(isBoss);
    this.triggerScreenShake(isBoss ? 14 : 5.5, isBoss ? 0.45 : 0.16);
    this.shockwaves.push(createShockwave(e.x, e.y, isBoss ? 260 : 88, isBoss ? '#ffe066' : '#ff6b4a', isBoss ? 5 : 2.8));

    const shardCount = isBoss ? 22 : 4;
    for (let i = 0; i < shardCount; i++) {
      this.shards.push(createShard(e.x, e.y, isBoss ? 260 : 120));
    }
    const burstCount = isBoss ? 48 : 16;
    for (let i = 0; i < burstCount; i++) {
      const a = (i / burstCount) * Math.PI * 2 + this.rng() * 0.25;
      const spd = (isBoss ? 140 : 80) + this.rng() * (isBoss ? 320 : 175);
      this.particles.push(
        createParticle(
          e.x,
          e.y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          i % 3 === 0 ? '#ffe580' : '#ff4c6a',
          isBoss ? 4.5 : 3.2,
          isBoss ? 0.72 : 0.44
        )
      );
    }
    this.popups.push(createPopup(e.x, e.y - 16, `+${pts}`, isBoss ? '#ffe580' : '#ff9eb2', isBoss ? 1.55 : 1.05));

    if (isBoss) {
      // Clear lingering boss bullets into bonus shards on boss defeat!
      for (const b of this.bullets) {
        this.shards.push(createShard(b.x, b.y, 120));
      }
      this.bullets = [];
    }
  }
}
