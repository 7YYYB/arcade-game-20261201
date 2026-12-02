import { ARENA, createEnemy, createEnemyBullet, createLaserBeam } from './entities.js';

/** Deterministic PRNG for reproducible wave showcases and clean arcade pacing. */
export function createRng(seed = 20261201) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WAVE_NAMES = [
  'IGNITION',
  'PRISM CORRIDOR',
  'RAIL SIGHTLINES',
  'SOLAR STORM',
  'SOLAR WARDEN',
  'OVERCLOCK',
];

export function waveTitle(wave) {
  if (wave % 5 === 0) return 'BOSS · SOLAR WARDEN';
  return WAVE_NAMES[(wave - 1) % WAVE_NAMES.length];
}

export function spawnWaveEnemies(wave, nextId) {
  const enemies = [];
  const hpScale = 1 + (wave - 1) * 0.14;
  const cx = ARENA.width * 0.5;

  if (wave % 5 === 0) {
    enemies.push(
      createEnemy('warden', cx, -70, {
        id: nextId(),
        anchorX: cx,
        anchorY: 185,
        hpScale: 1 + Math.floor((wave - 5) / 5) * 0.45,
        fireRate: 1.05,
      })
    );
    return enemies;
  }

  const pattern = ((wave - 1) % 4) + 1;
  if (pattern === 1) {
    const count = Math.min(7, 4 + Math.floor(wave / 2));
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0.5 : i / (count - 1);
      const ax = 190 + frac * (ARENA.width - 380);
      const ay = 145 + Math.abs(frac - 0.5) * 110;
      enemies.push(
        createEnemy('ember', ax, -40 - i * 22, {
          id: nextId(),
          anchorX: ax,
          anchorY: ay,
          orbitPhase: i * 0.9,
          hpScale,
          fireTimer: 0.7 + i * 0.22,
        })
      );
    }
  } else if (pattern === 2) {
    const spinners = [340, 640, 940];
    spinners.forEach((ax, i) => {
      enemies.push(
        createEnemy('spinner', ax, -50 - i * 25, {
          id: nextId(),
          anchorX: ax,
          anchorY: i === 1 ? 175 : 225,
          orbitPhase: i * 1.4,
          hpScale,
          fireTimer: 0.45 + i * 0.2,
        })
      );
    });
    for (const ax of [180, 1100]) {
      enemies.push(
        createEnemy('ember', ax, -35, {
          id: nextId(),
          anchorX: ax,
          anchorY: 155,
          orbitPhase: ax * 0.01,
          hpScale,
          fireTimer: 0.85,
        })
      );
    }
  } else if (pattern === 3) {
    const lancers = [240, 640, 1040];
    lancers.forEach((ax, i) => {
      enemies.push(
        createEnemy('lancer', ax, -45, {
          id: nextId(),
          anchorX: ax,
          anchorY: 150 + (i % 2) * 38,
          orbitPhase: i * 1.1,
          hpScale,
          fireTimer: 0.9 + i * 0.55,
        })
      );
    });
    for (const ax of [430, 850]) {
      enemies.push(
        createEnemy('spinner', ax, -65, {
          id: nextId(),
          anchorX: ax,
          anchorY: 235,
          orbitPhase: ax * 0.008,
          hpScale,
          fireTimer: 0.65,
        })
      );
    }
  } else {
    const anchors = [
      { kind: 'lancer', x: 210, y: 150 },
      { kind: 'spinner', x: 440, y: 210 },
      { kind: 'ember', x: 640, y: 155 },
      { kind: 'spinner', x: 840, y: 210 },
      { kind: 'lancer', x: 1070, y: 150 },
      { kind: 'ember', x: 320, y: 290 },
      { kind: 'ember', x: 960, y: 290 },
    ];
    anchors.forEach((slot, i) => {
      enemies.push(
        createEnemy(slot.kind, slot.x, -50 - (i % 3) * 24, {
          id: nextId(),
          anchorX: slot.x,
          anchorY: slot.y,
          orbitPhase: i * 0.85,
          hpScale,
          fireTimer: 0.55 + (i % 4) * 0.35,
        })
      );
    });
  }
  return enemies;
}

/**
 * Updates enemy flight trajectories and fires readable attack patterns.
 */
export function stepEnemyAI(enemy, dt, engine) {
  const { player, enemies, bullets, lasers, wave } = engine;
  enemy.age += dt;
  if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

  const speedScale = 1 + Math.min(0.65, (wave - 1) * 0.06);
  const dxToPlayer = player.x - enemy.x;
  const dyToPlayer = player.y - enemy.y;
  const aimToPlayer = Math.atan2(dyToPlayer, dxToPlayer);

  if (enemy.kind === 'warden') {
    const hpRatio = enemy.hp / enemy.maxHp;
    enemy.phase = hpRatio > 0.66 ? 1 : hpRatio > 0.33 ? 2 : 3;
    const targetX = ARENA.width * 0.5 + Math.sin(enemy.age * 0.6) * 210;
    const targetY = 195 + Math.sin(enemy.age * 1.2) * 32;
    enemy.x += (targetX - enemy.x) * Math.min(1, dt * 2.4);
    enemy.y += (targetY - enemy.y) * Math.min(1, dt * 2.4);
    enemy.spin += dt * (0.75 + enemy.phase * 0.35);
    enemy.fireTimer -= dt;

    if (enemy.fireTimer <= 0) {
      enemy.patternIndex = (enemy.patternIndex + 1) % 3;
      if (enemy.patternIndex === 0) {
        const spokes = enemy.phase === 3 ? 6 : 4;
        const base = enemy.spiralAngle;
        for (let i = 0; i < spokes; i++) {
          const a = base + (i * Math.PI * 2) / spokes;
          lasers.push(
            createLaserBeam(enemy.x, enemy.y, a, {
              ownerId: enemy.id,
              width: 17,
              telegraphTime: 1.0,
              activeTime: 0.85,
              rotSpeed: enemy.phase >= 2 ? 0.26 : 0.16,
              label: 'SOLAR WARDEN BEAM',
              color: '#ff2b5e',
            })
          );
        }
        enemy.spiralAngle += 0.42;
        enemy.fireTimer = 1.65;
      } else if (enemy.patternIndex === 1) {
        const arms = 6 + enemy.phase * 2;
        const spd = 215 + enemy.phase * 18;
        for (let i = 0; i < arms; i++) {
          const a = enemy.spiralAngle + (i * Math.PI * 2) / arms;
          bullets.push(
            createEnemyBullet(enemy.x, enemy.y, Math.cos(a) * spd, Math.sin(a) * spd, {
              radius: 7,
              color: '#ff3868',
              glow: '#ff96b2',
              label: 'WARDEN PRISM ORB',
            })
          );
        }
        enemy.spiralAngle += 0.28;
        enemy.fireTimer = 0.65;
      } else {
        const spread = enemy.phase === 3 ? 5 : 3;
        for (let i = 0; i < spread; i++) {
          const offset = (i - (spread - 1) / 2) * 0.2;
          const a = aimToPlayer + offset;
          const spd = 250 + enemy.phase * 14;
          bullets.push(
            createEnemyBullet(enemy.x, enemy.y, Math.cos(a) * spd, Math.sin(a) * spd, {
              radius: 6.5,
              color: '#ff6036',
              glow: '#ffb085',
              label: 'SOLAR FLARE DART',
            })
          );
        }
        if (enemy.phase >= 2 && enemies.length < 3) {
          const side = enemy.age % 2 < 1 ? 180 : ARENA.width - 180;
          enemies.push(
            createEnemy('ember', side, -30, {
              id: engine.allocateEnemyId(),
              anchorX: side,
              anchorY: 190,
              fireTimer: 0.8,
            })
          );
        }
        enemy.fireTimer = 0.95;
      }
    }
    return;
  }

  const swayX = Math.sin(enemy.age * 1.45 + enemy.orbitPhase) * (enemy.kind === 'lancer' ? 38 : 64);
  const swayY = Math.cos(enemy.age * 1.8 + enemy.orbitPhase) * 22;
  const tx = Math.max(ARENA.left + 44, Math.min(ARENA.right - 44, enemy.anchorX + swayX));
  const ty = Math.max(ARENA.top + 38, Math.min(ARENA.height * 0.56, enemy.anchorY + swayY));
  enemy.x += (tx - enemy.x) * Math.min(1, dt * 3.1);
  enemy.y += (ty - enemy.y) * Math.min(1, dt * 3.1);

  if (enemy.kind === 'spinner') {
    enemy.spin += dt * 2.2;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0 && enemy.y > ARENA.top + 10) {
      enemy.spiralAngle += 0.42;
      const spokes = 4;
      const spd = 195 + Math.min(70, wave * 6);
      for (let i = 0; i < spokes; i++) {
        const a = enemy.spiralAngle + (i * Math.PI * 2) / spokes;
        bullets.push(
          createEnemyBullet(enemy.x, enemy.y, Math.cos(a) * spd, Math.sin(a) * spd, {
            radius: 6.5,
            color: '#ff2e7e',
            glow: '#ff8cc0',
            label: 'PRISM SPIRAL',
          })
        );
      }
      enemy.fireTimer = enemy.fireRate;
    }
    return;
  }

  if (enemy.kind === 'lancer') {
    enemy.angle = aimToPlayer;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0 && enemy.y > ARENA.top + 10) {
      lasers.push(
        createLaserBeam(enemy.x, enemy.y, aimToPlayer, {
          ownerId: enemy.id,
          width: 14,
          telegraphTime: 1.05,
          activeTime: 0.55,
          rotSpeed: 0,
          label: 'RAIL LANCER BEAM',
          color: '#ff284c',
        })
      );
      enemy.fireTimer = enemy.fireRate;
    }
    return;
  }

  // Ember Drone: aimed twin darts with clean telegraph glow
  enemy.angle = aimToPlayer;
  enemy.fireTimer -= dt * speedScale;
  enemy.telegraphTimer = Math.max(0, enemy.fireTimer);
  if (enemy.fireTimer <= 0 && enemy.y > ARENA.top + 10) {
    const spd = 232 + Math.min(80, wave * 7);
    for (const offset of [-0.14, 0.14]) {
      const a = aimToPlayer + offset;
      bullets.push(
        createEnemyBullet(enemy.x, enemy.y, Math.cos(a) * spd, Math.sin(a) * spd, {
          radius: 6,
          color: '#ff5238',
          glow: '#ffa185',
          label: 'EMBER DART',
        })
      );
    }
    enemy.fireTimer = enemy.fireRate;
  }
}
