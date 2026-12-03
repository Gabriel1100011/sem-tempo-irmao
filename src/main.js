// Entry point: 240Hz fixed-step + interpolated 120fps game loop, state machine, HUD & localStorage.

import { createAudioEngine } from './audio.js';
import { checkCollisions, createStreakState, resetStreakState } from './collision.js';
import {
  CRASH_HEADLINES,
  FIXED_DT,
  MAX_FRAME_DT,
  PLAYER_CARS,
  PLAYER_CAR_ORDER,
  laneCenterX,
} from './config.js';
import { createDifficultyState, updateDifficulty } from './difficulty.js';
import { createInputManager } from './input.js';
import { createPlayerState, queueLaneSwitch, resetPlayerState, stepPlayerPhysics } from './physics.js';
import { createPools, resetPools, spawnCallout, spawnParticle, spawnSkid } from './pools.js';
import { createRenderer, renderFrame, resizeRenderer, triggerFlash, triggerShake } from './renderer.js';
import { createSpawnerState, resetSpawnerState, stepTraffic } from './spawner.js';
import { createSpriteBank, drawVehicleArtwork } from './sprites.js';
import { createTimeOfDayState, resetTimeOfDayState, stepTimeOfDay } from './timeOfDay.js';

const STORAGE_KEYS = {
  record: 'sti_record_v1',
  controlMode: 'sti_control_v1',
  muted: 'sti_muted_v1',
  showFps: 'sti_fps_v1',
  selectedCar: 'sti_car_v1',
};

function loadPrefs() {
  return {
    record: Number(localStorage.getItem(STORAGE_KEYS.record)) || 0,
    controlMode: localStorage.getItem(STORAGE_KEYS.controlMode) === 'swipe' ? 'swipe' : 'tap',
    muted: localStorage.getItem(STORAGE_KEYS.muted) === '1',
    showFps: localStorage.getItem(STORAGE_KEYS.showFps) === '1',
    selectedCar: PLAYER_CARS[localStorage.getItem(STORAGE_KEYS.selectedCar)]
      ? localStorage.getItem(STORAGE_KEYS.selectedCar)
      : 'uno_rebaixado',
  };
}

const prefs = loadPrefs();

// DOM references
const stageEl = document.getElementById('stage');
const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const hudScoreEl = document.getElementById('hud-score');
const hudDistEl = document.getElementById('hud-dist');
const hudSpeedEl = document.getElementById('hud-speed');
const todIconEl = document.getElementById('tod-icon');
const todLabelEl = document.getElementById('tod-label');
const nightBarWrapEl = document.getElementById('night-bar-wrap');
const nightBarFillEl = document.getElementById('night-bar-fill');
const fpsBadgeEl = document.getElementById('fps-badge');
const streakPillEl = document.getElementById('streak-pill');
const phaseBannerEl = document.getElementById('phase-banner');
const controlHintEl = document.getElementById('control-hint');

const screenStartEl = document.getElementById('screen-start');
const screenPauseEl = document.getElementById('screen-pause');
const screenGameOverEl = document.getElementById('screen-gameover');
const modalSettingsEl = document.getElementById('modal-settings');

const startRecordEl = document.getElementById('start-record');
const carTaglineEl = document.getElementById('car-tagline');
const startControlSummaryEl = document.getElementById('start-control-summary');

const crashHeadlineEl = document.getElementById('crash-headline');
const newRecordBadgeEl = document.getElementById('new-record-badge');
const goScoreEl = document.getElementById('go-score');
const goDistEl = document.getElementById('go-dist');
const goMaxSpeedEl = document.getElementById('go-maxspeed');
const goNearMissEl = document.getElementById('go-nearmiss');
const goDawnsEl = document.getElementById('go-dawns');
const goRecordEl = document.getElementById('go-record');

const optCtrlTapBtn = document.getElementById('opt-ctrl-tap');
const optCtrlSwipeBtn = document.getElementById('opt-ctrl-swipe');
const optSoundBtn = document.getElementById('opt-sound');
const optFpsBtn = document.getElementById('opt-fps');

// Core subsystems
const renderer = createRenderer(canvas);
let sprites = createSpriteBank(resizeRenderer(renderer, stageEl));
const audio = createAudioEngine(prefs.muted);
const player = createPlayerState(2);
const pools = createPools();
const spawner = createSpawnerState();
const difficulty = createDifficultyState();
const timeOfDay = createTimeOfDayState();
const streak = createStreakState();

let gameState = 'START'; // START | PLAYING | PAUSED | CRASH_HITSTOP | GAMEOVER
let score = 0;
let distanceMeters = 0;
let maxSpeedKmh = 102;
let nearMissCount = 0;
let lastPhaseIndex = 0;
let hitstopTimer = 0;
let gameOverUnlockAt = 0;
let bannerTimer = 0;
let prevTime = performance.now();
let accumulator = 0;
const inputEvents = [];

// Rolling FPS telemetry
let fpsFrames = 0;
let fpsLastSample = performance.now();
let lastDisplayedFps = -1;

// Dirty-checked HUD caches
let lastHudScore = -1;
let lastHudDist = -1;
let lastHudSpeed = -1;
let lastTodId = '';
let lastNightBarPct = -1;

function getPlayerY() {
  return renderer.logicalH * 0.77;
}

function renderCarPreviews() {
  const previews = document.querySelectorAll('[data-car-preview]');
  for (let i = 0; i < previews.length; i++) {
    const c = previews[i];
    const id = c.getAttribute('data-car-preview');
    const spec = PLAYER_CARS[id];
    if (!spec) continue;
    const pctx = c.getContext('2d');
    pctx.clearRect(0, 0, c.width, c.height);
    drawVehicleArtwork(pctx, id, spec.bodyColor, c.width * 0.5, c.height * 0.5, spec.width * 0.85, spec.length * 0.85, true);
  }
}

function syncUIWithPrefs() {
  startRecordEl.textContent = prefs.record.toLocaleString('pt-BR');
  const carSpec = PLAYER_CARS[prefs.selectedCar];
  carTaglineEl.textContent = carSpec.tagline;

  const cards = document.querySelectorAll('.car-card');
  for (let i = 0; i < cards.length; i++) {
    cards[i].classList.toggle('active', cards[i].getAttribute('data-car') === prefs.selectedCar);
  }

  optCtrlTapBtn.classList.toggle('active', prefs.controlMode === 'tap');
  optCtrlSwipeBtn.classList.toggle('active', prefs.controlMode === 'swipe');

  optSoundBtn.classList.toggle('active', !prefs.muted);
  optSoundBtn.textContent = prefs.muted ? 'Mudo' : 'Ligado';

  optFpsBtn.classList.toggle('active', prefs.showFps);
  optFpsBtn.textContent = prefs.showFps ? 'Ligado' : 'Desligado';
  fpsBadgeEl.classList.toggle('hidden', !prefs.showFps);

  const ctrlLabel = prefs.controlMode === 'tap' ? 'Toque (Esq / Dir)' : 'Arraste (Deslizar)';
  const soundLabel = prefs.muted ? 'Mudo' : 'Ligado';
  startControlSummaryEl.textContent = `Controle: ${ctrlLabel} • Som: ${soundLabel}`;

  controlHintEl.innerHTML =
    prefs.controlMode === 'tap'
      ? '⬅️ Toca na esquerda &nbsp;•&nbsp; Toca na direita ➡️'
      : '⬅️ Desliza pro lado pra costurar ➡️';
}

function showBanner(text, duration = 2.4) {
  phaseBannerEl.textContent = text;
  phaseBannerEl.classList.remove('hidden');
  bannerTimer = duration;
}

function startNewRun() {
  audio.unlock();
  resetPlayerState(player, 2);
  resetPools(pools);
  resetSpawnerState(spawner);
  resetTimeOfDayState(timeOfDay);
  resetStreakState(streak);

  score = 0;
  distanceMeters = 0;
  maxSpeedKmh = 102;
  nearMissCount = 0;
  lastPhaseIndex = 0;
  bannerTimer = 0;
  accumulator = 0;

  lastHudScore = -1;
  lastHudDist = -1;
  lastHudSpeed = -1;
  lastTodId = '';
  lastNightBarPct = -1;

  updateDifficulty(0, difficulty);

  screenStartEl.classList.add('hidden');
  screenPauseEl.classList.add('hidden');
  screenGameOverEl.classList.add('hidden');
  modalSettingsEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  streakPillEl.classList.add('hidden');
  phaseBannerEl.classList.add('hidden');
  controlHintEl.classList.remove('hidden');
  controlHintEl.style.opacity = '1';

  gameState = 'PLAYING';
  input.setActive(true);
}

function pauseGame() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  input.setActive(false);
  audio.updateEngine(0, false);
  screenPauseEl.classList.remove('hidden');
}

function resumeGame() {
  if (gameState !== 'PAUSED') return;
  audio.unlock();
  screenPauseEl.classList.add('hidden');
  modalSettingsEl.classList.add('hidden');
  prevTime = performance.now();
  accumulator = 0;
  gameState = 'PLAYING';
  input.setActive(true);
}

function openMenu() {
  gameState = 'START';
  input.setActive(false);
  audio.updateEngine(0, false);
  resetPools(pools);
  resetTimeOfDayState(timeOfDay);
  hudEl.classList.add('hidden');
  streakPillEl.classList.add('hidden');
  phaseBannerEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  screenPauseEl.classList.add('hidden');
  screenGameOverEl.classList.add('hidden');
  screenStartEl.classList.remove('hidden');
  syncUIWithPrefs();
}

function finalizeGameOver() {
  gameState = 'GAMEOVER';
  gameOverUnlockAt = performance.now() + 350;
  input.setActive(false);
  audio.updateEngine(0, false);

  const finalScore = Math.floor(score);
  const isNewRecord = finalScore > prefs.record;
  if (isNewRecord) {
    prefs.record = finalScore;
    localStorage.setItem(STORAGE_KEYS.record, String(finalScore));
    startRecordEl.textContent = finalScore.toLocaleString('pt-BR');
  }

  crashHeadlineEl.textContent = CRASH_HEADLINES[Math.floor(Math.random() * CRASH_HEADLINES.length)];
  newRecordBadgeEl.classList.toggle('hidden', !isNewRecord);
  goScoreEl.textContent = finalScore.toLocaleString('pt-BR');
  goDistEl.textContent = `${Math.floor(distanceMeters)} m`;
  goMaxSpeedEl.textContent = `${Math.round(maxSpeedKmh)} km/h`;
  goNearMissEl.textContent = String(nearMissCount);
  goDawnsEl.textContent = String(timeOfDay.nightsSurvived);
  goRecordEl.textContent = prefs.record.toLocaleString('pt-BR');

  streakPillEl.classList.add('hidden');
  phaseBannerEl.classList.add('hidden');
  controlHintEl.classList.add('hidden');
  screenGameOverEl.classList.remove('hidden');
}

const input = createInputManager(stageEl, prefs.controlMode, {
  onPauseToggle() {
    if (!modalSettingsEl.classList.contains('hidden')) {
      modalSettingsEl.classList.add('hidden');
      return;
    }
    if (gameState === 'PLAYING') pauseGame();
    else if (gameState === 'PAUSED') resumeGame();
  },
  onMuteToggle() {
    prefs.muted = !prefs.muted;
    localStorage.setItem(STORAGE_KEYS.muted, prefs.muted ? '1' : '0');
    audio.setMuted(prefs.muted);
    syncUIWithPrefs();
  },
  onPrimaryAction() {
    if (!modalSettingsEl.classList.contains('hidden')) return;
    if (gameState === 'START') startNewRun();
    else if (gameState === 'GAMEOVER' && performance.now() >= gameOverUnlockAt) startNewRun();
  },
});

// UI Event Bindings
document.getElementById('btn-start').addEventListener('click', startNewRun);
document.getElementById('btn-resume').addEventListener('click', resumeGame);
document.getElementById('btn-restart-pause').addEventListener('click', startNewRun);
document.getElementById('btn-pause').addEventListener('click', pauseGame);
document.getElementById('btn-menu').addEventListener('click', openMenu);

document.getElementById('btn-retry').addEventListener('click', () => {
  if (performance.now() >= gameOverUnlockAt) startNewRun();
});

document.getElementById('btn-open-settings-start').addEventListener('click', () => {
  modalSettingsEl.classList.remove('hidden');
});
document.getElementById('btn-open-settings-pause').addEventListener('click', () => {
  modalSettingsEl.classList.remove('hidden');
});
document.getElementById('btn-close-settings').addEventListener('click', () => {
  modalSettingsEl.classList.add('hidden');
});

document.getElementById('car-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.car-card');
  if (!btn) return;
  const carId = btn.getAttribute('data-car');
  if (!PLAYER_CARS[carId]) return;
  prefs.selectedCar = carId;
  localStorage.setItem(STORAGE_KEYS.selectedCar, carId);
  syncUIWithPrefs();
});

optCtrlTapBtn.addEventListener('click', () => {
  prefs.controlMode = 'tap';
  localStorage.setItem(STORAGE_KEYS.controlMode, 'tap');
  input.setMode('tap');
  syncUIWithPrefs();
});

optCtrlSwipeBtn.addEventListener('click', () => {
  prefs.controlMode = 'swipe';
  localStorage.setItem(STORAGE_KEYS.controlMode, 'swipe');
  input.setMode('swipe');
  syncUIWithPrefs();
});

optSoundBtn.addEventListener('click', () => {
  prefs.muted = !prefs.muted;
  localStorage.setItem(STORAGE_KEYS.muted, prefs.muted ? '1' : '0');
  audio.setMuted(prefs.muted);
  if (!prefs.muted) audio.unlock();
  syncUIWithPrefs();
});

optFpsBtn.addEventListener('click', () => {
  prefs.showFps = !prefs.showFps;
  localStorage.setItem(STORAGE_KEYS.showFps, prefs.showFps ? '1' : '0');
  syncUIWithPrefs();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gameState === 'PLAYING') {
    pauseGame();
  }
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    sprites = createSpriteBank(resizeRenderer(renderer, stageEl));
  }, 120);
});

function spawnEdgeSparks(dir, playerY) {
  const edgeX = dir < 0 ? player.x - 18 : player.x + 18;
  for (let i = 0; i < 10; i++) {
    spawnParticle(
      pools,
      edgeX,
      playerY + (Math.random() - 0.5) * 24,
      -dir * (80 + Math.random() * 140),
      120 + Math.random() * 160,
      2.5 + Math.random() * 2,
      0.28 + Math.random() * 0.16,
      '#ffcf24',
      0
    );
  }
}

function spawnCrashBurst(x, y) {
  const colors = ['#ffcf24', '#ff6b35', '#ffffff', '#ff3b30'];
  for (let i = 0; i < 38; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 80 + Math.random() * 340;
    spawnParticle(
      pools,
      x,
      y,
      Math.cos(ang) * spd,
      Math.sin(ang) * spd,
      3 + Math.random() * 4,
      0.35 + Math.random() * 0.4,
      colors[i % colors.length],
      0
    );
  }
}

function updateVisualParticlesAndHUD(dt, nowSec) {
  const playerY = getPlayerY();

  // Road scroll
  renderer.roadOffset += difficulty.worldSpeed * dt;

  // Skid marks decay & scroll
  for (let i = 0; i < pools.skids.length; i++) {
    const s = pools.skids[i];
    if (!s.active) continue;
    s.y1 += difficulty.worldSpeed * dt;
    s.y2 += difficulty.worldSpeed * dt;
    s.alpha -= dt * 0.9;
    if (s.alpha <= 0 || s.y1 > renderer.logicalH + 40) s.active = false;
  }

  // Particles
  for (let i = 0; i < pools.particles.length; i++) {
    const p = pools.particles[i];
    if (!p.active) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) p.active = false;
  }

  // Peripheral speed lines above 140 km/h
  if (difficulty.speedKmh > 140) {
    for (let i = 0; i < pools.speedLines.length; i++) {
      const l = pools.speedLines[i];
      if (!l.active && Math.random() < 0.25) {
        l.active = true;
        l.x = Math.random() < 0.5 ? 10 + Math.random() * 44 : renderer.logicalW - 10 - Math.random() * 44;
        l.y = -60;
        l.len = 28 + Math.random() * 45;
        l.speed = difficulty.worldSpeed * (1.25 + Math.random() * 0.4);
        l.alpha = 0.2 + Math.random() * 0.22;
      } else if (l.active) {
        l.y += l.speed * dt;
        if (l.y > renderer.logicalH + 40) l.active = false;
      }
    }
  }

  // Floating callouts
  for (let i = 0; i < pools.callouts.length; i++) {
    const c = pools.callouts[i];
    if (!c.active) continue;
    c.y += c.vy * dt;
    c.life -= dt;
    if (c.life <= 0) c.active = false;
  }

  // Banner timeout
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) phaseBannerEl.classList.add('hidden');
  }

  // Streak pill timeout
  if (streak.count >= 2 && nowSec - streak.lastTime <= 3.5) {
    streakPillEl.textContent = `POR UM FIO ×${streak.count}!`;
    streakPillEl.classList.remove('hidden');
  } else {
    streakPillEl.classList.add('hidden');
  }

  // Zero-reflow dirty-checked HUD updates
  const intScore = Math.floor(score);
  if (intScore !== lastHudScore) {
    lastHudScore = intScore;
    hudScoreEl.textContent = intScore.toLocaleString('pt-BR');
  }

  const intDist = Math.floor(distanceMeters);
  if (intDist !== lastHudDist) {
    lastHudDist = intDist;
    hudDistEl.textContent = intDist >= 1000 ? `${(intDist / 1000).toFixed(2)} km` : `${intDist} m`;
  }

  const intSpeed = Math.round(difficulty.speedKmh);
  if (intSpeed !== lastHudSpeed) {
    lastHudSpeed = intSpeed;
    hudSpeedEl.textContent = String(intSpeed);
  }

  if (timeOfDay.phaseId !== lastTodId) {
    lastTodId = timeOfDay.phaseId;
    todIconEl.textContent = timeOfDay.phaseIcon;
    todLabelEl.textContent = timeOfDay.phaseLabel;
  }

  if (timeOfDay.nightProgress >= 0) {
    nightBarWrapEl.classList.remove('hidden');
    const pct = Math.round(timeOfDay.nightProgress * 100);
    if (pct !== lastNightBarPct) {
      lastNightBarPct = pct;
      nightBarFillEl.style.width = `${pct}%`;
    }
  } else {
    nightBarWrapEl.classList.add('hidden');
  }

  // Fade out hint after 2 switches
  if (player.switchCount >= 2 && !controlHintEl.classList.contains('hidden')) {
    controlHintEl.classList.add('hidden');
  }

  // Fast lateral skid wisps
  if (Math.abs(player.vx) > 360) {
    spawnSkid(pools, player.x - 11, playerY + 26, player.prevX - 11, playerY + 34, 0.28);
    spawnSkid(pools, player.x + 11, playerY + 26, player.prevX + 11, playerY + 34, 0.28);
  }
}

function stepGameplay(dt, nowSec) {
  const playerY = getPlayerY();

  // Drain queued inputs before physics step
  input.drain(inputEvents);
  for (let i = 0; i < inputEvents.length; i++) {
    const res = queueLaneSwitch(player, inputEvents[i].dir, nowSec);
    if (res.switched) {
      audio.playLaneSwitch(res.comboPitchStep);
    } else if (res.edgeBump !== 0) {
      audio.playEdgeBump();
      triggerShake(renderer, 3.5, 0.12);
      spawnEdgeSparks(res.edgeBump, playerY);
    }
  }

  // Fixed-step 240Hz physics & traffic accumulation
  accumulator += dt;
  while (accumulator >= FIXED_DT) {
    stepPlayerPhysics(player, FIXED_DT);
    stepTraffic(spawner, pools, difficulty, renderer.logicalH, FIXED_DT);
    accumulator -= FIXED_DT;
  }

  // Distance & score accumulation
  const metersDelta = (difficulty.speedKmh / 3.6) * dt;
  distanceMeters += metersDelta;
  score += metersDelta * 1.8;

  updateDifficulty(distanceMeters, difficulty);
  if (difficulty.speedKmh > maxSpeedKmh) maxSpeedKmh = difficulty.speedKmh;

  if (difficulty.phaseIndex > lastPhaseIndex) {
    lastPhaseIndex = difficulty.phaseIndex;
    if (difficulty.phaseBanner) showBanner(difficulty.phaseBanner, 2.3);
  }

  // Dynamic Day/Night cycle & Dawn Survival Bonus
  stepTimeOfDay(timeOfDay, dt);
  if (timeOfDay.dawnTriggered) {
    score += timeOfDay.dawnBonusPoints;
    audio.playDawnBonus();
    triggerFlash(renderer, '#ffcf24', 0.35);
    showBanner(`AMANHECEU, IRMÃO! +${timeOfDay.dawnBonusPoints.toLocaleString('pt-BR')} PTS 🌅`, 3.2);
  }

  audio.updateEngine(difficulty.speedKmh, true);

  // Collisions & Near-Misses
  const col = checkCollisions(player, playerY, pools, nowSec, streak);
  if (col.crashed) {
    audio.playCrash();
    audio.updateEngine(0, false);
    triggerShake(renderer, 14, 0.35);
    triggerFlash(renderer, '#ff3b30', 0.45);
    spawnCrashBurst(player.x, playerY);
    hitstopTimer = 0.075; // 75ms impact hit-stop
    gameState = 'CRASH_HITSTOP';
    input.setActive(false);
    return;
  }

  for (let i = 0; i < col.nearMisses.length; i++) {
    const nm = col.nearMisses[i];
    nearMissCount += 1;
    score += nm.points;
    const isHeavy = nm.vehicle.type === 'truck' || nm.vehicle.type === 'bus';
    audio.playNearMiss(nm.streak, isHeavy && Math.random() < 0.65);
    triggerShake(renderer, 2.2, 0.08);
    spawnCallout(pools, nm.phrase, nm.x, nm.y, '#ffcf24', nm.streak >= 3 ? 1.12 : 1);
  }

  updateVisualParticlesAndHUD(dt, nowSec);
}

function frame(now) {
  const rawDt = (now - prevTime) * 0.001;
  prevTime = now;
  const dt = Math.min(MAX_FRAME_DT, Math.max(0, rawDt));
  const nowSec = now * 0.001;

  // FPS telemetry
  if (prefs.showFps) {
    fpsFrames += 1;
    const elapsed = now - fpsLastSample;
    if (elapsed >= 400) {
      const fps = Math.round((fpsFrames * 1000) / elapsed);
      if (fps !== lastDisplayedFps) {
        lastDisplayedFps = fps;
        fpsBadgeEl.textContent = `${fps} FPS`;
      }
      fpsFrames = 0;
      fpsLastSample = now;
    }
  }

  if (gameState === 'START') {
    renderer.roadOffset += 220 * dt;
  } else if (gameState === 'PLAYING') {
    stepGameplay(dt, nowSec);
  } else if (gameState === 'CRASH_HITSTOP') {
    hitstopTimer -= dt;
    // Update crash particles during hitstop
    for (let i = 0; i < pools.particles.length; i++) {
      const p = pools.particles[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    if (hitstopTimer <= 0) {
      finalizeGameOver();
    }
  }

  const alpha = gameState === 'PLAYING' ? accumulator / FIXED_DT : 1;
  renderFrame(
    renderer,
    sprites,
    player,
    getPlayerY(),
    prefs.selectedCar,
    pools,
    timeOfDay,
    difficulty,
    alpha,
    nowSec,
    dt
  );

  requestAnimationFrame(frame);
}

// Boot
renderCarPreviews();
syncUIWithPrefs();
requestAnimationFrame(frame);
