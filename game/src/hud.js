/**
 * DOM HUD synchronization for score, lives, credits, wave, risk, lance charge, and overlays.
 */
export class HudController {
  constructor() {
    this.scoreEl = document.getElementById('hud-score');
    this.highEl = document.getElementById('hud-high');
    this.waveEl = document.getElementById('hud-wave');
    this.riskEl = document.getElementById('hud-risk');
    this.riskBadgeEl = document.getElementById('risk-badge');
    this.riskFillEl = document.getElementById('hud-risk-fill');
    this.lanceBadgeEl = document.getElementById('lance-badge');
    this.lancePctEl = document.getElementById('hud-lance-pct');
    this.lanceFillEl = document.getElementById('hud-lance-fill');
    this.livesEl = document.getElementById('hud-lives');
    this.creditsEl = document.getElementById('hud-credits');
    this.muteBtn = document.getElementById('btn-mute');

    this.bossHudEl = document.getElementById('boss-hud');
    this.bossPhaseEl = document.getElementById('boss-phase');
    this.bossBarFillEl = document.getElementById('boss-bar-fill');

    this.titleOverlay = document.getElementById('title-overlay');
    this.gameoverOverlay = document.getElementById('gameover-overlay');
    this.controlsHint = document.getElementById('controls-hint');
    this.goScoreEl = document.getElementById('go-score');
    this.goHighEl = document.getElementById('go-high');
    this.goWaveEl = document.getElementById('go-wave');
    this.goRiskEl = document.getElementById('go-risk');
    this.goGrazesEl = document.getElementById('go-grazes');
    this.goCauseEl = document.getElementById('go-cause');
    this.continueBtn = document.getElementById('btn-continue');

    this.lastLives = -1;
    this.maxLives = 3;
  }

  formatNumber(val) {
    return Math.round(val).toLocaleString('en-US').padStart(6, '0');
  }

  sync(engine, sound) {
    this.scoreEl.textContent = this.formatNumber(engine.score);
    this.highEl.textContent = this.formatNumber(engine.highScore);
    this.waveEl.textContent = String(engine.wave).padStart(2, '0');

    this.riskEl.textContent = `x${engine.riskMult}`;
    this.riskFillEl.style.width = `${Math.round(engine.riskMeter)}%`;
    this.riskBadgeEl.classList.toggle('hot', engine.riskMult >= 4);

    const p = engine.player;
    if (p.lanceActiveTimer > 0) {
      const rem = Math.round((p.lanceActiveTimer / p.lanceDuration) * 100);
      this.lancePctEl.textContent = 'FIRING!';
      this.lanceFillEl.style.width = `${rem}%`;
      this.lanceBadgeEl.classList.add('ready');
    } else {
      const pct = Math.round(p.lanceCharge);
      this.lancePctEl.textContent = pct >= 100 ? 'READY!' : `${pct}%`;
      this.lanceFillEl.style.width = `${pct}%`;
      this.lanceBadgeEl.classList.toggle('ready', pct >= 100);
    }

    if (this.lastLives !== engine.lives) {
      this.lastLives = engine.lives;
      this.livesEl.innerHTML = '';
      for (let i = 0; i < this.maxLives; i++) {
        const pip = document.createElement('span');
        pip.className = i < engine.lives ? 'life-pip' : 'life-pip lost';
        this.livesEl.appendChild(pip);
      }
    }

    this.creditsEl.textContent = String(engine.credits).padStart(2, '0');
    this.muteBtn.textContent = sound.muted ? 'SFX OFF' : 'SFX ON';

    const boss = engine.enemies.find((e) => e.kind === 'warden');
    if (boss && engine.phase === 'playing') {
      this.bossHudEl.classList.remove('hidden');
      const roman = boss.phase === 1 ? 'I' : boss.phase === 2 ? 'II' : 'III';
      this.bossPhaseEl.textContent = `PHASE ${roman}`;
      this.bossBarFillEl.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      this.bossHudEl.classList.add('hidden');
    }

    this.titleOverlay.classList.toggle('hidden', engine.phase !== 'title');
    this.gameoverOverlay.classList.toggle('hidden', engine.phase !== 'gameover');
    this.controlsHint.classList.toggle('hidden', engine.phase === 'gameover');

    if (engine.phase === 'gameover') {
      this.goScoreEl.textContent = Math.round(engine.score).toLocaleString('en-US');
      this.goHighEl.textContent = Math.round(engine.highScore).toLocaleString('en-US');
      this.goWaveEl.textContent = String(engine.wave).padStart(2, '0');
      this.goRiskEl.textContent = `x${engine.peakRisk}`;
      this.goGrazesEl.textContent = String(engine.totalGrazes);
      this.goCauseEl.textContent = engine.fatalHit
        ? `CAUSE: ${engine.fatalHit.label} IMPACT`
        : 'CAUSE: HULL BREACHED';
      this.continueBtn.classList.toggle('hidden', engine.credits <= 0);
      this.continueBtn.textContent = `USE CREDIT (${engine.credits}) [C]`;
    }
  }
}
