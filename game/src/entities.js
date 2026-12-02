/**
 * Entity constructors and arena geometry constants for Solar Lance: Graze Protocol.
 */

export const ARENA = {
  width: 1280,
  height: 720,
  left: 28,
  right: 1252,
  top: 76,
  bottom: 690,
};

export function createPlayer(x = ARENA.width * 0.5, y = ARENA.height * 0.72) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    aimAngle: -Math.PI / 2,
    coreRadius: 5,
    grazeRadius: 46,
    speed: 360,
    dashSpeed: 880,
    dashTimer: 0,
    dashDuration: 0.16,
    dashCooldown: 0,
    dashCooldownMax: 0.85,
    dashDirX: 0,
    dashDirY: -1,
    invulnTimer: 0,
    fireCooldown: 0,
    lanceCharge: 0,
    lanceActiveTimer: 0,
    lanceDuration: 1.85,
    lanceAngle: -Math.PI / 2,
    afterimages: [],
    thrusterPulse: 0,
  };
}

export function createEnemy(kind, x, y, opts = {}) {
  const specs = {
    ember: { radius: 17, hp: 38, score: 350, speed: 125, fireRate: 1.55 },
    spinner: { radius: 22, hp: 68, score: 650, speed: 78, fireRate: 0.92 },
    lancer: { radius: 20, hp: 56, score: 800, speed: 95, fireRate: 2.85 },
    warden: { radius: 50, hp: 1650, score: 8500, speed: 72, fireRate: 1.2 },
  };
  const spec = specs[kind] ?? specs.ember;
  const hpScale = opts.hpScale ?? 1;
  const maxHp = Math.round(spec.hp * hpScale);
  return {
    id: opts.id ?? 0,
    kind,
    x,
    y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    anchorX: opts.anchorX ?? x,
    anchorY: opts.anchorY ?? y,
    orbitPhase: opts.orbitPhase ?? 0,
    radius: spec.radius,
    hp: maxHp,
    maxHp,
    score: spec.score,
    speed: spec.speed,
    angle: opts.angle ?? Math.PI / 2,
    spin: opts.spin ?? 0,
    fireTimer: opts.fireTimer ?? spec.fireRate * 0.65,
    fireRate: spec.fireRate,
    telegraphTimer: 0,
    hitFlash: 0,
    age: 0,
    phase: 1,
    patternIndex: 0,
    spiralAngle: 0,
  };
}

export function createPlayerBolt(x, y, angle) {
  const speed = 940;
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    radius: 5,
    damage: 14,
    life: 1.6,
  };
}

export function createEnemyBullet(x, y, vx, vy, opts = {}) {
  return {
    x,
    y,
    vx,
    vy,
    radius: opts.radius ?? 6.5,
    color: opts.color ?? '#ff3b5c',
    glow: opts.glow ?? '#ff8da1',
    core: opts.core ?? '#fff5f7',
    label: opts.label ?? 'PRISM DART',
    grazed: false,
    grazeCooldown: 0,
    age: 0,
  };
}

export function createLaserBeam(x, y, angle, opts = {}) {
  return {
    ownerId: opts.ownerId ?? 0,
    x,
    y,
    angle,
    length: opts.length ?? 1450,
    width: opts.width ?? 16,
    telegraphTime: opts.telegraphTime ?? 0.95,
    activeTime: opts.activeTime ?? 0.65,
    timer: 0,
    rotSpeed: opts.rotSpeed ?? 0,
    grazeTick: 0,
    label: opts.label ?? 'RAIL LANCE BEAM',
    color: opts.color ?? '#ff2a55',
  };
}

export function createShard(x, y, value = 120) {
  const angle = Math.random() * Math.PI * 2;
  const burst = 55 + Math.random() * 85;
  return {
    x,
    y,
    vx: Math.cos(angle) * burst,
    vy: Math.sin(angle) * burst,
    value,
    life: 9.0,
    spin: Math.random() * Math.PI * 2,
  };
}

export function createPopup(x, y, text, color = '#ffe580', scale = 1) {
  return {
    x,
    y,
    vy: -42,
    text,
    color,
    scale,
    life: 0.9,
    maxLife: 0.9,
  };
}

export function createParticle(x, y, vx, vy, color, size = 3, life = 0.42) {
  return { x, y, vx, vy, color, size, life, maxLife: life };
}

export function createShockwave(x, y, maxRadius, color = '#ffbe30', lineWidth = 3) {
  return { x, y, radius: 6, maxRadius, color, lineWidth, life: 0.38, maxLife: 0.38 };
}
