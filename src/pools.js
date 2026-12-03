// Zero-GC pre-allocated object pools for vehicles, particles, skids, speed lines, and callouts.

export function createPools() {
  const vehicles = new Array(48);
  for (let i = 0; i < vehicles.length; i++) {
    vehicles[i] = {
      active: false,
      type: 'hatch',
      colorIdx: 0,
      lane: 0,
      targetLane: 0,
      x: 0,
      prevX: 0,
      y: 0,
      prevY: 0,
      width: 40,
      length: 74,
      speed: 0,
      baseSpeed: 0,
      braking: false,
      blinkerDir: 0,
      blinkerTimer: 0,
      changingLane: false,
      laneChangeT: 0,
      startChangeX: 0,
      nearMissAwarded: false,
      honked: false,
    };
  }

  const particles = new Array(160);
  for (let i = 0; i < particles.length; i++) {
    particles[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      life: 0,
      maxLife: 0.4,
      color: '#ffffff',
      kind: 0, // 0 = spark, 1 = smoke, 2 = wind
    };
  }

  const skids = new Array(80);
  for (let i = 0; i < skids.length; i++) {
    skids[i] = {
      active: false,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      alpha: 0,
    };
  }

  const speedLines = new Array(24);
  for (let i = 0; i < speedLines.length; i++) {
    speedLines[i] = {
      active: false,
      x: 0,
      y: 0,
      len: 40,
      speed: 900,
      alpha: 0.25,
    };
  }

  const callouts = new Array(12);
  for (let i = 0; i < callouts.length; i++) {
    callouts[i] = {
      active: false,
      text: '',
      x: 0,
      y: 0,
      vy: -70,
      life: 0,
      maxLife: 0.9,
      color: '#ffcf24',
      scale: 1,
    };
  }

  return { vehicles, particles, skids, speedLines, callouts };
}

export function resetPools(pools) {
  for (let i = 0; i < pools.vehicles.length; i++) pools.vehicles[i].active = false;
  for (let i = 0; i < pools.particles.length; i++) pools.particles[i].active = false;
  for (let i = 0; i < pools.skids.length; i++) pools.skids[i].active = false;
  for (let i = 0; i < pools.speedLines.length; i++) pools.speedLines[i].active = false;
  for (let i = 0; i < pools.callouts.length; i++) pools.callouts[i].active = false;
}

export function acquireVehicle(pools) {
  const arr = pools.vehicles;
  for (let i = 0; i < arr.length; i++) {
    if (!arr[i].active) return arr[i];
  }
  return null;
}

export function spawnParticle(pools, x, y, vx, vy, size, maxLife, color, kind = 0) {
  const arr = pools.particles;
  for (let i = 0; i < arr.length; i++) {
    const p = arr[i];
    if (!p.active) {
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.color = color;
      p.kind = kind;
      return p;
    }
  }
  return null;
}

export function spawnSkid(pools, x1, y1, x2, y2, alpha = 0.35) {
  const arr = pools.skids;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i];
    if (!s.active) {
      s.active = true;
      s.x1 = x1;
      s.y1 = y1;
      s.x2 = x2;
      s.y2 = y2;
      s.alpha = alpha;
      return s;
    }
  }
  return null;
}

export function spawnCallout(pools, text, x, y, color = '#ffcf24', scale = 1) {
  const arr = pools.callouts;
  for (let i = 0; i < arr.length; i++) {
    const c = arr[i];
    if (!c.active) {
      c.active = true;
      c.text = text;
      c.x = x;
      c.y = y;
      c.vy = -65;
      c.life = 0.85;
      c.maxLife = 0.85;
      c.color = color;
      c.scale = scale;
      return c;
    }
  }
  return null;
}
