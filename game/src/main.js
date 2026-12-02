import { SoundEngine } from './audio.js';
import { GameEngine } from './engine.js';
import { ARENA, createEnemy, createEnemyBullet, createLaserBeam, createPopup, createShard, createShockwave } from './entities.js';
import { HudController } from './hud.js';
import { Renderer } from './renderer.js';

const canvas = document.getElementById('arena');
const sound = new SoundEngine();
const engine = new GameEngine(sound);
const renderer = new Renderer(canvas);
const hud = new HudController();

const keys = new Set();
let mouseFiring = false;
const input = {
  moveX: 0,
  moveY: 0,
  mouseX: ARENA.width * 0.5,
  mouseY: ARENA.height * 0.35,
  hasMouse: false,
  firing: false,
  dashPressed: false,
  lancePressed: false,
};

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
let frozenShowcase = false;

function stepSimulatedSeconds(seconds, simInput) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    engine.step(1 / 60, simInput);
    simInput.dashPressed = false;
    simInput.lancePressed = false;
  }
}

/**
 * Steps real engine simulation into deterministic showcase scenes for ?shot= screenshots.
 */
function prepareShowcaseScene(mode) {
  frozenShowcase = true;
  engine.startRun();
  engine.highScore = 84200;

  if (mode === 'cover') {
    engine.enemies = [];
    engine.bullets = [];
    engine.lasers = [];
    engine.startWave(4);
    engine.waveBannerTimer = 0;
    engine.score = 54820;
    engine.highScore = 84200;
    engine.lives = 3;
    engine.credits = 2;
    engine.riskMeter = 76;
    engine.riskMult = 8;
    engine.peakRisk = 8;
    engine.totalGrazes = 34;

    const sim = { moveX: 0.4, moveY: -0.1, mouseX: 675, mouseY: 165, hasMouse: true, firing: true, dashPressed: false, lancePressed: false };
    stepSimulatedSeconds(1.15, sim);

    engine.player.x = 570;
    engine.player.y = 495;
    engine.player.aimAngle = Math.atan2(195 - 495, 760 - 570);
    engine.player.lanceCharge = 100;
    engine.activateSolarLance();
    engine.player.lanceActiveTimer = 1.25;

    // Step briefly so beam carves through enemies and turns bullets into golden shards
    stepSimulatedSeconds(0.18, { moveX: 0.25, moveY: -0.2, mouseX: 760, mouseY: 195, hasMouse: true, firing: false, dashPressed: false, lancePressed: false });

    // Place extra readable threat lanes & close graze arcs on the left/right flanks
    const extraBullets = [
      [518, 496, -135, 160, '#ff2e7e', true],
      [536, 456, -90, 175, '#ff3b5c', true],
      [622, 515, 110, 155, '#ff5238', false],
      [420, 390, -110, 190, '#ff2e7e', false],
      [350, 340, -145, 175, '#ff5238', false],
      [910, 380, 145, 180, '#ff2e7e', false],
      [975, 430, 175, 150, '#ff3b5c', false],
    ];
    for (const [bx, by, vx, vy, color, grazed] of extraBullets) {
      const b = createEnemyBullet(bx, by, vx, vy, { color, radius: 7 });
      b.grazed = grazed;
      engine.bullets.push(b);
    }
    engine.recordGraze(488, 444, 536, 456, 100);
    engine.recordGraze(470, 512, 518, 496, 100);
    engine.popups.push(createPopup(820, 250, '+5200', '#ffe580', 1.3));
    return;
  }

  if (mode === 'graze') {
    engine.enemies = [];
    engine.bullets = [];
    engine.lasers = [];
    engine.startWave(2);
    engine.waveBannerTimer = 0;
    engine.score = 18640;
    engine.highScore = 84200;
    engine.lives = 3;
    engine.credits = 2;
    engine.riskMeter = 52;
    engine.riskMult = 4;
    engine.peakRisk = 8;
    engine.totalGrazes = 21;
    engine.player.lanceCharge = 100;
    engine.player.x = 610;
    engine.player.y = 455;
    engine.player.aimAngle = -1.25;

    const sim = { moveX: 1, moveY: -0.25, mouseX: 690, mouseY: 205, hasMouse: true, firing: true, dashPressed: false, lancePressed: false };
    stepSimulatedSeconds(0.95, sim);

    // Trigger authentic Phase Dash with afterimages
    engine.triggerDash({ moveX: 1, moveY: -0.35 });
    stepSimulatedSeconds(0.11, sim);

    // Add Rail Lancer warning sightline + close spiral corridor bullets for grazing
    const lancer = createEnemy('lancer', 240, 165, { id: engine.allocateEnemyId(), anchorX: 240, anchorY: 165 });
    lancer.angle = Math.atan2(engine.player.y - 165, engine.player.x - 240);
    engine.enemies.push(lancer);
    const beam = createLaserBeam(lancer.x, lancer.y, lancer.angle + 0.08, {
      ownerId: lancer.id,
      telegraphTime: 1.05,
      activeTime: 0.55,
    });
    beam.timer = 0.72;
    engine.lasers.push(beam);

    const spiralAngles = [-0.55, -0.15, 0.25, 0.65, 2.55, 2.9, 3.2];
    spiralAngles.forEach((a, idx) => {
      const dist = idx < 4 ? 42 : 122;
      const bx = engine.player.x + Math.cos(a) * dist;
      const by = engine.player.y + Math.sin(a) * dist;
      const b = createEnemyBullet(bx, by, Math.cos(a) * 190, Math.sin(a) * 190, { color: '#ff2e7e', radius: 7 });
      b.grazed = idx < 3;
      engine.bullets.push(b);
    });
    engine.recordGraze(
      engine.player.x - 56,
      engine.player.y - 44,
      engine.player.x + Math.cos(-0.55) * 42,
      engine.player.y + Math.sin(-0.55) * 42,
      100
    );
    engine.recordGraze(
      engine.player.x + 74,
      engine.player.y - 6,
      engine.player.x + Math.cos(0.25) * 42,
      engine.player.y + Math.sin(0.25) * 42,
      100
    );
    return;
  }

  if (mode === 'boss') {
    engine.enemies = [];
    engine.bullets = [];
    engine.lasers = [];
    engine.startWave(5);
    engine.waveBannerTimer = 0;
    engine.score = 67450;
    engine.highScore = 84200;
    engine.lives = 2;
    engine.credits = 2;
    engine.riskMeter = 72;
    engine.riskMult = 8;
    engine.peakRisk = 8;
    engine.totalGrazes = 46;
    engine.player.lanceCharge = 92;

    const sim = { moveX: -0.45, moveY: 0, mouseX: 640, mouseY: 190, hasMouse: true, firing: true, dashPressed: false, lancePressed: false };
    stepSimulatedSeconds(1.4, sim);

    const boss = engine.enemies.find((e) => e.kind === 'warden');
    if (boss) {
      boss.hp = Math.round(boss.maxHp * 0.54);
      boss.phase = 2;
      for (let i = 0; i < 4; i++) {
        const a = 0.45 + (i * Math.PI) / 2;
        const beam = createLaserBeam(boss.x, boss.y, a, {
          ownerId: boss.id,
          width: 17,
          telegraphTime: 1.0,
          activeTime: 0.85,
          rotSpeed: 0.22,
          label: 'SOLAR WARDEN BEAM',
        });
        beam.timer = 1.15;
        engine.lasers.push(beam);
      }
      for (let ring = 0; ring < 2; ring++) {
        const count = 12;
        const r = 135 + ring * 95;
        for (let i = 0; i < count; i++) {
          const a = ring * 0.26 + (i * Math.PI * 2) / count;
          engine.bullets.push(
            createEnemyBullet(boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, Math.cos(a) * 215, Math.sin(a) * 215, {
              color: ring === 0 ? '#ff3868' : '#ff6036',
              radius: 7,
            })
          );
        }
      }
    }
    engine.player.x = 640;
    engine.player.y = 540;
    engine.player.aimAngle = -Math.PI / 2;
    stepSimulatedSeconds(0.12, { moveX: 0.3, moveY: 0, mouseX: 640, mouseY: 190, hasMouse: true, firing: true, dashPressed: false, lancePressed: false });
    return;
  }

  if (mode === 'gameover') {
    engine.enemies = [];
    engine.bullets = [];
    engine.lasers = [];
    engine.startWave(4);
    engine.waveBannerTimer = 0;
    engine.score = 61480;
    engine.highScore = 84200;
    engine.lives = 1;
    engine.credits = 2;
    engine.riskMeter = 88;
    engine.riskMult = 12;
    engine.peakRisk = 12;
    engine.totalGrazes = 49;

    const sim = { moveX: -0.35, moveY: 0, mouseX: 420, mouseY: 190, hasMouse: true, firing: true, dashPressed: false, lancePressed: false };
    stepSimulatedSeconds(1.1, sim);

    // Position player on left side so FATAL HIT callout & GAME OVER card never collide
    engine.player.x = 345;
    engine.player.y = 430;
    engine.player.invulnTimer = 0;
    engine.player.dashTimer = 0;
    const killer = createEnemyBullet(345, 430, -90, 185, {
      color: '#ff2e7e',
      radius: 8,
      label: 'PRISM SPIRAL DART',
    });
    engine.bullets.push(killer);
    engine.bullets.push(createEnemyBullet(275, 360, -110, 190, { color: '#ff5238', radius: 6.5 }));
    engine.bullets.push(createEnemyBullet(410, 370, 95, 175, { color: '#ff2e7e', radius: 6.5 }));
    engine.bullets.push(createEnemyBullet(290, 485, -135, 145, { color: '#ff3b5c', radius: 6.5 }));
    engine.shards.push(createShard(430, 320, 120));
    engine.shockwaves.push(createShockwave(345, 430, 155, '#ff385c', 4));

    engine.handlePlayerHit(killer.x, killer.y, killer.label, 'bullet');
  }
}

function updateInputFromKeys() {
  let mx = 0;
  let my = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  input.moveX = mx;
  input.moveY = my;
  input.firing = mouseFiring || keys.has('Space');
}

function toArenaCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * ARENA.width,
    y: ((clientY - rect.top) / rect.height) * ARENA.height,
  };
}

function startOrRestart() {
  frozenShowcase = false;
  sound.unlock();
  engine.startRun();
}

window.addEventListener('keydown', (e) => {
  sound.unlock();
  keys.add(e.code);

  if (e.code === 'KeyM') {
    sound.toggleMute();
    hud.sync(engine, sound);
    return;
  }

  if (e.code === 'KeyR') {
    startOrRestart();
    return;
  }

  if (e.code === 'KeyC' && engine.phase === 'gameover') {
    frozenShowcase = false;
    engine.useCredit();
    hud.sync(engine, sound);
    return;
  }

  if (engine.phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    startOrRestart();
    return;
  }

  if (engine.phase === 'gameover' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    startOrRestart();
    return;
  }

  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    input.dashPressed = true;
  }
  if (e.code === 'KeyE' || e.code === 'KeyF') {
    input.lancePressed = true;
  }
  if (e.code === 'Space') {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

canvas.addEventListener('mousemove', (e) => {
  const pt = toArenaCoords(e.clientX, e.clientY);
  input.mouseX = pt.x;
  input.mouseY = pt.y;
  input.hasMouse = true;
});

canvas.addEventListener('mousedown', (e) => {
  sound.unlock();
  const pt = toArenaCoords(e.clientX, e.clientY);
  input.mouseX = pt.x;
  input.mouseY = pt.y;
  input.hasMouse = true;
  if (frozenShowcase) frozenShowcase = false;
  if (e.button === 2) {
    input.dashPressed = true;
  } else if (e.button === 0) {
    mouseFiring = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    mouseFiring = false;
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

document.getElementById('btn-launch').addEventListener('click', startOrRestart);
document.getElementById('btn-restart').addEventListener('click', startOrRestart);
document.getElementById('btn-continue').addEventListener('click', () => {
  sound.unlock();
  frozenShowcase = false;
  engine.useCredit();
  hud.sync(engine, sound);
});
document.getElementById('btn-mute').addEventListener('click', () => {
  sound.toggleMute();
  hud.sync(engine, sound);
});

if (shotMode) {
  prepareShowcaseScene(shotMode);
}

renderer.render(engine, input);
hud.sync(engine, sound);

let lastTime = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 60;

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!frozenShowcase) {
    accumulator += rawDt;
    while (accumulator >= FIXED_DT) {
      updateInputFromKeys();
      engine.step(FIXED_DT, input);
      input.dashPressed = false;
      input.lancePressed = false;
      accumulator -= FIXED_DT;
    }
  }

  renderer.render(engine, input);
  hud.sync(engine, sound);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
