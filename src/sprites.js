// DPR-scaled offscreen sprite cache for vehicles, headlight cones, streetlight pools, and asphalt texture.

import { PLAYER_CARS, PLAYER_CAR_ORDER, TRAFFIC_TYPES, TRAFFIC_TYPE_KEYS, WORLD_WIDTH } from './config.js';

function createOffscreen(w, h, dpr) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  return { canvas: c, ctx, w, h };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawGlassHighlight(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x - 4, y + h);
  ctx.lineTo(x + w * 0.45, y);
  ctx.lineTo(x + w * 0.65, y);
  ctx.lineTo(x + w * 0.2, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawVehicleArtwork(ctx, type, color, cx, cy, w, h, isPlayer = false) {
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;

  // Baked drop shadow (no runtime shadowBlur)
  const shadowPad = type === 'uno_rebaixado' ? 2.5 : 4.5; // Uno is slammed low!
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  roundRectPath(ctx, x - shadowPad + 1.5, y - shadowPad + 3, w + shadowPad * 2, h + shadowPad * 2, 10);
  ctx.fill();

  if (isPlayer) {
    // Subtle crisp outline halo so player car pops at 200+ km/h
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, 9);
    ctx.stroke();
  }

  if (type === 'uno_rebaixado') {
    // Iconic boxy 80s/90s Brazilian Uno Rebaixado (NO ladder)
    // Black plastic front & rear bumpers
    ctx.fillStyle = '#17191f';
    roundRectPath(ctx, x + 1, y - 1, w - 2, 7, 3);
    ctx.fill();
    roundRectPath(ctx, x + 1, y + h - 6, w - 2, 7, 3);
    ctx.fill();

    // Boxy main body
    ctx.fillStyle = color;
    roundRectPath(ctx, x + 1, y + 2, w - 2, h - 4, 4);
    ctx.fill();

    // Black side rub strips
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(x, y + 14, 2.5, h - 28);
    ctx.fillRect(x + w - 2.5, y + 14, 2.5, h - 28);

    // Squared hood crease + asymmetric air intake
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(x + 5, y + 7, 10, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, y + 4, w - 8, 18);

    // Flat windshield & rear hatch glass
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, x + 4.5, y + 21, w - 9, 13, 2);
    ctx.fill();
    drawGlassHighlight(ctx, x + 4.5, y + 21, w - 9, 13);

    // Roof
    ctx.fillStyle = color;
    ctx.fillRect(x + 5, y + 34, w - 10, 20);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.strokeRect(x + 5, y + 34, w - 10, 20);

    // Flat rear hatch window
    ctx.fillStyle = '#171d29';
    roundRectPath(ctx, x + 5.5, y + h - 17, w - 11, 9, 1.5);
    ctx.fill();

    // Rectangular headlights & taillights
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(x + 3, y + 1, 8, 3.2);
    ctx.fillRect(x + w - 11, y + 1, 8, 3.2);
    ctx.fillStyle = '#e62e2e';
    ctx.fillRect(x + 3, y + h - 4.5, 8, 3.5);
    ctx.fillRect(x + w - 11, y + h - 4.5, 8, 3.5);

    // Mirrors
    ctx.fillStyle = '#181a20';
    ctx.fillRect(x - 3, y + 22, 3.5, 6);
    ctx.fillRect(x + w - 0.5, y + 22, 3.5, 6);
    return;
  }

  if (type === 'fusca_velho') {
    // Iconic rounded VW Fusca Velho with 4 protruding fenders & patina
    // 4 protruding rounded fenders (para-lamas saltados)
    ctx.fillStyle = color;
    roundRectPath(ctx, x - 1.5, y + 4, 9, 18, 4.5);
    ctx.fill();
    roundRectPath(ctx, x + w - 7.5, y + 4, 9, 18, 4.5);
    ctx.fill();
    roundRectPath(ctx, x - 1.5, y + h - 22, 9, 18, 4.5);
    ctx.fill();
    roundRectPath(ctx, x + w - 7.5, y + h - 22, 9, 18, 4.5);
    ctx.fill();

    // Running boards (estribos)
    ctx.fillStyle = '#24262e';
    ctx.fillRect(x + 0.5, y + 23, 4, h - 46);
    ctx.fillRect(x + w - 4.5, y + 23, 4, h - 46);

    // Tapered rounded main body
    ctx.fillStyle = color;
    roundRectPath(ctx, x + 3.5, y + 1, w - 7, h - 2, 14);
    ctx.fill();

    // Subtle weathered patina patches on Fusca Velho
    ctx.fillStyle = 'rgba(130, 88, 52, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 9, y + 15, 3.5, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + w - 10, y + h - 18, 3, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Chrome hood center trim
    ctx.fillStyle = '#e6ecf2';
    ctx.fillRect(cx - 1, y + 3, 2, 18);

    // Curved windshield
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, x + 7, y + 21, w - 14, 11, 5);
    ctx.fill();
    drawGlassHighlight(ctx, x + 7, y + 21, w - 14, 11);

    // Rounded roof bubble
    ctx.fillStyle = color;
    roundRectPath(ctx, x + 6.5, y + 31, w - 13, 19, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Small vintage rear window
    ctx.fillStyle = '#181e29';
    roundRectPath(ctx, x + 10, y + 51, w - 20, 7, 3.5);
    ctx.fill();

    // Rear engine cooling louvers
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + 11, y + 60 + i * 2.2, w - 22, 1.1);
    }

    // Round headlights on front fenders
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(x + 4, y + 6, 3.3, 0, Math.PI * 2);
    ctx.arc(x + w - 4, y + 6, 3.3, 0, Math.PI * 2);
    ctx.fill();

    // Small oval taillights
    ctx.fillStyle = '#e62e2e';
    ctx.fillRect(x + 2, y + h - 9, 4.5, 4);
    ctx.fillRect(x + w - 6.5, y + h - 9, 4.5, 4);

    // Chrome bumpers
    ctx.fillStyle = '#d8e0e8';
    roundRectPath(ctx, x + 6, y - 1, w - 12, 3, 1.5);
    ctx.fill();
    roundRectPath(ctx, x + 6, y + h - 2, w - 12, 3, 1.5);
    ctx.fill();
    return;
  }

  if (type === 'caminhonete_80s') {
    // Classic 80s Brazilian Pickup (D20 / F-1000 / C10 style)
    // Chrome front bumper
    ctx.fillStyle = '#d8e0e8';
    roundRectPath(ctx, x + 1, y - 1.5, w - 2, 4.5, 2);
    ctx.fill();

    // Squared body
    ctx.fillStyle = color;
    roundRectPath(ctx, x + 1, y + 2, w - 2, h - 4, 4);
    ctx.fill();

    // Classic two-tone cream side/hood accent stripe
    ctx.fillStyle = 'rgba(255, 241, 214, 0.36)';
    ctx.fillRect(x + 2, y + 5, 3.5, h - 10);
    ctx.fillRect(x + w - 5.5, y + 5, 3.5, h - 10);

    // Long hood bulge
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 6, y + 4, w - 12, 19);

    // Windshield
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, x + 4.5, y + 23, w - 9, 10, 2);
    ctx.fill();
    drawGlassHighlight(ctx, x + 4.5, y + 23, w - 9, 10);

    // Cab roof
    ctx.fillStyle = color;
    ctx.fillRect(x + 4.5, y + 33, w - 9, 13);

    // Open ribbed cargo bed (caçamba)
    ctx.fillStyle = '#23262e';
    roundRectPath(ctx, x + 5, y + 48, w - 10, h - 53, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.2;
    for (let rx = x + 9; rx < x + w - 7; rx += 5) {
      ctx.beginPath();
      ctx.moveTo(rx, y + 50);
      ctx.lineTo(rx, y + h - 7);
      ctx.stroke();
    }

    // Chrome roll-bar (santo-antônio) behind cab
    ctx.fillStyle = '#d8e0e8';
    ctx.fillRect(x + 4, y + 46.5, w - 8, 3);

    // Big square 80s headlights + red taillights
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(x + 3.5, y + 1.5, 8.5, 3.5);
    ctx.fillRect(x + w - 12, y + 1.5, 8.5, 3.5);
    ctx.fillStyle = '#e62e2e';
    ctx.fillRect(x + 3, y + h - 4.5, 7, 3.5);
    ctx.fillRect(x + w - 10, y + h - 4.5, 7, 3.5);

    // Chrome side mirrors
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(x - 3.5, y + 24, 4, 6);
    ctx.fillRect(x + w - 0.5, y + 24, 4, 6);
    return;
  }

  if (type === 'moto') {
    // Motoboy with red delivery thermal bag
    ctx.fillStyle = '#1b1d24';
    roundRectPath(ctx, cx - 3, y + 2, 6, h - 4, 3);
    ctx.fill();
    // Handlebars
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(x + 1, y + 10, w - 2, 3);
    // Tank
    ctx.fillStyle = color;
    roundRectPath(ctx, cx - 5, y + 13, 10, 11, 4);
    ctx.fill();
    // Rider shoulders + helmet
    ctx.fillStyle = '#222630';
    roundRectPath(ctx, cx - 8, y + 19, 16, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(cx, y + 23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Red delivery bag (mochila iFood-style)
    ctx.fillStyle = '#e62e2e';
    roundRectPath(ctx, cx - 7.5, y + 29, 15, 13, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 5.5, y + 31, 11, 9);
    // Headlight & taillight
    ctx.fillStyle = '#fff8d6';
    ctx.fillRect(cx - 2.5, y + 1, 5, 3);
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(cx - 2.5, y + h - 3, 5, 2.5);
    return;
  }

  if (type === 'truck') {
    // Cargo truck (cab + long trailer)
    ctx.fillStyle = color;
    roundRectPath(ctx, x + 2, y + 2, w - 4, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, x + 5, y + 10, w - 10, 11, 2);
    ctx.fill();
    drawGlassHighlight(ctx, x + 5, y + 10, w - 10, 11);
    // Trailer box
    ctx.fillStyle = '#e9ecef';
    roundRectPath(ctx, x, y + 36, w, h - 38, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1.5;
    for (let ry = y + 48; ry < y + h - 10; ry += 14) {
      ctx.beginPath();
      ctx.moveTo(x + 3, ry);
      ctx.lineTo(x + w - 3, ry);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(x + 5, y + 1.5, 9, 3.5);
    ctx.fillRect(x + w - 14, y + 1.5, 9, 3.5);
    ctx.fillStyle = '#e62e2e';
    ctx.fillRect(x + 4, y + h - 5, 10, 4);
    ctx.fillRect(x + w - 14, y + h - 5, 10, 4);
    return;
  }

  if (type === 'bus') {
    // Urban / highway bus
    ctx.fillStyle = color;
    roundRectPath(ctx, x, y + 1, w, h - 2, 7);
    ctx.fill();
    // Roof AC units
    ctx.fillStyle = '#d8dee6';
    roundRectPath(ctx, cx - 12, y + 32, 24, 24, 4);
    ctx.fill();
    roundRectPath(ctx, cx - 12, y + 84, 24, 24, 4);
    ctx.fill();
    // Wide front windshield
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, x + 4, y + 6, w - 8, 12, 3);
    ctx.fill();
    drawGlassHighlight(ctx, x + 4, y + 6, w - 8, 12);
    // Side stripe
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 2, y + 22, 3, h - 30);
    ctx.fillRect(x + w - 5, y + 22, 3, h - 30);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(x + 5, y + 1, 10, 3.5);
    ctx.fillRect(x + w - 15, y + 1, 10, 3.5);
    ctx.fillStyle = '#e62e2e';
    ctx.fillRect(x + 4, y + h - 5, 10, 4);
    ctx.fillRect(x + w - 14, y + h - 5, 10, 4);
    return;
  }

  // Standard Hatch / Sedan / Van
  ctx.fillStyle = color;
  roundRectPath(ctx, x + 1, y + 1, w - 2, h - 2, 8);
  ctx.fill();

  const glassTop = type === 'van' ? y + 12 : y + 20;
  const glassH = type === 'van' ? 12 : 13;
  ctx.fillStyle = '#1b2230';
  roundRectPath(ctx, x + 4.5, glassTop, w - 9, glassH, 3);
  ctx.fill();
  drawGlassHighlight(ctx, x + 4.5, glassTop, w - 9, glassH);

  // Rear glass
  ctx.fillStyle = '#171d29';
  roundRectPath(ctx, x + 5.5, y + h - 16, w - 11, 8, 2);
  ctx.fill();

  // Headlights & taillights
  ctx.fillStyle = '#fff5cc';
  ctx.fillRect(x + 4, y + 1.5, 7.5, 3.2);
  ctx.fillRect(x + w - 11.5, y + 1.5, 7.5, 3.2);
  ctx.fillStyle = '#e62e2e';
  ctx.fillRect(x + 4, y + h - 4.5, 8, 3.5);
  ctx.fillRect(x + w - 12, y + h - 4.5, 8, 3.5);

  // Mirrors
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, glassTop + 2, 3, 5.5);
  ctx.fillRect(x + w - 0.5, glassTop + 2, 3, 5.5);
}

export function createSpriteBank(dpr = 1) {
  const pad = 16;
  const playerSprites = {};
  for (let i = 0; i < PLAYER_CAR_ORDER.length; i++) {
    const id = PLAYER_CAR_ORDER[i];
    const car = PLAYER_CARS[id];
    const off = createOffscreen(car.width + pad, car.length + pad, dpr);
    drawVehicleArtwork(
      off.ctx,
      id,
      car.bodyColor,
      off.w * 0.5,
      off.h * 0.5,
      car.width,
      car.length,
      true
    );
    playerSprites[id] = off;
  }

  const trafficSprites = {};
  for (let i = 0; i < TRAFFIC_TYPE_KEYS.length; i++) {
    const typeKey = TRAFFIC_TYPE_KEYS[i];
    const spec = TRAFFIC_TYPES[typeKey];
    trafficSprites[typeKey] = [];
    for (let c = 0; c < spec.colors.length; c++) {
      const off = createOffscreen(spec.width + pad, spec.length + pad, dpr);
      drawVehicleArtwork(
        off.ctx,
        typeKey,
        spec.colors[c],
        off.w * 0.5,
        off.h * 0.5,
        spec.width,
        spec.length,
        false
      );
      trafficSprites[typeKey].push(off);
    }
  }

  // Headlight beam cone sprite (pre-rendered gradient, zero runtime gradient allocs)
  const beamW = 90;
  const beamH = 190;
  const headlightBeam = createOffscreen(beamW, beamH, dpr);
  {
    const bctx = headlightBeam.ctx;
    const grad = bctx.createLinearGradient(0, beamH, 0, 0);
    grad.addColorStop(0, 'rgba(255, 245, 200, 0.34)');
    grad.addColorStop(0.5, 'rgba(255, 240, 185, 0.14)');
    grad.addColorStop(1, 'rgba(255, 240, 185, 0)');
    bctx.fillStyle = grad;
    bctx.beginPath();
    bctx.moveTo(beamW * 0.34, beamH);
    bctx.lineTo(beamW * 0.66, beamH);
    bctx.lineTo(beamW, 0);
    bctx.lineTo(0, 0);
    bctx.closePath();
    bctx.fill();
  }

  // Sodium-vapor highway streetlight pool sprite
  const poolSize = 150;
  const streetPool = createOffscreen(poolSize, poolSize, dpr);
  {
    const sctx = streetPool.ctx;
    const grad = sctx.createRadialGradient(
      poolSize * 0.5,
      poolSize * 0.5,
      4,
      poolSize * 0.5,
      poolSize * 0.5,
      poolSize * 0.5
    );
    grad.addColorStop(0, 'rgba(255, 185, 90, 0.28)');
    grad.addColorStop(0.55, 'rgba(255, 165, 70, 0.10)');
    grad.addColorStop(1, 'rgba(255, 165, 70, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, poolSize, poolSize);
  }

  // Subtle asphalt grain overlay tile (WORLD_WIDTH x 256)
  const grainTile = createOffscreen(WORLD_WIDTH, 256, 1);
  {
    const gctx = grainTile.ctx;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 1400; i++) {
      const gx = rand() * WORLD_WIDTH;
      const gy = rand() * 256;
      gctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      gctx.fillRect(gx, gy, 2, 2);
    }
  }

  return {
    dpr,
    pad,
    playerSprites,
    trafficSprites,
    headlightBeam,
    streetPool,
    grainTile,
  };
}
