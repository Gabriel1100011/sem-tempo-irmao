// Zero-allocation 120fps Canvas 2D renderer with batched night lighting & interpolation.

import {
  LANE_COUNT,
  LANE_WIDTH,
  PLAYER_CARS,
  SHOULDER_WIDTH,
  WORLD_WIDTH,
  laneCenterX,
} from './config.js';

export function createRenderer(canvas) {
  const ctx =
    canvas.getContext('2d', { alpha: false, desynchronized: true }) ||
    canvas.getContext('2d', { alpha: false });

  return {
    canvas,
    ctx,
    dpr: 1,
    logicalW: WORLD_WIDTH,
    logicalH: 800,
    scale: 1,
    roadOffset: 0,
    shakeTimer: 0,
    shakeMag: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
  };
}

export function resizeRenderer(renderer, stageEl) {
  const rect = stageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(300, Math.floor(rect.width));
  const h = Math.max(480, Math.floor(rect.height));

  renderer.canvas.width = Math.floor(w * dpr);
  renderer.canvas.height = Math.floor(h * dpr);
  renderer.dpr = dpr;
  renderer.scale = w / WORLD_WIDTH;
  renderer.logicalW = WORLD_WIDTH;
  renderer.logicalH = h / renderer.scale;
  return dpr;
}

export function triggerShake(renderer, mag, duration) {
  renderer.shakeMag = Math.max(renderer.shakeMag, mag);
  renderer.shakeTimer = Math.max(renderer.shakeTimer, duration);
}

export function triggerFlash(renderer, color, alpha) {
  renderer.flashColor = color;
  renderer.flashAlpha = Math.max(renderer.flashAlpha, alpha);
}

export function renderFrame(
  renderer,
  sprites,
  player,
  playerY,
  selectedCarId,
  pools,
  timeOfDay,
  difficulty,
  alpha,
  nowSec,
  dt
) {
  const ctx = renderer.ctx;
  const W = renderer.logicalW;
  const H = renderer.logicalH;

  ctx.setTransform(renderer.dpr * renderer.scale, 0, 0, renderer.dpr * renderer.scale, 0, 0);

  // Camera shake offset
  let shakeX = 0;
  let shakeY = 0;
  if (renderer.shakeTimer > 0) {
    renderer.shakeTimer = Math.max(0, renderer.shakeTimer - dt);
    const k = renderer.shakeTimer * 6;
    shakeX = (Math.random() - 0.5) * 2 * renderer.shakeMag * Math.min(1, k);
    shakeY = (Math.random() - 0.5) * 2 * renderer.shakeMag * Math.min(1, k);
    if (renderer.shakeTimer === 0) renderer.shakeMag = 0;
  }

  ctx.save();
  if (shakeX !== 0 || shakeY !== 0) {
    ctx.translate(shakeX, shakeY);
  }

  // 1. Road base & tiled asphalt grain
  ctx.fillStyle = timeOfDay.asphaltStyle;
  ctx.fillRect(-10, -10, W + 20, H + 20);

  const grain = sprites.grainTile;
  const tileH = grain.h;
  const scrollY = renderer.roadOffset % tileH;
  for (let y = scrollY - tileH; y < H; y += tileH) {
    ctx.drawImage(grain.canvas, 0, y, W, tileH);
  }

  // Subtle darker tire-wear tracks per lane
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const cx = laneCenterX(lane);
    ctx.fillRect(cx - 14, 0, 7, H);
    ctx.fillRect(cx + 7, 0, 7, H);
  }

  // Shoulders & guardrails
  ctx.fillStyle = '#1b1d26';
  ctx.fillRect(0, 0, SHOULDER_WIDTH, H);
  ctx.fillRect(W - SHOULDER_WIDTH, 0, SHOULDER_WIDTH, H);

  // Shoulder edge lines
  ctx.fillStyle = '#f2b705';
  ctx.fillRect(SHOULDER_WIDTH - 3, 0, 3, H);
  ctx.fillRect(W - SHOULDER_WIDTH, 0, 3, H);

  // Guardrail posts scrolling
  const postStep = 96;
  const postStart = (renderer.roadOffset % postStep) - postStep;
  ctx.fillStyle = '#4f5568';
  for (let y = postStart; y < H; y += postStep) {
    ctx.fillRect(6, y, 8, 20);
    ctx.fillRect(W - 14, y, 8, 20);
  }

  // Dashed lane lines + reflective cat's-eye studs
  const dashPeriod = 72;
  const dashLen = 34;
  const dashStart = (renderer.roadOffset % dashPeriod) - dashPeriod;
  ctx.fillStyle = 'rgba(236, 240, 248, 0.42)';
  for (let lane = 1; lane < LANE_COUNT; lane++) {
    const lx = SHOULDER_WIDTH + lane * LANE_WIDTH - 1.5;
    for (let y = dashStart; y < H; y += dashPeriod) {
      ctx.fillRect(lx, y, 3, dashLen);
    }
  }

  if (timeOfDay.nightFactor > 0.15) {
    ctx.fillStyle = `rgba(255, 224, 130, ${(0.25 + timeOfDay.nightFactor * 0.55).toFixed(2)})`;
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const lx = SHOULDER_WIDTH + lane * LANE_WIDTH - 2;
      for (let y = dashStart + dashLen + 14; y < H; y += dashPeriod) {
        ctx.fillRect(lx, y, 4, 4);
      }
    }
  }

  // 2. Magnetic target-lane highlight & lock-in pulse
  const targetX = laneCenterX(player.targetLane);
  if (player.laneLockPulse > 0.01) {
    ctx.fillStyle = `rgba(255, 207, 36, ${(player.laneLockPulse * 0.16).toFixed(3)})`;
    ctx.fillRect(targetX - LANE_WIDTH * 0.44, playerY - 120, LANE_WIDTH * 0.88, 210);
  }

  // 3. Skid marks
  const skids = pools.skids;
  ctx.lineWidth = 3;
  for (let i = 0; i < skids.length; i++) {
    const s = skids[i];
    if (!s.active) continue;
    ctx.strokeStyle = `rgba(12, 12, 16, ${s.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // 4. Traffic vehicles (interpolated)
  const blinkOn = ((nowSec * 6) | 0) % 2 === 0;
  const vehicles = pools.vehicles;
  const padHalf = sprites.pad * 0.5;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.active) continue;
    const drawX = v.prevX + (v.x - v.prevX) * alpha;
    const drawY = v.prevY + (v.y - v.prevY) * alpha;
    const sprite = sprites.trafficSprites[v.type][v.colorIdx];
    ctx.drawImage(
      sprite.canvas,
      drawX - sprite.w * 0.5,
      drawY - sprite.h * 0.5,
      sprite.w,
      sprite.h
    );

    // Dynamic brake lights
    if (v.braking) {
      ctx.fillStyle = '#ff2a2a';
      const by = drawY + v.length * 0.5 - 4;
      ctx.fillRect(drawX - v.width * 0.36, by, 7, 4);
      ctx.fillRect(drawX + v.width * 0.36 - 7, by, 7, 4);
    }

    // Telegraphed amber blinker (seta)
    if (v.blinkerDir !== 0 && blinkOn) {
      ctx.fillStyle = '#ffae00';
      const bx = v.blinkerDir < 0 ? drawX - v.width * 0.5 - 1 : drawX + v.width * 0.5 - 4;
      ctx.fillRect(bx, drawY - v.length * 0.42, 5, 6);
      ctx.fillRect(bx, drawY + v.length * 0.34, 5, 6);
    }
  }

  // 5. Player car (interpolated + yaw + elastic squash/stretch)
  const pDrawX = player.prevX + (player.x - player.prevX) * alpha;
  const pDrawAngle = player.prevAngle + (player.angle - player.prevAngle) * alpha;
  const pSprite = sprites.playerSprites[selectedCarId] || sprites.playerSprites.uno_rebaixado;

  ctx.save();
  ctx.translate(pDrawX, playerY);
  ctx.rotate(pDrawAngle);
  ctx.scale(player.squashX, player.squashY);
  ctx.drawImage(pSprite.canvas, -pSprite.w * 0.5, -pSprite.h * 0.5, pSprite.w, pSprite.h);
  ctx.restore();

  // 6. Atmospheric Day/Night tint wash (1 fillRect!)
  ctx.fillStyle = timeOfDay.tintStyle;
  ctx.fillRect(-10, -10, W + 20, H + 20);

  // 7. Batched additive night lighting pass (only 1 composite switch per frame)
  if (timeOfDay.headlightAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const beam = sprites.headlightBeam;
    const pCarSpec = PLAYER_CARS[selectedCarId] || PLAYER_CARS.uno_rebaixado;

    // Player headlights
    ctx.globalAlpha = Math.min(1, timeOfDay.headlightAlpha * 0.95);
    ctx.save();
    ctx.translate(pDrawX, playerY);
    ctx.rotate(pDrawAngle);
    ctx.drawImage(beam.canvas, -beam.w * 0.5, -pCarSpec.length * 0.48 - beam.h + 10, beam.w, beam.h);
    ctx.restore();

    // Traffic headlights (subtler)
    ctx.globalAlpha = timeOfDay.headlightAlpha * 0.48;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.active || v.y < -100 || v.y > H + 120) continue;
      const drawX = v.prevX + (v.x - v.prevX) * alpha;
      const drawY = v.prevY + (v.y - v.prevY) * alpha;
      const bw = v.type === 'moto' ? 48 : 74;
      const bh = v.type === 'moto' ? 110 : 145;
      ctx.drawImage(beam.canvas, drawX - bw * 0.5, drawY - v.length * 0.48 - bh + 8, bw, bh);
    }

    // Sodium-vapor highway streetlight pools on shoulders
    if (timeOfDay.streetLightAlpha > 0.05) {
      const pool = sprites.streetPool;
      const lightStep = 240;
      const lightStart = (renderer.roadOffset % lightStep) - lightStep;
      ctx.globalAlpha = timeOfDay.streetLightAlpha * 0.7;
      for (let y = lightStart; y < H + 80; y += lightStep) {
        ctx.drawImage(pool.canvas, 6 - pool.w * 0.5, y - pool.h * 0.5, pool.w, pool.h);
        ctx.drawImage(pool.canvas, W - 6 - pool.w * 0.5, y - pool.h * 0.5, pool.w, pool.h);
      }
    }

    // Bright red taillight glow at night
    ctx.globalAlpha = timeOfDay.headlightAlpha * 0.5;
    ctx.fillStyle = '#ff2b2b';
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.active) continue;
      const drawX = v.prevX + (v.x - v.prevX) * alpha;
      const drawY = v.prevY + (v.y - v.prevY) * alpha;
      ctx.fillRect(drawX - v.width * 0.36 - 2, drawY + v.length * 0.5 - 6, 10, 8);
      ctx.fillRect(drawX + v.width * 0.36 - 8, drawY + v.length * 0.5 - 6, 10, 8);
    }

    ctx.restore();
  }

  // 8. Speed lines above 140 km/h
  if (difficulty.speedKmh > 140) {
    const lines = pools.speedLines;
    const intensity = Math.min(1, (difficulty.speedKmh - 140) / 90);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.active) continue;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(l.alpha * intensity).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x, l.y + l.len);
      ctx.stroke();
    }
  }

  // 9. Particles
  const particles = pools.particles;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    const t = p.life / p.maxLife;
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    if (p.kind === 2) {
      ctx.fillRect(p.x, p.y, 2, p.size * 3.5);
    } else {
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;

  // 10. Floating informal PT-BR near-miss callouts
  const callouts = pools.callouts;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < callouts.length; i++) {
    const c = callouts[i];
    if (!c.active) continue;
    const progress = 1 - c.life / c.maxLife;
    const pop = progress < 0.18 ? 0.75 + (progress / 0.18) * 0.35 : 1.1 - progress * 0.15;
    const alphaText = c.life < 0.25 ? c.life / 0.25 : 1;

    ctx.save();
    ctx.globalAlpha = alphaText;
    ctx.translate(Math.max(92, Math.min(W - 92, c.x)), c.y);
    ctx.scale(pop * c.scale, pop * c.scale);
    ctx.font = '900 17px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.9)';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }

  // Screen flash (dawn bonus / crash)
  if (renderer.flashAlpha > 0.005) {
    ctx.fillStyle = renderer.flashColor;
    ctx.globalAlpha = renderer.flashAlpha;
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.globalAlpha = 1;
    renderer.flashAlpha = Math.max(0, renderer.flashAlpha - dt * 2.4);
  }

  ctx.restore();
}
